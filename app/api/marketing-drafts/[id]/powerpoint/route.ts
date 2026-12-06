import { NextResponse } from "next/server";
import { getMarketingDraft } from "@/lib/marketing-drafts.server";
import { MarketingError } from "@/lib/marketing-drafts";
import { marketingFailure } from "@/lib/marketing-http";
import { PROPOSAL_FIELD, readNativeProposal } from "@/lib/proposal";
import { loadProposalMaster, exportNativeProposal } from "@/lib/proposal-template.server";
import { WorkflowError } from "@/lib/workflow-input";
import { workflowFailure } from "@/lib/workflow-http";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const draft = await getMarketingDraft((await params).id);
    if (draft.toolKey !== "proposals" || !draft.fields[PROPOSAL_FIELD]) throw new MarketingError("This saved document does not use the native master format.");
    const proposal = readNativeProposal(draft.fields[PROPOSAL_FIELD]);
    if (proposal.clientId !== draft.clientId || !draft.clientLabel || proposal.quote && proposal.quote.projectId !== draft.projectId) throw new MarketingError("The saved proposal context does not match its retained source references.", 409);
    const buffer = await exportNativeProposal(await loadProposalMaster(), proposal, draft.clientLabel);
    return new NextResponse(new Uint8Array(buffer), { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename="Unleashed-Proposal-${draft.id}-r${draft.revision}.pptx"`,
      "Cache-Control": "private, no-store",
    } });
  } catch (error) { return error instanceof WorkflowError ? workflowFailure(error) : marketingFailure(error); }
}
