import { LeadInputError, parseCompanySearch } from "@/lib/lead-finder";
import { CompaniesHouseError, searchCompaniesHouse } from "@/lib/integrations/companies-house/client";
import { companyLeadReviews, LeadProfileError, requireLeadProfile } from "@/lib/lead-reviews.server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  try {
    const criteria = parseCompanySearch(new URL(request.url).searchParams);
    const profile = await requireLeadProfile();
    const result = await searchCompaniesHouse(criteria);
    const reviews = await companyLeadReviews(profile.id, result.companies.map((c) => c.companyNumber));
    return Response.json({ ...result, reviews, fetchedAt: new Date().toISOString() }, { headers });
  } catch (error) {
    if (error instanceof CompaniesHouseError) {
      if (error.retryAfterSeconds) headers["Retry-After"] = String(error.retryAfterSeconds);
      return Response.json({ error: error.message }, { status: error.status, headers });
    }
    if (error instanceof LeadInputError || error instanceof LeadProfileError) {
      return Response.json({ error: error.message }, { status: error instanceof LeadProfileError ? 403 : 400, headers });
    }
    console.error("Lead Finder search failed:", error instanceof Error ? error.name : "Unknown error");
    return Response.json({ error: "Lead Finder could not complete this search. No results were added." }, { status: 500, headers });
  }
}
