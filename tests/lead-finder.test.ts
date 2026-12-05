import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dateInLeadRange, headcountLabel, leadDateRange, londonDate, parseCompanySearch, parseLeadReview, safeCompanySourceUrl,
  leadWindowUtc,
} from "../lib/lead-finder";
import { CompaniesHouseError, searchCompaniesHouse } from "../lib/integrations/companies-house/client";
import { searchTenderNotices, TenderSourceError } from "../lib/integrations/find-a-tender/client";

const now = new Date("2026-12-05T02:00:00Z");
const criteria = parseCompanySearch(new URLSearchParams("timeframe=3m"), now);
const company = {
  company_name: "Merefield Demo Systems Ltd", company_number: "99990001",
  company_status: "active", date_of_creation: "2026-12-05", sic_codes: ["62020"],
  registered_office_address: { locality: "Invented Town", postal_code: "XX1 1XX" },
};
function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}
const baseReview = {
  sourceKind: "COMPANY", organisationName: "Merefield Demo Systems Ltd", companyNumber: "99990001",
  headcountKind: "UNKNOWN", eventDate: "2026-12-05",
};

test("London dates handle BST midnight and winter without using the host timezone", () => {
  assert.equal(londonDate(new Date("2026-06-01T23:30:00Z")), "2026-06-02");
  assert.equal(londonDate(new Date("2026-12-05T23:30:00Z")), "2026-12-05");
});

test("all five rolling windows use inclusive calendar dates, month clamps and leap years", () => {
  assert.deepEqual(leadDateRange("12m", "2026-12-05"), { from: "2025-12-05", to: "2026-12-05" });
  assert.equal(leadDateRange("6m", "2026-12-05").from, "2026-06-05");
  assert.equal(leadDateRange("3m", "2024-05-31").from, "2024-02-29");
  assert.equal(leadDateRange("3m", "2025-05-31").from, "2025-02-28");
  assert.deepEqual(leadDateRange("7d", "2026-12-05"), { from: "2026-11-29", to: "2026-12-05" });
  assert.deepEqual(leadDateRange("today", "2026-12-05"), { from: "2026-12-05", to: "2026-12-05" });
  assert.equal(leadDateRange("12m", "2024-02-29").from, "2023-02-28");
});

test("every source's event date must be known, real and inside both inclusive boundaries", () => {
  for (const basis of ["INCORPORATION", "REGISTRATION", "PUBLICATION", "APPOINTMENT_EFFECTIVE", "APPOINTMENT_ANNOUNCEMENT"]) {
    const range = leadDateRange("7d", "2026-12-05");
    assert.equal(dateInLeadRange("2026-11-29", range), true, basis);
    assert.equal(dateInLeadRange("2026-12-05", range), true, basis);
    for (const date of [null, "", "2026-02-30", "2026-11-28", "2026-12-06"]) assert.equal(dateInLeadRange(date, range), false, basis);
  }
});

test("search validates timeframes, bounded paging, SIC values and frozen paging dates", () => {
  assert.deepEqual(parseCompanySearch(new URLSearchParams("sic=01110,01110,62020&page=20"), now).sicCodes, ["01110", "62020"]);
  for (const query of ["timeframe=1m", "page=0", "page=21", "page=1.5", "sic=6202", "sic=62020,", "page=1&page=2", "url=https://example.org", "asOf=2026-12-06", "asOf=2026-12-03"]) {
    assert.throws(() => parseCompanySearch(new URLSearchParams(query), now), Error, query);
  }
  assert.equal(parseCompanySearch(new URLSearchParams("asOf=2026-12-04"), now).range.to, "2026-12-04");
});

test("company request uses the fixed authenticated endpoint and bounded documented paging", async () => {
  const result = await searchCompaniesHouse({ ...criteria, page: 2, sicCodes: ["62020"] }, "fixture-key", async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, "https://api.company-information.service.gov.uk");
    assert.equal(url.pathname, "/advanced-search/companies");
    assert.equal(url.searchParams.get("incorporated_from"), "2026-09-05");
    assert.equal(url.searchParams.get("incorporated_to"), "2026-12-05");
    assert.equal(url.searchParams.get("start_index"), "25");
    assert.equal(url.searchParams.get("size"), "25");
    assert.equal(url.searchParams.get("sic_codes"), "62020");
    assert.equal(new Headers(init?.headers).get("Authorization"), `Basic ${Buffer.from("fixture-key:").toString("base64")}`);
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
    return Response.json({ hits: "26", items: [company] });
  });
  assert.equal(result.companies[0].sourceUrl, "https://find-and-update.company-information.service.gov.uk/company/99990001");
  assert.equal(result.hasNext, false);
});

test("duplicates and unknown/out-of-window dates do not become dated companies", async () => {
  const result = await searchCompaniesHouse(criteria, "fixture-key", async () => Response.json({
    hits: "5", items: [company, company, { ...company, company_number: "99990002", date_of_creation: undefined },
      { ...company, company_number: "99990003", date_of_creation: "2026-09-04" },
      { ...company, company_number: "99990004", date_of_creation: "2026-12-06" }],
  }));
  assert.equal(result.companies.length, 1);
  assert.equal(result.excludedUndated, 1);
  assert.equal(result.excludedOutsideWindow, 2);
  assert.equal(result.rawCount, 5);
});

test("paging stops at the application limit even when more provider matches exist", async () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ ...company, company_number: String(99990000 + i) }));
  const fetcher: typeof fetch = async () => Response.json({ hits: "20000", items: rows });
  assert.equal((await searchCompaniesHouse({ ...criteria, page: 19 }, "fixture-key", fetcher)).hasNext, true);
  assert.equal((await searchCompaniesHouse({ ...criteria, page: 20 }, "fixture-key", fetcher)).hasNext, false);
});

test("selected SIC criteria are checked against the returned company codes", async () => {
  const result = await searchCompaniesHouse({ ...criteria, sicCodes: ["62020"] }, "fixture-key", async () => Response.json({
    hits: "2", items: [company, { ...company, company_number: "99990002", sic_codes: ["01110"] }],
  }));
  assert.equal(result.companies.length, 1);
  assert.equal(result.excludedSector, 1);
});

test("missing key, upstream authentication/rate limits/failures and malformed data remain explicit", async () => {
  await assert.rejects(searchCompaniesHouse(criteria, ""), (error: unknown) => error instanceof CompaniesHouseError && error.status === 503);
  for (const [upstream, expected] of [[401, 502], [403, 502], [429, 429], [400, 400], [500, 502]]) {
    await assert.rejects(searchCompaniesHouse(criteria, "fixture-key", async () => new Response("", { status: upstream, headers: { "Retry-After": "60" } })),
      (error: unknown) => error instanceof CompaniesHouseError && error.status === expected && (upstream !== 429 || error.retryAfterSeconds === 60));
  }
  for (const data of [{ hits: "-1", items: [] }, { hits: "1", items: [{}] }, { hits: "1", items: [{ ...company, date_of_creation: "2026-02-30" }] }]) {
    await assert.rejects(searchCompaniesHouse(criteria, "fixture-key", async () => Response.json(data)), CompaniesHouseError);
  }
  await assert.rejects(searchCompaniesHouse(criteria, "fixture-key", async () => new Response("not JSON")), CompaniesHouseError);
  await assert.rejects(searchCompaniesHouse(criteria, "fixture-key", async () => { throw new DOMException("Timed out", "TimeoutError"); }),
    (error: unknown) => error instanceof CompaniesHouseError && error.status === 504);
  const empty = await searchCompaniesHouse(criteria, "fixture-key", async () => new Response("", { status: 404 }));
  assert.equal(empty.totalMatches, 0);
});

test("headcount starts Unknown and manual range is not an exact count or zero fallback", () => {
  assert.equal(headcountLabel(), "Unknown");
  const unknown = parseLeadReview(form(baseReview), now);
  assert.equal(unknown.headcountMin, null);
  assert.equal(unknown.headcountMax, null);
  const saved = parseLeadReview(form({ ...baseReview, headcountKind: "RANGE", headcountMin: "11", headcountMax: "50",
    sourceUrl: "https://www.linkedin.com/company/example-demo/", sourceConfirmed: "on", checkedOn: "2026-12-05" }), now);
  assert.equal(headcountLabel(saved), "11-50 (manual range)");
  assert.throws(() => parseLeadReview(form({ ...baseReview, headcountKind: "EXACT", headcountMin: "10" }), now));
});

test("source links cannot execute code, embed credentials or record personal profiles", () => {
  for (const url of ["javascript:alert(1)", "https://user:password@example.org", "https://www.linkedin.com/in/example/", "https://example.org/?api_key=private", "http://127.0.0.1/"]) assert.throws(() => safeCompanySourceUrl(url));
  assert.equal(safeCompanySourceUrl("https://example.org/company?utm_source=demo#section"), "https://example.org/company");
});

test("manual sources preserve event semantics and reject unconfirmed, future publication or restricted charity data", () => {
  const source = { organisationName: "Merefield Demo Trust", sourceUrl: "https://example.org/news/appointment",
    sourceConfirmed: "on", checkedOn: "2026-12-05", title: "CEO appointment", eventDate: "2026-12-05" };
  const announcement = parseLeadReview(form({ ...source, sourceKind: "CEO_APPOINTMENT", dateBasis: "APPOINTMENT_ANNOUNCEMENT", effectiveDate: "2027-01-01" }), now);
  assert.equal(announcement.role, "CEO");
  assert.equal(announcement.dateBasis, "APPOINTMENT_ANNOUNCEMENT");
  assert.equal(dateInLeadRange(announcement.effectiveDate?.toISOString().slice(0, 10), leadDateRange("today", "2026-12-05")), false);
  const recruitment = parseLeadReview(form({ ...source, sourceKind: "RECRUITMENT", role: "AI", status: "OPEN" }), now);
  assert.equal(recruitment.dateBasis, "PUBLICATION");
  assert.throws(() => parseLeadReview(form({ ...source, sourceKind: "RECRUITMENT", role: "IT", status: "OPEN" }), now));
  assert.throws(() => parseLeadReview(form({ ...source, sourceKind: "RECRUITMENT", role: "CTO", status: "OPEN", eventDate: "2026-12-06" }), now));
  assert.throws(() => parseLeadReview(form({ ...source, sourceKind: "CHARITY", jurisdiction: "SC", reference: "SC999999", status: "REGISTERED" }), now));
  assert.throws(() => parseLeadReview(form({ ...source, sourceKind: "CHARITY", jurisdiction: "EW", reference: "9999999", status: "REGISTERED" }), now));
  const tender = parseLeadReview(form({ ...source, sourceKind: "TENDER", reference: "DEMO-NOTICE-1", status: "AWARD", publishedValue: "EUR 100000.00" }), now);
  assert.equal(tender.dateBasis, "PUBLICATION");
  assert.equal(tender.status, "AWARD");
  assert.equal(tender.publishedValue, "EUR 100000.00");
});

const notice = {
  id: "999999-2026", date: "2026-12-05T00:30:00Z", tag: ["tender"], buyer: { name: "Example Borough Council" },
  tender: { title: "Managed IT support services", status: "active", tenderPeriod: { endDate: "2026-12-05T01:00:00Z" } },
};
const packageOf = (releases: unknown[], next?: string) => ({
  releases, publishedDate: "2026-12-05T02:00:00Z",
  license: "http://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
  links: next ? { next } : {},
});
const nextLink = "https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages?cursor=MTAw";

test("UK candidate retrieval boundaries handle DST and never use future update cutoffs", () => {
  const spring = leadWindowUtc(leadDateRange("today", "2026-03-29"), new Date("2026-03-30T12:00:00Z"));
  assert.deepEqual(spring, { from: "2026-03-29T00:00:00", to: "2026-03-29T22:59:59" });
  const autumn = leadWindowUtc(leadDateRange("today", "2026-10-25"), new Date("2026-10-26T12:00:00Z"));
  assert.deepEqual(autumn, { from: "2026-10-24T23:00:00", to: "2026-10-25T23:59:59" });
  assert.equal(leadWindowUtc(leadDateRange("today", "2026-12-05"), now).to, "2026-12-05T02:00:00");
});

test("real tender event filtering ignores export/update dates, amendments and unrelated security/hardware", async () => {
  const result = await searchTenderNotices(new URLSearchParams("timeframe=today"), async (url) => {
    const request = new URL(String(url));
    assert.equal(request.origin, "https://www.find-tender.service.gov.uk");
    assert.equal(request.searchParams.get("limit"), "100");
    assert.equal(request.searchParams.get("updatedFrom"), "2026-12-05T00:00:00");
    return Response.json(packageOf([
      notice, { ...notice, id: "999998-2026", date: "2026-12-04T12:00:00Z" },
      { ...notice, id: "999997-2026", tag: ["tenderUpdate"] },
      { ...notice, id: "999996-2026", date: undefined },
      { ...notice, id: "999995-2026", tender: { title: "Physical security guards", status: "active" } },
      { ...notice, id: "999994-2026", tender: { title: "Supply of laptops", status: "active" } },
    ]));
  }, now);
  assert.equal(result.notices.length, 1);
  assert.equal(result.notices[0].publishedOn, "2026-12-05");
  assert.equal(result.notices[0].status, "CLOSED");
  assert.equal(result.notices[0].value, null);
  assert.equal(result.excludedOutsideWindow, 1);
  assert.equal(result.excludedUndated, 1);
  assert.equal(result.excludedAmendments, 1);
});

test("tender paging stays on the official endpoint, rejects tampering/SSRF and caps candidates at 500", async () => {
  const fetcher: typeof fetch = async () => Response.json(packageOf(Array(100).fill(notice), nextLink));
  let result = await searchTenderNotices(new URLSearchParams(), fetcher, now);
  await assert.rejects(searchTenderNotices(new URLSearchParams({ next: `${result.next}x` }), fetcher, now));
  for (let page = 2; page <= 5; page++) {
    assert.ok(result.next);
    result = await searchTenderNotices(new URLSearchParams({ next: result.next! }), fetcher, now);
  }
  assert.equal(result.scanned, 500);
  assert.equal(result.next, null);
  assert.equal(result.capped, true);
  await assert.rejects(searchTenderNotices(new URLSearchParams(), async () => Response.json(packageOf([notice], "http://127.0.0.1/?cursor=MTAw")), now), TenderSourceError);
  await assert.rejects(searchTenderNotices(new URLSearchParams("topics=physical-security"), fetcher, now));
  await assert.rejects(searchTenderNotices(new URLSearchParams(), async () => new Response("", { status: 429 }), now), TenderSourceError);
  await assert.rejects(searchTenderNotices(new URLSearchParams(), async () => Response.json({ releases: [notice] }), now), TenderSourceError);
});

test("award tags cannot become open opportunities and future publication dates stay outside Today", async () => {
  const result = await searchTenderNotices(new URLSearchParams("timeframe=today"), async () => Response.json(packageOf([
    { ...notice, tag: ["tender", "award"], tender: { title: "Cyber security services", status: "active" } },
    { ...notice, id: "999998-2026", date: "2026-12-06T00:00:00Z" },
  ])), now);
  assert.equal(result.notices.length, 1);
  assert.equal(result.notices[0].status, "AWARD");
  assert.equal(result.excludedOutsideWindow, 1);
});
