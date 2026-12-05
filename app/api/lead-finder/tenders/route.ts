import { LeadInputError } from "@/lib/lead-finder";
import { requireLeadProfile, LeadProfileError } from "@/lib/lead-reviews.server";
import { searchTenderNotices, TenderSourceError } from "@/lib/integrations/find-a-tender/client";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  try {
    await requireLeadProfile();
    return Response.json(await searchTenderNotices(new URL(request.url).searchParams), { headers });
  } catch (error) {
    if (error instanceof LeadInputError || error instanceof LeadProfileError || error instanceof TenderSourceError) {
      return Response.json({ error: error.message }, {
        status: error instanceof TenderSourceError ? error.status : error instanceof LeadProfileError ? 403 : 400, headers,
      });
    }
    console.error("Tender discovery failed:", error instanceof Error ? error.name : "Unknown error");
    return Response.json({ error: "Tender discovery could not complete. No new records were added." }, { status: 500, headers });
  }
}
