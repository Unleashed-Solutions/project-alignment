import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  dateInLeadRange, leadDateRange, leadWindowUtc, londonDate, sourceCalendarDate,
  LEAD_TIMEFRAMES, TENDER_TOPICS, LeadInputError,
  type LeadDateRange, type LeadTimeframe, type TenderNotice, type TenderSearchResult, type TenderTopic,
} from "@/lib/lead-finder";

const ENDPOINT = "https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages";
const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const signingKey = randomBytes(32);
type SearchState = {
  timeframe: LeadTimeframe; topics: TenderTopic[]; range: LeadDateRange;
  from: string; to: string; page: number; scanned: number; cursor: string | null; expires: number;
};

export class TenderSourceError extends Error {
  constructor(message: string, public readonly status = 502) { super(message); }
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function sign(state: SearchState) {
  const body = Buffer.from(JSON.stringify(state)).toString("base64url");
  return `${body}.${createHmac("sha256", signingKey).update(body).digest("base64url")}`;
}

function stateFor(params: URLSearchParams, now: Date): SearchState {
  for (const key of params.keys()) {
    if (!["timeframe", "topics", "next"].includes(key) || params.getAll(key).length !== 1) throw new LeadInputError("Invalid tender search parameter.");
  }
  const token = params.get("next");
  if (token) {
    if (params.size !== 1 || token.length > 2000 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)) throw new LeadInputError("Invalid tender paging token. Start a new search.");
    const [body, signature] = token.split(".");
    const expected = createHmac("sha256", signingKey).update(body).digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new LeadInputError("Tender search expired or changed. Start a new search.");
    const state: SearchState = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (state.expires < now.getTime() || state.page < 2 || state.page > MAX_PAGES ||
        !state.cursor || !/^[A-Za-z0-9=]{1,300}$/.test(state.cursor)) throw new LeadInputError("Tender search expired or reached its limit. Start a new search.");
    return state;
  }
  const timeframe = LEAD_TIMEFRAMES.find((p) => p.value === (params.get("timeframe") ?? "3m"))?.value;
  const topics = [...new Set((params.get("topics") ?? "managed-it,cyber-security").split(","))];
  if (!timeframe || !topics.length || topics.some((topic) => !TENDER_TOPICS.some((t) => t.value === topic))) {
    throw new LeadInputError("Choose a valid timeframe and at least one tender topic.");
  }
  const range = leadDateRange(timeframe, londonDate(now));
  const utc = leadWindowUtc(range, now);
  return {
    timeframe, topics: topics as TenderTopic[], range, from: utc.from, to: utc.to,
    page: 1, scanned: 0, cursor: null, expires: now.getTime() + 15 * 60000,
  };
}

function nextCursor(value: unknown): string | null {
  if (!object(value) || !("next" in value) || value.next === null) return null;
  if (typeof value.next !== "string") throw new TenderSourceError("Find a Tender returned invalid paging information.");
  let url: URL;
  try { url = new URL(value.next); } catch { throw new TenderSourceError("Find a Tender returned an invalid paging link."); }
  const cursor = url.searchParams.get("cursor");
  if (!["https:", "http:"].includes(url.protocol) || url.hostname !== "www.find-tender.service.gov.uk" ||
      url.pathname !== "/api/1.0/ocdsReleasePackages" || url.username || url.password ||
      !cursor || !/^[A-Za-z0-9=]{1,300}$/.test(cursor)) throw new TenderSourceError("Find a Tender paging could not be validated.");
  return cursor;
}

export async function searchTenderNotices(
  params: URLSearchParams, fetcher: typeof fetch = fetch, now = new Date(),
): Promise<TenderSearchResult> {
  const state = stateFor(params, now);
  const url = new URL(ENDPOINT);
  url.searchParams.set("limit", String(PAGE_SIZE));
  url.searchParams.set("updatedFrom", state.from);
  url.searchParams.set("updatedTo", state.to);
  url.searchParams.set("stages", "tender");
  if (state.cursor) url.searchParams.set("cursor", state.cursor);
  let response: Response;
  try {
    response = await fetcher(url, {
      headers: { Accept: "application/json" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new TenderSourceError(error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)
      ? "Find a Tender timed out. Retry this page manually." : "Could not reach Find a Tender. No new records were added.", 504);
  }
  if (!response.ok) throw new TenderSourceError(
    response.status === 429 || response.status === 403
      ? "Find a Tender refused or rate-limited this request. Do not repeatedly retry; wait at least five minutes."
      : `Find a Tender could not return notices (HTTP ${response.status}). No new records were added.`,
    response.status === 429 ? 429 : 502,
  );
  let body: unknown;
  try { body = await response.json(); } catch { throw new TenderSourceError("Find a Tender returned unreadable JSON."); }
  if (!object(body) || !Array.isArray(body.releases) || body.releases.length > PAGE_SIZE ||
      typeof body.license !== "string" ||
      !/^https?:\/\/(?:www\.)?nationalarchives\.gov\.uk\/doc\/open-government-licence\/version\/3\/?$/.test(body.license)) {
    throw new TenderSourceError("Find a Tender returned an invalid or unrecognised licensed data package.");
  }
  const notices = new Map<string, TenderNotice>();
  let excludedUndated = 0;
  let excludedOutsideWindow = 0;
  let excludedAmendments = 0;
  for (const release of body.releases) {
    if (!object(release) || typeof release.id !== "string" || !/^\d{6}-\d{4}$/.test(release.id) ||
        !object(release.tender) || typeof release.tender.title !== "string" || !Array.isArray(release.tag)) {
      throw new TenderSourceError("Find a Tender returned an incomplete notice.");
    }
    if (!release.tag.includes("tender") || release.tag.includes("tenderUpdate")) { excludedAmendments++; continue; }
    // An initial tender release's date is its publication date, not the package's export/update date.
    const publishedOn = sourceCalendarDate(release.date);
    if (!publishedOn) { excludedUndated++; continue; }
    if (!dateInLeadRange(publishedOn, state.range)) { excludedOutsideWindow++; continue; }
    const title = release.tender.title;
    const tender = release.tender;
    const text = `${title} ${typeof tender.description === "string" ? tender.description : ""}`;
    const matchedTopics = state.topics.filter((topic) => topic === "managed-it"
      ? /\bmanaged\s+(?:it|information technology)\b|\bit\s+managed\b|\bit\s+support\s+services?\b/i.test(text)
      : /\bcyber(?:security|\s+security)\b|\binformation\s+security\b/i.test(text))
      .map((topic) => TENDER_TOPICS.find((t) => t.value === topic)!.label);
    if (!matchedTopics.length) continue;
    const period = object(tender.tenderPeriod) ? tender.tenderPeriod : null;
    const deadlineDate = sourceCalendarDate(period?.endDate);
    const timestamp = typeof period?.endDate === "string" && deadlineDate &&
      /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(period.endDate) ? period.endDate : null;
    const expired = timestamp ? Date.parse(timestamp) < now.getTime() : !!deadlineDate && deadlineDate < londonDate(now);
    const status = release.tag.includes("award") ? "AWARD" :
      ["cancelled", "withdrawn", "complete", "unsuccessful"].includes(String(tender.status)) || expired ? "CLOSED" :
      tender.status === "active" ? "OPEN" : tender.status === "planned" ? "PRIOR_INFORMATION" : "UNKNOWN";
    const value = object(tender.value) && typeof tender.value.amount === "number" && Number.isFinite(tender.value.amount) &&
      tender.value.amount >= 0 && typeof tender.value.currency === "string" && /^[A-Z]{3}$/.test(tender.value.currency)
      ? `${tender.value.currency} ${tender.value.amount}` : null;
    notices.set(release.id, {
      id: release.id, buyer: object(release.buyer) && typeof release.buyer.name === "string" ? release.buyer.name : "Not provided",
      title, publishedOn, status, deadlineDate, deadlineTimestamp: timestamp, value,
      sourceUrl: `https://www.find-tender.service.gov.uk/Notice/${release.id}`, matchedTopics,
    });
  }
  const cursor = nextCursor(body.links);
  const scanned = state.scanned + body.releases.length;
  return {
    notices: [...notices.values()], timeframe: state.timeframe, topics: state.topics, range: state.range,
    scanned, excludedUndated, excludedOutsideWindow, excludedAmendments,
    next: cursor && state.page < MAX_PAGES ? sign({ ...state, page: state.page + 1, scanned, cursor }) : null,
    capped: !!cursor && state.page >= MAX_PAGES, fetchedAt: new Date().toISOString(),
  };
}
