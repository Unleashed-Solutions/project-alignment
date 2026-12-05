import "server-only";
import { Prisma, type OpportunityQuote, type Project } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireLeadProfile, serializeLeadReview } from "@/lib/lead-reviews.server";
import { getWorkflowContext } from "@/lib/workflow-context.server";
import { getPlatformScope } from "@/lib/platform-scope";
import { CLOSED_STAGES, STAGE_PROBABILITY } from "@/lib/platform-constants";
import { commercialTotals, parseLeadPrediction, parseQuoteContent, quoteAmounts, readLeadPrediction, readQuoteContent, requireOfficialQuote } from "@/lib/commercial";
import { WorkflowError, workflowId, workflowObject, workflowRevision, workflowText } from "@/lib/workflow-input";
const conflict = () => new WorkflowError("This commercial record changed elsewhere. Reload the latest version; unsaved fields were not overwritten.", 409);
const projectWhere = (clientIds: string[]) => ({ clientId: { in: clientIds } });
async function scopedProject(tx: Prisma.TransactionClient, id: string, clientIds: string[]) {
  const project = await tx.project.findFirst({ where: { id, ...projectWhere(clientIds) }, include: { client: { select: { name: true, isParentRecord: true, parentAccount: { select: { name: true } } } } } });
  if (!project?.clientId || !project.client) throw new WorkflowError("Opportunity is unavailable in the permitted Client scope.", 404);
  return project;
}
function quoteView(row: OpportunityQuote) {
  return { ...row, content: readQuoteContent(row.content), createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), appliedAt: row.appliedAt?.toISOString() ?? null };
}
export async function getCommercialLead(key: string) {
  const profile = await requireLeadProfile();
  const lead = await prisma.leadReview.findUnique({ where: { profileId_recordKey: { profileId: profile.id, recordKey: workflowText(key, "Lead reference", 191, true) } } });
  if (!lead) throw new WorkflowError("Save or select a manual lead review first.", 404);
  return serializeLeadReview(lead);
}
export async function getQuoteWorkspace(id: string) {
  const scope = await getPlatformScope();
  const p = await scopedProject(prisma, id, scope.clientIds);
  const rows = await prisma.opportunityQuote.findMany({ where: { projectId: p.id, clientId: { in: scope.clientIds } }, orderBy: { createdAt: "desc" } });
  const official = p.officialQuoteId ? rows.find((q) => q.id === p.officialQuoteId) : null;
  if (Boolean(p.officialQuoteId) !== Boolean(p.officialCommercial) || p.officialQuoteId && (!official || official.status !== "OFFICIAL" || official.content !== p.officialCommercial)) throw new WorkflowError("The selected official quote snapshot is inconsistent. No prediction fallback was substituted.", 500);
  return { project: { id: p.id, name: p.name, clientId: p.clientId, clientLabel: p.client!.isParentRecord ? p.client!.parentAccount?.name ?? p.client!.name : p.client!.name,
    stage: p.pipelineStage, commercialRevision: p.commercialRevision, officialQuoteId: p.officialQuoteId, predicted: readLeadPrediction(p.predictedCommercial),
    current: p.officialCommercial ? quoteAmounts(readQuoteContent(p.officialCommercial)) : readLeadPrediction(p.predictedCommercial) }, quotes: rows.map(quoteView) };
}
export async function commercialAction(input: unknown) {
  const preliminary = workflowObject(input, ["action", "key", "revision", "prediction", "clientId", "name", "projectId", "id", "title", "content", "projectRevision"]);
  const fields = preliminary.action === "lead-save" ? ["action", "key", "revision", "prediction"] : preliminary.action === "lead-convert" ? ["action", "key", "revision", "clientId", "name"] : preliminary.action === "quote-save" ? ["action", "projectId", "id", "revision", "title", "content"] : preliminary.action === "quote-apply" ? ["action", "projectId", "id", "revision", "projectRevision"] : ["action", "projectId", "id"];
  const b = workflowObject(input, fields);
  const scope = await getWorkflowContext();
  if (b.action === "lead-save" || b.action === "lead-convert") {
    const profile = await requireLeadProfile();
    const key = workflowText(b.key, "Lead reference", 191, true);
    const revision = workflowRevision(b.revision);
    return prisma.$transaction(async (tx) => {
      const where = { profileId: profile.id, recordKey: key };
      const lead = await tx.leadReview.findUnique({ where: { profileId_recordKey: where } });
      if (!lead) throw new WorkflowError("Saved lead review is unavailable.", 404);
      if (b.action === "lead-save") {
        if (lead.opportunityId) throw new WorkflowError("Converted prediction is read-only. Build a quote to change current figures.");
        const prediction = parseLeadPrediction(b.prediction);
        commercialTotals(prediction);
        const saved = await tx.leadReview.updateMany({ where: { ...where, commercialRevision: revision, opportunityId: null }, data: { predictedCommercial: JSON.stringify(prediction), commercialRevision: { increment: 1 } } });
        if (saved.count !== 1) throw conflict();
        return { lead: serializeLeadReview(await tx.leadReview.findUniqueOrThrow({ where: { profileId_recordKey: where } })) };
      }
      const clientId = workflowId(b.clientId, true)!;
      if (!scope.clientIds.includes(clientId)) throw new WorkflowError("The selected Client is unavailable.", 403);
      if (lead.opportunityId) {
        const existing = await scopedProject(tx, lead.opportunityId, scope.clientIds);
        if (existing.clientId !== clientId) throw new WorkflowError("This lead already belongs to another converted opportunity. No duplicate or reassignment was created.", 409);
        return { projectId: existing.id, alreadyConverted: true };
      }
      const prediction = readLeadPrediction(lead.predictedCommercial);
      if (!prediction?.offering) throw new WorkflowError("Save an explicit service / offering type before conversion. Unknown amounts may remain blank.");
      const client = await tx.client.findFirst({ where: { id: clientId, AND: { id: { in: scope.clientIds } } }, select: { id: true, parentAccountId: true } });
      if (!client) throw new WorkflowError("Client is unavailable.", 403);
      const locked = await tx.leadReview.updateMany({ where: { ...where, commercialRevision: revision, opportunityId: null }, data: { commercialRevision: { increment: 1 } } });
      if (locked.count !== 1) throw conflict();
      const project = await tx.project.create({ data: { name: workflowText(b.name, "Opportunity name", 200, true), clientId, parentAccountId: client.parentAccountId,
        description: `Manually converted ${lead.sourceKind.toLowerCase()} lead. Source reference: ${lead.recordKey}.`, source: "MANUAL", owner: scope.attribution,
        pipelineStage: "LIVE_PROJECT", probability: STAGE_PROBABILITY.LIVE_PROJECT, predictedCommercial: lead.predictedCommercial } });
      await tx.leadReview.update({ where: { profileId_recordKey: where }, data: { opportunityId: project.id, convertedAt: new Date() } });
      return { projectId: project.id, alreadyConverted: false };
    });
  }
  if (!["quote-save", "quote-apply", "quote-revise"].includes(String(b.action))) throw new WorkflowError("Select a supported commercial action.");
  const projectId = workflowId(b.projectId, true)!;
  return prisma.$transaction(async (tx) => {
    const p = await scopedProject(tx, projectId, scope.clientIds);
    const id = workflowId(b.id);
    const row = id ? await tx.opportunityQuote.findFirst({ where: { id, projectId: p.id, clientId: { in: scope.clientIds } } }) : null;
    if (id && !row) throw new WorkflowError("Quote is unavailable for this opportunity.", 404);
    if (b.action === "quote-save") {
      const content = parseQuoteContent(b.content);
      commercialTotals(quoteAmounts(content));
      const title = workflowText(b.title, "Quote title", 200, true).trim();
      if (row) {
        if (row.status !== "DRAFT") throw new WorkflowError("Official quotes are immutable. Create a linked new draft revision.");
        const saved = await tx.opportunityQuote.updateMany({ where: { id: row.id, projectId: p.id, revision: workflowRevision(b.revision), status: "DRAFT" }, data: { title, content: JSON.stringify(content), revision: { increment: 1 } } });
        if (saved.count !== 1) throw conflict();
        return { quote: quoteView(await tx.opportunityQuote.findUniqueOrThrow({ where: { id: row.id } })) };
      }
      const label = p.client!.isParentRecord ? p.client!.parentAccount?.name ?? p.client!.name : p.client!.name;
      return { quote: quoteView(await tx.opportunityQuote.create({ data: { projectId: p.id, clientId: p.clientId!, clientLabel: label, title, content: JSON.stringify(content), createdBy: scope.attribution } })) };
    }
    if (!row) throw new WorkflowError("Save or select a quote first.");
    if (b.action === "quote-revise") {
      if (row.status !== "OFFICIAL") throw new WorkflowError("Only an official snapshot needs a new linked revision. Existing drafts can be edited.");
      return { quote: quoteView(await tx.opportunityQuote.create({ data: { projectId: p.id, clientId: p.clientId!, clientLabel: row.clientLabel, title: `${row.title.slice(0, 175)} - revision`, content: row.content, previousQuoteId: row.id, createdBy: scope.attribution } })) };
    }
    if (row.revision !== workflowRevision(b.revision)) throw conflict();
    requireOfficialQuote(readQuoteContent(row.content));
    const selected = await tx.project.updateMany({ where: { id: p.id, ...projectWhere(scope.clientIds), commercialRevision: workflowRevision(b.projectRevision) },
      data: { officialQuoteId: row.id, officialCommercial: row.content, commercialRevision: { increment: 1 },
        ...(!CLOSED_STAGES.includes(p.pipelineStage) ? { pipelineStage: "QUOTING", probability: STAGE_PROBABILITY.QUOTING } : {}) } });
    if (selected.count !== 1) throw conflict();
    if (row.status === "DRAFT") {
      const applied = await tx.opportunityQuote.updateMany({ where: { id: row.id, revision: row.revision, status: "DRAFT" },
        data: { status: "OFFICIAL", appliedAt: new Date(), revision: { increment: 1 } } });
      if (applied.count !== 1) throw conflict();
    }
    return { quote: quoteView(await tx.opportunityQuote.findUniqueOrThrow({ where: { id: row.id } })), projectRevision: p.commercialRevision + 1 };
  });
}
export function activeCommercial(project: Pick<Project, "predictedCommercial" | "officialCommercial" | "officialQuoteId">) {
  if (Boolean(project.officialQuoteId) !== Boolean(project.officialCommercial)) throw new WorkflowError("Official quote and snapshot are inconsistent; estimates were not substituted.", 500);
  if (project.officialCommercial) requireOfficialQuote(readQuoteContent(project.officialCommercial));
  return project.officialCommercial ? { source: "OFFICIAL" as const, amounts: quoteAmounts(readQuoteContent(project.officialCommercial)) } :
    project.predictedCommercial ? { source: "PREDICTION" as const, amounts: readLeadPrediction(project.predictedCommercial)! } : null;
}
