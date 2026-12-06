import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { readQuoteContent } from "@/lib/commercial";
import { marketingId, MarketingError } from "@/lib/marketing-drafts";
import { PROPOSAL_FIELD, readNativeProposal, type ProposalQuote } from "@/lib/proposal";

export function proposalQuoteSnapshot(row: { id: string; projectId: string; revision: number; content: string }, currentId: string | null, indices?: number[]): ProposalQuote {
  const content = readQuoteContent(row.content);
  const selected = indices ?? content.lines.map((_, index) => index);
  if (!selected.length || selected.length > 100 || new Set(selected).size !== selected.length ||
      selected.some(index => !Number.isInteger(index) || index < 0 || index >= content.lines.length)) throw new MarketingError("Select valid, distinct official quote items.");
  return { id: row.id, projectId: row.projectId, revision: row.revision, termMonths: content.termMonths, currentAtAssembly: currentId === row.id,
    rows: selected.map(index => {
      const line = content.lines[index];
      return { index, offering: line.offering, description: line.description, billing: line.billing,
        quantityMilli: line.quantityMilli, unitSellPence: line.unitSellPence, catalogueId: line.catalogueId ?? null };
    }) };
}
export async function proposalContext(clientId: string, projectId: string | null) {
  marketingId(clientId); if (projectId) marketingId(projectId);
  const scope = await getPlatformScope();
  const client = await prisma.client.findFirst({ where: { id: clientId, AND: { id: { in: scope.clientIds } } }, select: { parentAccountId: true } });
  if (!client) throw new MarketingError("The proposal Client is unavailable in the permitted scope.", 403);
  if (!projectId) return { currentQuoteId: null, quotes: [] };
  const project = await prisma.project.findFirst({ where: { id: projectId, OR: [{ clientId }, ...(client.parentAccountId ? [{ parentAccountId: client.parentAccountId }] : [])] }, select: { officialQuoteId: true } });
  if (!project) throw new MarketingError("The proposal project belongs to a different Client / Parent.", 403);
  const quotes = await prisma.opportunityQuote.findMany({ where: { projectId, clientId, status: "OFFICIAL" }, orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, title: true, revision: true, appliedAt: true } });
  return { currentQuoteId: project.officialQuoteId, quotes };
}
export async function selectedProposalQuote(clientId: string, projectId: string, quoteId: string) {
  marketingId(quoteId);
  const context = await proposalContext(clientId, projectId);
  const row = await prisma.opportunityQuote.findFirst({ where: { id: quoteId, clientId, projectId, status: "OFFICIAL" } });
  if (!row) throw new MarketingError("The selected official quote belongs to a different Client / project or is unavailable.", 403);
  return proposalQuoteSnapshot(row, context.currentQuoteId);
}
export async function validateProposalSave(tx: Prisma.TransactionClient, fields: Record<string, string>, clientId: string | null, projectId: string | null) {
  if (!fields[PROPOSAL_FIELD]) return;
  const data = readNativeProposal(fields[PROPOSAL_FIELD]);
  if (data.clientId !== clientId) throw new MarketingError("This master-format draft belongs to another Client. Keep its original context or start a new draft; existing content is retained.");
  if (!data.quote) return;
  if (data.quote.projectId !== projectId) throw new MarketingError("The selected quote belongs to another project. Keep its original context or explicitly refresh the quote.");
  const row = await tx.opportunityQuote.findFirst({ where: { id: data.quote.id, clientId: data.clientId, projectId: data.quote.projectId, status: "OFFICIAL" } });
  if (!row) throw new MarketingError("The referenced official quote is unavailable for this Client / project.", 403);
  const expected = proposalQuoteSnapshot(row, null, data.quote.rows.map(item => item.index));
  const sameRows = data.quote.rows.every((row, index) => {
    const original = expected.rows[index];
    return original && row.index === original.index && row.offering === original.offering && row.description === original.description &&
      row.billing === original.billing && row.quantityMilli === original.quantityMilli && row.unitSellPence === original.unitSellPence &&
      (row.catalogueId ?? null) === (original.catalogueId ?? null);
  });
  if (data.quote.revision !== expected.revision || data.quote.termMonths !== expected.termMonths || !sameRows) {
    throw new MarketingError("Linked quote figures cannot be edited inside a proposal. Explicitly select a different official snapshot or revise the quote first.");
  }
}
