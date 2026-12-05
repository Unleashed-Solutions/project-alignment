import { NextResponse } from "next/server";
import { listMarketingDrafts, saveMarketingDraft } from "@/lib/marketing-drafts.server";
import { marketingFailure, readMarketingRequest } from "@/lib/marketing-http";

export async function GET(request: Request) {
  try { return NextResponse.json({ drafts: await listMarketingDrafts(new URL(request.url).searchParams.get("tool") ?? undefined) }); }
  catch (error) { return marketingFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json({ draft: await saveMarketingDraft(await readMarketingRequest(request)) }); }
  catch (error) { return marketingFailure(error); }
}
