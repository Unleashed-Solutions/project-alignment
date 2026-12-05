import { NextResponse } from "next/server";
import { getScope, listScopes, scopeAction } from "@/lib/scopes-of-work.server";
import { readWorkflowRequest, workflowFailure } from "@/lib/workflow-http";
export async function GET(request: Request) {
  try { const id = new URL(request.url).searchParams.get("id"); return NextResponse.json(id ? { scope: await getScope(id) } : { scopes: await listScopes() }); }
  catch (error) { return workflowFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json(await scopeAction(await readWorkflowRequest(request))); }
  catch (error) { return workflowFailure(error); }
}
