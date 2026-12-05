import { NextResponse } from "next/server";
import { commercialAction, getCommercialLead, getQuoteWorkspace } from "@/lib/commercial.server";
import { readWorkflowRequest, workflowFailure } from "@/lib/workflow-http";
export async function GET(request: Request) {
  try { const query = new URL(request.url).searchParams; return NextResponse.json(query.get("key") ? { lead: await getCommercialLead(query.get("key")!) } : await getQuoteWorkspace(query.get("projectId") ?? "")); }
  catch (error) { return workflowFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json(await commercialAction(await readWorkflowRequest(request))); }
  catch (error) { return workflowFailure(error); }
}
