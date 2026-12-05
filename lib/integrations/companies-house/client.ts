import "server-only";
import {
  dateInLeadRange, isCalendarDate, LEAD_PAGE_SIZE, LEAD_RESULT_LIMIT,
  type CompanyLead, type CompanySearchCriteria, type CompanySearchResult,
} from "@/lib/lead-finder";

export class CompaniesHouseError extends Error {
  constructor(message: string, public readonly status = 502, public readonly retryAfterSeconds?: number) {
    super(message);
  }
}

export function companiesHouseConfigured() {
  return !!process.env.COMPANIES_HOUSE_API_KEY?.trim();
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseResults(body: unknown, criteria: CompanySearchCriteria): CompanySearchResult {
  if (!object(body) || !Array.isArray(body.items) || body.items.length > LEAD_PAGE_SIZE ||
      !/^\d+$/.test(String(body.hits)) || !Number.isSafeInteger(Number(body.hits))) {
    throw new CompaniesHouseError("Companies House returned an invalid result format. No unverified results were added.");
  }
  let excludedUndated = 0;
  let excludedOutsideWindow = 0;
  let excludedSector = 0;
  const companies = new Map<string, CompanyLead>();
  for (const item of body.items) {
    if (!object(item) || typeof item.company_name !== "string" || !item.company_name.trim() ||
        typeof item.company_number !== "string" || !/^[A-Z0-9]{8}$/i.test(item.company_number) ||
        typeof item.company_status !== "string" || !item.company_status) {
      throw new CompaniesHouseError("Companies House returned an incomplete company record.");
    }
    const date = item.date_of_creation;
    if (date === undefined || date === null || date === "") { excludedUndated++; continue; }
    if (typeof date !== "string" || !isCalendarDate(date)) throw new CompaniesHouseError("Companies House returned an invalid incorporation date.");
    if (!dateInLeadRange(date, criteria.range)) { excludedOutsideWindow++; continue; }
    const sic = item.sic_codes;
    if (sic !== undefined && (!Array.isArray(sic) || sic.some((code) => typeof code !== "string" || !/^\d{5}$/.test(code)))) {
      throw new CompaniesHouseError("Companies House returned invalid SIC information.");
    }
    if (criteria.sicCodes.length && (!Array.isArray(sic) || !sic.some((code) => criteria.sicCodes.includes(code)))) {
      excludedSector++;
      continue;
    }
    const address = item.registered_office_address;
    if (address !== undefined && !object(address)) throw new CompaniesHouseError("Companies House returned an invalid registered office.");
    const office: string[] = [];
    if (object(address)) {
      for (const field of ["address_line_1", "address_line_2", "locality", "region", "postal_code", "country"]) {
        if (address[field] !== undefined && typeof address[field] !== "string") throw new CompaniesHouseError("Companies House returned an invalid address field.");
        if (typeof address[field] === "string" && address[field].trim()) office.push(address[field].trim());
      }
    }
    const companyNumber = item.company_number.toUpperCase();
    companies.set(companyNumber, {
      companyNumber, name: item.company_name, status: item.company_status, incorporatedOn: date,
      sicCodes: Array.isArray(sic) ? sic : [], registeredOffice: office.join(", ") || null,
      sourceUrl: `https://find-and-update.company-information.service.gov.uk/company/${companyNumber}`,
    });
  }
  const totalMatches = Number(body.hits);
  return {
    criteria, companies: [...companies.values()], totalMatches, rawCount: body.items.length,
    excludedUndated, excludedOutsideWindow, excludedSector,
    hasNext: body.items.length === LEAD_PAGE_SIZE && criteria.page * LEAD_PAGE_SIZE < Math.min(totalMatches, LEAD_RESULT_LIMIT),
  };
}

export async function searchCompaniesHouse(
  criteria: CompanySearchCriteria,
  apiKey = process.env.COMPANIES_HOUSE_API_KEY,
  fetcher: typeof fetch = fetch,
): Promise<CompanySearchResult> {
  if (!apiKey?.trim()) throw new CompaniesHouseError("Configuration needed: add COMPANIES_HOUSE_API_KEY to the private server environment, then restart. Never enter the key here.", 503);
  const url = new URL("https://api.company-information.service.gov.uk/advanced-search/companies");
  url.searchParams.set("incorporated_from", criteria.range.from);
  url.searchParams.set("incorporated_to", criteria.range.to);
  url.searchParams.set("size", String(LEAD_PAGE_SIZE));
  url.searchParams.set("start_index", String((criteria.page - 1) * LEAD_PAGE_SIZE));
  if (criteria.sicCodes.length) url.searchParams.set("sic_codes", criteria.sicCodes.join(","));
  let response: Response;
  try {
    response = await fetcher(url, {
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey.trim()}:`).toString("base64")}`, Accept: "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const timeout = error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name);
    throw new CompaniesHouseError(timeout ? "Companies House timed out. Try this page again." : "Could not reach Companies House. No results were added.", timeout ? 504 : 502);
  }
  if (response.status === 404) return parseResults({ hits: "0", items: [] }, criteria);
  if (response.status === 429) {
    const retry = response.headers.get("Retry-After");
    const seconds = retry && /^\d+$/.test(retry) ? Math.min(Math.max(Number(retry), 1), 3600) : 300;
    throw new CompaniesHouseError(`Companies House rate limit reached. Retry after ${seconds} seconds; requests are not retried automatically.`, 429, seconds);
  }
  if ([401, 403].includes(response.status)) throw new CompaniesHouseError("Companies House rejected the API key. Check private server configuration.", 502);
  if (response.status === 400) throw new CompaniesHouseError("Companies House rejected the search filters. Check the official SIC codes.", 400);
  if (!response.ok) throw new CompaniesHouseError(`Companies House is unavailable (HTTP ${response.status}). No results were added.`);
  let body: unknown;
  try { body = await response.json(); } catch { throw new CompaniesHouseError("Companies House returned unreadable JSON. No results were added."); }
  return parseResults(body, criteria);
}
