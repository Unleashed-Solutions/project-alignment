import { PrismaClient } from "@prisma/client";
import { quoteSelection } from "../lib/quote-selections";
import { requireOfficialQuote, type QuoteContent } from "../lib/commercial";
import { loadProposalMaster, proposalDefaults, proposalPagesForQuote, defaultProposalPage } from "../lib/proposal-template.server";
import { proposalQuoteSnapshot } from "../lib/proposal.server";
import { readNativeProposal, PROPOSAL_FIELD } from "../lib/proposal";

const clientId = "align-iq-master-test";
const projectId = `${clientId}-native-project`, quoteId = `${clientId}-native-quote`, draftId = `${clientId}-native-proposal`;
const actor = "DEMO native proposal fixture - synthetic, not authenticated";
const prisma = new PrismaClient();

async function main() {
  if (!process.argv.includes("--create-master-test-proposal") || !process.env.DATABASE_URL?.startsWith("file:")) {
    throw new Error("Explicit --create-master-test-proposal and a local DATABASE_URL are required. This utility never runs at startup.");
  }
  const master = await loadProposalMaster();
  const content: QuoteContent = { version: 1, termMonths: 6, taxNote: "DEMO fictional test quote; no financial posting or accepted contract.",
    lines: ["fractional_cto:days-4", "fractional_ciso:days-12", "support:base", "managed:rmm", "managed:edr", "managed:email-security", "managed:m365-backup"].map((id, index) => {
      const selection = quoteSelection(id);
      if (!selection) throw new Error("The expected demo catalogue selection is unavailable.");
      return { catalogueId: id, offering: selection.offering, billing: selection.billing,
        description: `DEMO fictional scope: ${selection.label}. Review actual scope before any real proposal.`,
        quantityMilli: index < 2 ? 1000 : 5000, unitCostPence: 1000 + index * 100, unitSellPence: 2500 + index * 200 };
    }) };
  requireOfficialQuote(content);
  const proposal = await proposalDefaults(master, clientId);
  proposal.heard = "DEMO discovery: the fictional test account needs clearer technology leadership, independent security oversight and reliable managed support.";
  proposal.recommend = "DEMO recommendation: review the seven explicitly selected quote items, confirm package scope and preserve annual-day entitlements. Optional backup assessment is not included.";
  proposal.pricingNote = "DEMO ONLY: all figures are fictional test data in GBP. This is not a commercial offer, invoice or accepted contract.";
  proposal.quote = proposalQuoteSnapshot({ id: quoteId, projectId, revision: 2, content: JSON.stringify(content) }, quoteId);
  proposal.services = await proposalPagesForQuote(master, proposal.quote);
  proposal.additional = [await defaultProposalPage(master, 66)];
  readNativeProposal(JSON.stringify(proposal));
  const result = await prisma.$transaction(async tx => {
    const parent = await tx.parentAccount.findUnique({ where: { name: "Test Parent" }, select: { id: true, isMultiSite: true } });
    const clients = await tx.client.findMany({ where: { OR: [{ id: clientId }, { name: "MASTER TEST" }] }, select: { id: true, name: true, notes: true, parentAccountId: true } });
    if (!parent?.isMultiSite || clients.length !== 1 || clients[0].id !== clientId || clients[0].name !== "MASTER TEST" ||
        !clients[0].notes?.includes("ALIGN_IQ_MASTER_TEST_V1") || clients[0].parentAccountId !== parent.id) throw new Error("The existing guarded MASTER TEST / Test Parent is required; no account will be created or changed.");
    const [project, quote, draft] = await Promise.all([
      tx.project.findUnique({ where: { id: projectId } }), tx.opportunityQuote.findUnique({ where: { id: quoteId } }),
      tx.marketingDraft.findUnique({ where: { id: draftId } }),
    ]);
    if (project || quote || draft) {
      if (project?.clientId === clientId && quote?.clientId === clientId && quote.projectId === projectId && quote.createdBy === actor &&
          draft?.clientId === clientId && draft.projectId === projectId && draft.ownerLabel === actor && draft.toolKey === "proposals") return { additions: 0, preservedExisting: true };
      throw new Error("Existing fixture IDs have unknown/manual ownership or are incomplete. Nothing was changed.");
    }
    await tx.project.create({ data: { id: projectId, clientId, name: "DEMO native proposal / seven standard quote items",
      description: "DEMO synthetic proposal-format fixture. No real client, contract, delivery or financial activity.",
      pipelineStage: "QUOTING", owner: actor } });
    await tx.opportunityQuote.create({ data: { id: quoteId, projectId, clientId, clientLabel: "MASTER TEST",
      title: "DEMO official standard-service quote - fictional prices", content: JSON.stringify(content),
      status: "OFFICIAL", revision: 2, appliedAt: new Date(), createdBy: actor } });
    await tx.project.update({ where: { id: projectId }, data: { officialQuoteId: quoteId, officialCommercial: JSON.stringify(content), commercialRevision: 2 } });
    await tx.marketingDraft.create({ data: { id: draftId, clientId, projectId, clientLabel: "MASTER TEST",
      projectLabel: "DEMO native proposal / seven standard quote items", toolKey: "proposals",
      title: "DEMO editable master proposal - seven selected services", ownerLabel: actor,
      content: JSON.stringify({ [PROPOSAL_FIELD]: JSON.stringify(proposal) }) } });
    return { additions: 3, preservedExisting: false };
  });
  console.log(JSON.stringify({ clientId, draftId, ...result, synthetic: true, liveEmails: false, financialPosting: false }));
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Demo proposal creation failed."); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
