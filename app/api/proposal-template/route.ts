import { NextResponse } from "next/server";
import { marketingId } from "@/lib/marketing-drafts";
import { marketingFailure } from "@/lib/marketing-http";
import { proposalContext, selectedProposalQuote } from "@/lib/proposal.server";
import { loadProposalMaster, proposalDefaults, proposalPagesForQuote, defaultProposalPage } from "@/lib/proposal-template.server";
import { PROPOSAL_TEMPLATES } from "@/lib/proposal";
import { workflowFailure, readWorkflowRequest } from "@/lib/workflow-http";
import { WorkflowError, workflowObject } from "@/lib/workflow-input";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url), clientId = marketingId(url.searchParams.get("client")), projectId = url.searchParams.get("project") || null;
    const context = await proposalContext(clientId, projectId);
    if (url.searchParams.get("metadata") === "1") return NextResponse.json(context);
    const master = await loadProposalMaster();
    return NextResponse.json({ ...context, proposal: await proposalDefaults(master, clientId),
      pages: await Promise.all(PROPOSAL_TEMPLATES.map(item => defaultProposalPage(master, item.slide))) });
  } catch (error) { return error instanceof WorkflowError ? workflowFailure(error) : marketingFailure(error); }
}
export async function POST(request: Request) {
  try {
    const input = workflowObject(await readWorkflowRequest(request), ["clientId", "projectId", "quoteId"]);
    const clientId = marketingId(input.clientId), projectId = marketingId(input.projectId), quoteId = marketingId(input.quoteId);
    const quote = await selectedProposalQuote(clientId, projectId, quoteId);
    const master = await loadProposalMaster();
    return NextResponse.json({ quote, services: await proposalPagesForQuote(master, quote) });
  } catch (error) { return error instanceof WorkflowError ? workflowFailure(error) : marketingFailure(error); }
}
