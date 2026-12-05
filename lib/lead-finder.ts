export const LEAD_TIMEFRAMES = [
  { value: "12m", label: "Last 12 months" },
  { value: "6m", label: "Last 6 months" },
  { value: "3m", label: "Last 3 months" },
  { value: "7d", label: "Last 7 days" },
  { value: "today", label: "Today" },
] as const;

export type LeadTimeframe = (typeof LEAD_TIMEFRAMES)[number]["value"];
export const LEAD_PAGE_SIZE = 25;
export const LEAD_RESULT_LIMIT = 500;
export type LeadDateRange = { from: string; to: string };
export type LeadSourceKind = "COMPANY" | "CHARITY" | "RECRUITMENT" | "CEO_APPOINTMENT" | "TENDER";
export const LEAD_ROLES = [
  { value: "CEO", label: "CEO / Chief Executive", query: '"CEO" OR "Chief Executive" OR "Chief Executive Officer"' },
  { value: "CTO", label: "CTO / Chief Technology Officer", query: '"CTO" OR "Chief Technology Officer"' },
  { value: "CIO", label: "CIO / Chief Information Officer", query: '"CIO" OR "Chief Information Officer"' },
  { value: "IT_DIRECTOR", label: "IT Director / Director of IT", query: '"IT Director" OR "Director of IT"' },
  { value: "AI", label: "AI / Artificial Intelligence", query: '"AI" OR "Artificial Intelligence"' },
] as const;

export class LeadInputError extends Error {}

export function londonDate(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function isCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    value >= "1900-01-01" &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function leadDateRange(preset: LeadTimeframe, today = londonDate()): LeadDateRange {
  if (!LEAD_TIMEFRAMES.some((p) => p.value === preset) || !isCalendarDate(today)) {
    throw new LeadInputError("Choose a valid timeframe and calendar date.");
  }
  const end = new Date(`${today}T00:00:00Z`);
  if (preset === "today") return { from: today, to: today };
  if (preset === "7d") {
    end.setUTCDate(end.getUTCDate() - 6);
    return { from: end.toISOString().slice(0, 10), to: today };
  }
  const months = Number(preset.slice(0, -1));
  const target = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(end.getUTCDate(), lastDay));
  return { from: target.toISOString().slice(0, 10), to: today };
}

export function dateInLeadRange(date: string | null | undefined, range: LeadDateRange): boolean {
  return !!date && isCalendarDate(date) && date >= range.from && date <= range.to;
}

export function sourceCalendarDate(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (isCalendarDate(value)) return value;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
      !isCalendarDate(value.slice(0, 10)) || Number.isNaN(Date.parse(value))) return null;
  return londonDate(new Date(value));
}

export function leadWindowUtc(range: LeadDateRange, now = new Date()) {
  const midnight = (day: string) => {
    const utc = new Date(`${day}T00:00:00Z`);
    const name = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London", timeZoneName: "shortOffset",
    }).formatToParts(utc).find((p) => p.type === "timeZoneName")?.value;
    const offset = name === "GMT" ? 0 : Number(name?.replace("GMT", ""));
    if (!Number.isFinite(offset)) throw new LeadInputError("Could not determine the UK date boundary.");
    return new Date(utc.getTime() - offset * 3600000);
  };
  const nextDay = new Date(`${range.to}T00:00:00Z`);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return {
    from: midnight(range.from).toISOString().slice(0, 19),
    to: new Date(Math.min(midnight(nextDay.toISOString().slice(0, 10)).getTime() - 1000, now.getTime())).toISOString().slice(0, 19),
  };
}

export type CompanySearchCriteria = {
  timeframe: LeadTimeframe;
  sicCodes: string[];
  page: number;
  range: LeadDateRange;
};

export function parseCompanySearch(params: URLSearchParams, now = new Date()): CompanySearchCriteria {
  const allowed = ["timeframe", "sic", "page", "asOf"];
  for (const key of params.keys()) {
    if (!allowed.includes(key) || params.getAll(key).length !== 1) {
      throw new LeadInputError("Unknown or repeated search parameter.");
    }
  }
  const preset = params.get("timeframe") ?? "3m";
  const timeframe = LEAD_TIMEFRAMES.find((p) => p.value === preset)?.value;
  if (!timeframe) throw new LeadInputError("Choose 12, 6 or 3 months, 7 days, or Today.");
  const pageText = params.get("page") ?? "1";
  if (!/^[1-9]\d*$/.test(pageText) || Number(pageText) > LEAD_RESULT_LIMIT / LEAD_PAGE_SIZE) {
    throw new LeadInputError("Page is outside the 500-result review limit.");
  }
  const sicText = (params.get("sic") ?? "").trim();
  const sicCodes = sicText ? [...new Set(sicText.split(",").map((s) => s.trim()))] : [];
  if (sicCodes.length > 10 || sicCodes.some((s) => !/^\d{5}$/.test(s))) {
    throw new LeadInputError("Enter up to 10 five-digit SIC codes, separated by commas, or leave blank for all sectors.");
  }
  const today = londonDate(now);
  const asOf = params.get("asOf") ?? today;
  const yesterday = leadDateRange("7d", today);
  const previousDay = new Date(`${yesterday.to}T00:00:00Z`);
  previousDay.setUTCDate(previousDay.getUTCDate() - 1);
  if (!isCalendarDate(asOf) || (asOf !== today && asOf !== previousDay.toISOString().slice(0, 10))) {
    throw new LeadInputError("This search has expired. Start a new search to use the current UK date.");
  }
  return { timeframe, sicCodes, page: Number(pageText), range: leadDateRange(timeframe, asOf) };
}

export type CompanyLead = {
  companyNumber: string;
  name: string;
  status: string;
  incorporatedOn: string;
  sicCodes: string[];
  registeredOffice: string | null;
  sourceUrl: string;
};

export type CompanySearchResult = {
  criteria: CompanySearchCriteria;
  companies: CompanyLead[];
  totalMatches: number;
  rawCount: number;
  excludedUndated: number;
  excludedOutsideWindow: number;
  excludedSector: number;
  hasNext: boolean;
  fetchedAt?: string;
};

export const TENDER_TOPICS = [
  { value: "managed-it", label: "Managed IT services" },
  { value: "cyber-security", label: "Cyber security" },
] as const;
export type TenderTopic = (typeof TENDER_TOPICS)[number]["value"];
export type TenderNotice = {
  id: string;
  buyer: string;
  title: string;
  publishedOn: string;
  status: "OPEN" | "CLOSED" | "AWARD" | "PRIOR_INFORMATION" | "UNKNOWN";
  deadlineDate: string | null;
  deadlineTimestamp: string | null;
  value: string | null;
  sourceUrl: string;
  matchedTopics: string[];
};
export type TenderSearchResult = {
  notices: TenderNotice[];
  timeframe: LeadTimeframe;
  topics: TenderTopic[];
  range: LeadDateRange;
  scanned: number;
  excludedUndated: number;
  excludedOutsideWindow: number;
  excludedAmendments: number;
  next: string | null;
  capped: boolean;
  fetchedAt: string;
};

export type SavedLeadReview = {
  recordKey: string;
  sourceKind: LeadSourceKind;
  organisationName: string;
  companyNumber: string | null;
  title: string | null;
  role: string | null;
  reference: string | null;
  jurisdiction: string | null;
  purposes: string | null;
  eventDate: string | null;
  dateBasis: string;
  effectiveDate: string | null;
  sourceUrl: string | null;
  checkedOn: string | null;
  status: string;
  deadlineDate: string | null;
  publishedValue: string | null;
  headcountKind: string;
  headcountMin: number | null;
  headcountMax: number | null;
  updatedAt: string;
  predictedCommercial?: LeadPrediction | null;
  commercialRevision?: number;
  opportunityId?: string | null;
};

export function safeCompanySourceUrl(value: string): string {
  let url: URL;
  try { url = new URL(value); } catch { throw new LeadInputError("Enter a complete public http(s) source URL."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
      !url.hostname.includes(".") || /^(localhost|127\.|0\.|169\.254\.|\[)/i.test(url.hostname)) {
    throw new LeadInputError("Use a public http(s) company or organisation source, without credentials.");
  }
  if ((url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com")) && /^\/(in|pub)(\/|$)/i.test(url.pathname)) {
    throw new LeadInputError("Personal LinkedIn profiles cannot be recorded. Use an organisation or vacancy source.");
  }
  for (const key of [...url.searchParams.keys()]) {
    if (/token|secret|password|api.?key|signature|authorization/i.test(key)) {
      throw new LeadInputError("Source links must not contain private tokens or credentials.");
    }
    if (/^utm_|^trk$/i.test(key)) url.searchParams.delete(key);
  }
  url.hash = "";
  url.searchParams.sort();
  if (url.href.length > 2048) throw new LeadInputError("Source URL is too long.");
  return url.href;
}

export function sourceSearchLink(domain: string, query: string): string {
  return `https://www.google.com/search?${new URLSearchParams({ q: `site:${domain} ${query}` })}`;
}

export function headcountLabel(review?: Pick<SavedLeadReview, "headcountKind" | "headcountMin" | "headcountMax">): string {
  if (!review || review.headcountKind === "UNKNOWN") return "Unknown";
  if (review.headcountKind === "EXACT") return `${review.headcountMin?.toLocaleString()} (manual exact count)`;
  return `${review.headcountMin?.toLocaleString()}-${review.headcountMax?.toLocaleString()} (manual range)`;
}

export function parseLeadReview(fd: FormData, now = new Date()) {
  const text = (key: string, max = 300) => {
    const raw = fd.get(key);
    if (raw !== null && typeof raw !== "string") throw new LeadInputError(`${key} must be text.`);
    const value = typeof raw === "string" ? raw.trim() : "";
    if (value.length > max) throw new LeadInputError(`${key} is too long.`);
    return value || null;
  };
  const required = (key: string, max = 300) => {
    const value = text(key, max);
    if (!value) throw new LeadInputError(`${key} is required.`);
    return value;
  };
  const today = londonDate(now);
  const date = (key: string, future = false) => {
    const value = text(key, 10);
    if (value && (!isCalendarDate(value) || (!future && value > today))) {
      throw new LeadInputError(`${key} must be a valid ${future ? "" : "non-future "}calendar date.`);
    }
    return value ? new Date(`${value}T00:00:00Z`) : null;
  };
  const kind = required("sourceKind", 32);
  if (!["COMPANY", "CHARITY", "RECRUITMENT", "CEO_APPOINTMENT", "TENDER"].includes(kind)) {
    throw new LeadInputError("Unknown source type.");
  }
  const sourceKind = kind as LeadSourceKind;
  const organisationName = required("organisationName");
  const companyNumber = text("companyNumber", 8)?.toUpperCase() ?? null;
  if ((sourceKind === "COMPANY" && !companyNumber) || (companyNumber && !/^[A-Z0-9]{8}$/.test(companyNumber))) {
    throw new LeadInputError("Company number must contain eight letters/digits, including leading zeros.");
  }
  const jurisdiction = sourceKind === "CHARITY" ? required("jurisdiction", 2) : null;
  const reference = text("reference", 150);
  if (sourceKind === "CHARITY") {
    if (jurisdiction === "SC") throw new LeadInputError("OSCR restricts marketing use. Scottish register data cannot be saved as leads here.");
    if (!reference || !((jurisdiction === "EW" && /^[1-9]\d{0,6}$/.test(reference)) ||
        (jurisdiction === "NI" && /^NIC\d{6}$/.test(reference)))) {
      throw new LeadInputError("Use an England/Wales charity number or Northern Ireland NIC number.");
    }
  }
  const sourceText = text("sourceUrl", 2048);
  const sourceUrl = sourceText ? safeCompanySourceUrl(sourceText) : null;
  if (sourceKind !== "COMPANY" && !sourceUrl) throw new LeadInputError("A reviewed source URL is required.");
  if (sourceKind === "CHARITY" && sourceUrl) {
    const host = new URL(sourceUrl).hostname;
    const valid = jurisdiction === "EW"
      ? host === "register-of-charities.charitycommission.gov.uk"
      : host === "charitycommissionni.org.uk" || host.endsWith(".charitycommissionni.org.uk");
    if (!valid) throw new LeadInputError("Use that jurisdiction's official charity register source.");
  }
  const checkedOn = sourceUrl ? date("checkedOn") : null;
  if (sourceUrl && (!checkedOn || fd.get("sourceConfirmed") !== "on")) {
    throw new LeadInputError("Confirm that you reviewed the organisation source and enter the date checked.");
  }
  const headcountKind = sourceKind === "COMPANY" ? required("headcountKind", 10) : "UNKNOWN";
  if (!["UNKNOWN", "EXACT", "RANGE"].includes(headcountKind)) throw new LeadInputError("Choose Unknown, exact count or range.");
  const count = (key: string) => {
    const value = required(key, 8);
    if (!/^\d+$/.test(value) || Number(value) > 10000000) throw new LeadInputError("Headcount must be a whole number from 0 to 10,000,000.");
    return Number(value);
  };
  const headcountMin = headcountKind === "UNKNOWN" ? null : count("headcountMin");
  const headcountMax = headcountKind === "RANGE" ? count("headcountMax") : headcountMin;
  if (headcountMin !== null && headcountMax !== null && headcountMax < headcountMin) throw new LeadInputError("Range maximum must not be below minimum.");
  if (headcountKind !== "UNKNOWN" && !sourceUrl) throw new LeadInputError("Manual headcount requires a reviewed company source and date.");
  const role = sourceKind === "CEO_APPOINTMENT" ? "CEO" : sourceKind === "RECRUITMENT" ? required("role", 20) : null;
  if (role && !LEAD_ROLES.some((r) => r.value === role)) throw new LeadInputError("Unknown leadership role.");
  const dateBasis = sourceKind === "CEO_APPOINTMENT" ? required("dateBasis", 30) :
    sourceKind === "COMPANY" ? "INCORPORATION" : sourceKind === "CHARITY" ? "REGISTRATION" : "PUBLICATION";
  if (sourceKind === "CEO_APPOINTMENT" && !["APPOINTMENT_EFFECTIVE", "APPOINTMENT_ANNOUNCEMENT"].includes(dateBasis)) {
    throw new LeadInputError("Distinguish an effective appointment date from an announcement date.");
  }
  const eventDate = date("eventDate", dateBasis === "APPOINTMENT_EFFECTIVE");
  const effectiveDate = sourceKind === "CEO_APPOINTMENT" ? date("effectiveDate", true) : null;
  if (dateBasis === "APPOINTMENT_EFFECTIVE" && effectiveDate && eventDate?.getTime() !== effectiveDate.getTime()) {
    throw new LeadInputError("Effective appointment dates must agree.");
  }
  const status = sourceKind === "CEO_APPOINTMENT" ? "ANNOUNCED" : sourceKind === "COMPANY" ? "REVIEWED" : required("status", 30);
  const allowedStatus = sourceKind === "TENDER" ? ["OPEN", "CLOSED", "AWARD", "PRIOR_INFORMATION", "UNKNOWN"] :
    sourceKind === "RECRUITMENT" ? ["OPEN", "CLOSED", "UNKNOWN"] : ["REGISTERED", "REMOVED", "UNKNOWN"];
  if (!["COMPANY", "CEO_APPOINTMENT"].includes(sourceKind) && !allowedStatus.includes(status)) throw new LeadInputError("Unknown review status.");
  const title = ["RECRUITMENT", "CEO_APPOINTMENT", "TENDER"].includes(sourceKind) ? required("title", 300) : null;
  if (sourceKind === "TENDER" && !reference) throw new LeadInputError("Tender notice reference is required.");
  const deadlineDate = ["RECRUITMENT", "TENDER"].includes(sourceKind) ? date("deadlineDate", true) : null;
  if (deadlineDate && eventDate && deadlineDate < eventDate) throw new LeadInputError("Closing date cannot precede publication.");
  const publishedValue = sourceKind === "TENDER" ? text("publishedValue", 24) : null;
  if (publishedValue && !/^[A-Z]{3} \d{1,15}(?:\.\d{1,2})?$/.test(publishedValue)) {
    throw new LeadInputError("Enter the published currency and value, e.g. GBP 100000.00, or leave it Unknown.");
  }
  return {
    sourceKind, organisationName, companyNumber, jurisdiction, reference, sourceUrl, checkedOn,
    headcountKind, headcountMin, headcountMax, role, dateBasis, eventDate, effectiveDate, status, title,
    deadlineDate, publishedValue, purposes: sourceKind === "CHARITY" ? text("purposes", 2000) : null,
  };
}
import type { LeadPrediction } from "@/lib/commercial";
