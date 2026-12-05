import { NextResponse } from "next/server";
import { getActualWorkspace, saveActual } from "@/lib/renewals-profitability.server";
import { readWorkflowRequest, workflowFailure } from "@/lib/workflow-http";
export async function GET(request: Request) {
  try { return NextResponse.json(await getActualWorkspace(new URL(request.url).searchParams.get("projectId") ?? "")); }
  catch (error) { return workflowFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json(await saveActual(await readWorkflowRequest(request))); }
  catch (error) { return workflowFailure(error); }
}
