import { NextResponse } from "next/server";
import { getServiceTicket, listServiceTickets, serviceDeskAction } from "@/lib/service-desk.server";
import { readWorkflowRequest, workflowFailure } from "@/lib/workflow-http";
import { filterServiceTickets } from "@/lib/service-desk";

export async function GET(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    const query = new URL(request.url).searchParams;
    const client = query.get("client");
    return NextResponse.json(id ? await getServiceTicket(id) : { tickets: filterServiceTickets(await listServiceTickets(client === "all" ? undefined : client || undefined), query) });
  } catch (error) { return workflowFailure(error); }
}
export async function POST(request: Request) {
  try { return NextResponse.json(await serviceDeskAction(await readWorkflowRequest(request))); }
  catch (error) { return workflowFailure(error); }
}
