import { NextResponse } from "next/server";
import { getRenewalWorkspace, saveRenewal } from "@/lib/renewals-profitability.server";
import { readWorkflowRequest, workflowFailure } from "@/lib/workflow-http";
export async function GET(request: Request) {
  try { const data = await getRenewalWorkspace(new URL(request.url).searchParams.get("client") ?? "all"); return NextResponse.json({ entries: data.entries, snapshots: data.snapshots }); }
  catch (error) { return workflowFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json(await saveRenewal(await readWorkflowRequest(request))); }
  catch (error) { return workflowFailure(error); }
}
