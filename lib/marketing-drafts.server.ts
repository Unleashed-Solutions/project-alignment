import "server-only";
import { Prisma, type MarketingDraft } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { getWorkspaceIdentity } from "@/lib/current-profile";
import {
  MarketingError, marketingId, marketingTool, parseMarketingSave, parseMarketingWorkflow,
  type MarketingDraftRecord, type MarketingDraftSummary,
} from "@/lib/marketing-drafts";
import { readMarketingDraft } from "@/lib/workspace-structures";
import { validateProposalSave } from "@/lib/proposal.server";
import { WorkflowError } from "@/lib/workflow-input";
import { masterTestLabel } from "@/lib/master-test-presentation";

const conflict = () => new MarketingError("This draft changed or was finalised elsewhere. Your edits were not saved. Reload the latest version, or explicitly save your edits as a new draft.", 409);
const missing = () => new MarketingError("Saved draft not found in the available Client scope.", 404);

function where(clientIds: string[]): Prisma.MarketingDraftWhereInput {
  return { OR: [{ clientId: null }, { clientId: { in: clientIds } }] };
}
function summary(row: Omit<MarketingDraft, "content">): MarketingDraftSummary {
  return {
    id: row.id, toolKey: row.toolKey, title: masterTestLabel(row.clientId,row.title), clientId: row.clientId, projectId: row.projectId,
    clientLabel: row.clientLabel, projectLabel: row.projectLabel, ownerLabel: row.ownerLabel ? masterTestLabel(row.clientId,row.ownerLabel) : null,
    status: row.status, revision: row.revision, basedOnId: row.basedOnId,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), finalisedAt: row.finalisedAt?.toISOString() ?? null,
  };
}
function record(row: MarketingDraft): MarketingDraftRecord {
  const tool = marketingTool(row.toolKey);
  return { ...summary(row), fields: readMarketingDraft(row.content, tool.sections.flatMap((section) => section.fields.map((field) => field.key))) };
}
async function context() {
  const [scope, identity] = await Promise.all([getPlatformScope(), getWorkspaceIdentity()]);
  return { ...scope, attribution: identity?.person.name ?? scope.actorName };
}

export async function listMarketingDrafts(toolKey?: string, clientId?: string, limit: number | null = 100) {
  if (toolKey) marketingTool(toolKey);
  const scope = await getPlatformScope();
  if (clientId && !scope.clientIds.includes(clientId)) throw new MarketingError("Client is unavailable in the permitted scope.", 403);
  const rows = await prisma.marketingDraft.findMany({
    where: { ...where(scope.clientIds), ...(toolKey ? { toolKey } : {}), ...(clientId ? {clientId} : {}) }, take: limit ?? undefined, orderBy: { updatedAt: "desc" },
    select: { id: true, toolKey: true, title: true, clientId: true, projectId: true, clientLabel: true, projectLabel: true, ownerLabel: true, status: true, revision: true, basedOnId: true, createdAt: true, updatedAt: true, finalisedAt: true },
  });
  return rows.map(summary);
}

export async function getMarketingDraft(id: string) {
  marketingId(id);
  const scope = await getPlatformScope();
  const row = await prisma.marketingDraft.findFirst({ where: { ...where(scope.clientIds), id } });
  if (!row) throw missing();
  return record(row);
}

export async function saveMarketingDraft(input: unknown) {
  const data = parseMarketingSave(input);
  const scope = await context();
  return prisma.$transaction(async (tx) => {
    let clientLabel: string | null = null;
    let projectLabel: string | null = null;
    if (data.clientId) {
      const client = await tx.client.findFirst({
        where: { id: data.clientId, AND: { id: { in: scope.clientIds } } },
        select: { name: true, parentAccountId: true, isParentRecord: true, parentAccount: { select: { name: true } } },
      });
      if (!client) throw new MarketingError("The selected Client is unavailable. Reselect a Client before saving.", 403);
      clientLabel = client.isParentRecord ? client.parentAccount?.name ?? client.name : client.name;
      if (data.projectId) {
        const project = await tx.project.findFirst({
          where: { id: data.projectId, OR: [{ clientId: data.clientId }, ...(client.parentAccountId ? [{ parentAccountId: client.parentAccountId }] : [])] },
          select: { name: true },
        });
        if (!project) throw new MarketingError("The project is unavailable or belongs to a different Client / Parent.");
        projectLabel = project.name;
      }
    }
    try { await validateProposalSave(tx, data.fields, data.clientId, data.projectId); }
    catch (error) { if (error instanceof WorkflowError) throw new MarketingError(error.message, error.status); throw error; }
    const saved = {
      toolKey: data.toolKey, title: data.title, content: JSON.stringify(data.fields),
      clientId: data.clientId, projectId: data.projectId, clientLabel, projectLabel,
    };
    if (!data.id) return record(await tx.marketingDraft.create({ data: { ...saved, ownerLabel: scope.attribution } }));
    const existing = await tx.marketingDraft.findFirst({ where: { ...where(scope.clientIds), id: data.id } });
    if (!existing) throw missing();
    if (existing.toolKey !== data.toolKey) throw new MarketingError("A saved draft cannot change Marketing tool.");
    const updated = await tx.marketingDraft.updateMany({
      where: { ...where(scope.clientIds), id: data.id, revision: data.revision, status: "DRAFT" },
      data: { ...saved, revision: { increment: 1 } },
    });
    if (updated.count !== 1) throw conflict();
    return record(await tx.marketingDraft.findFirstOrThrow({ where: { ...where(scope.clientIds), id: data.id } }));
  });
}

export async function changeProposalDraft(id: string, input: unknown) {
  marketingId(id);
  const action = parseMarketingWorkflow(input);
  const scope = await context();
  return prisma.$transaction(async (tx) => {
    const row = await tx.marketingDraft.findFirst({ where: { ...where(scope.clientIds), id } });
    if (!row) throw missing();
    if (row.toolKey !== "proposals") throw new MarketingError("Only proposals have a Finalise / Revise workflow.");
    if (row.revision !== action.revision) throw conflict();
    if (action.action === "finalise") {
      const updated = await tx.marketingDraft.updateMany({
        where: { ...where(scope.clientIds), id, revision: action.revision, status: "DRAFT" },
        data: { status: "FINALISED", finalisedAt: new Date(), revision: { increment: 1 } },
      });
      if (updated.count !== 1) throw conflict();
      return record(await tx.marketingDraft.findFirstOrThrow({ where: { ...where(scope.clientIds), id } }));
    }
    if (row.status !== "FINALISED") throw new MarketingError("Finalise the saved proposal before revising it.");
    return record(await tx.marketingDraft.create({ data: {
      toolKey: row.toolKey, title: row.title, content: row.content,
      clientId: row.clientId, projectId: row.projectId, clientLabel: row.clientLabel, projectLabel: row.projectLabel,
      ownerLabel: scope.attribution, basedOnId: row.id,
    } }));
  });
}
