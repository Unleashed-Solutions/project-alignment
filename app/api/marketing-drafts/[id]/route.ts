import { NextResponse } from "next/server";
import { getMarketingDraft, changeProposalDraft } from "@/lib/marketing-drafts.server";
import { marketingFailure, readMarketingRequest } from "@/lib/marketing-http";

type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Context) {
  try { return NextResponse.json({ draft: await getMarketingDraft((await params).id) }); }
  catch (error) { return marketingFailure(error); }
}
export async function POST(request: Request, { params }: Context) {
  try { return NextResponse.json({ draft: await changeProposalDraft((await params).id, await readMarketingRequest(request)) }); }
  catch (error) { return marketingFailure(error); }
}
