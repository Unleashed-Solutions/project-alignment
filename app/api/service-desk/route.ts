import { NextResponse } from "next/server";
import { getServiceTicket, listServiceTickets, serviceDeskAction } from "@/lib/service-desk.server";
import { readWorkflowRequest, workflowFailure } from "@/lib/workflow-http";

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    return NextResponse.json(id ? await getServiceTicket(id) : { tickets: await listServiceTickets() });
  } catch (error) { return workflowFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json(await serviceDeskAction(await readWorkflowRequest(request))); }
  catch (error) { return workflowFailure(error); }
}
