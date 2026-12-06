import "server-only";
import { Prisma, type ScopeOfWork } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { assignedEngineer, getWorkflowContext } from "@/lib/workflow-context.server";
import { WorkflowError, workflowId, workflowObject, workflowRevision } from "@/lib/workflow-input";
import { assertScopeHandover, parseScopeContent, parseScopeSave, type ScopeRecord } from "@/lib/scopes-of-work";
import { masterTestLabel } from "@/lib/master-test-presentation";

function scoped(clientIds: string[]): Prisma.ScopeOfWorkWhereInput { return { OR: [{ clientId: null }, { clientId: { in: clientIds } }] }; }
const conflict = () => new WorkflowError("This scope changed or was handed over elsewhere. Your edits were not saved. Reload the latest scope.", 409);
const missing = () => new WorkflowError("Scope not found in the available Client scope.", 404);
function record(row: ScopeOfWork): ScopeRecord {
  return { ...row, title:masterTestLabel(row.clientId,row.title), ownerLabel:row.ownerLabel ? masterTestLabel(row.clientId,row.ownerLabel) : row.ownerLabel, content: parseScopeContent(JSON.parse(row.content), true), handedOverAt: row.handedOverAt?.toISOString() ?? null, updatedAt: row.updatedAt.toISOString() };
}
async function clientReference(tx: Prisma.TransactionClient, id: string | null, opportunityId: string | null, clientIds: string[]) {
  if (!id) return null;
  const client = await tx.client.findFirst({ where: { id, AND: { id: { in: clientIds } } }, select: { name: true, parentAccountId: true, isParentRecord: true, parentAccount: { select: { name: true } } } });
  if (!client) throw new WorkflowError("The selected Client is unavailable.", 403);
  const project = opportunityId ? await tx.project.findFirst({ where: { id: opportunityId, OR: [{ clientId: id }, ...(client.parentAccountId ? [{ parentAccountId: client.parentAccountId }] : [])] } }) : null;
  if (opportunityId && !project) throw new WorkflowError("The linked opportunity / project belongs to a different Client / Parent or is unavailable.");
  return { label: client.isParentRecord ? client.parentAccount?.name ?? client.name : client.name, project };
}
export async function scopeOptions() {
  const scope = await getWorkflowContext();
  const clients = await prisma.client.findMany({ where: { id: { in: scope.clientIds } }, orderBy: { name: "asc" }, select: { id: true, name: true, isParentRecord: true, parentAccountId: true, parentAccount: { select: { name: true } } } });
  const parentIds = clients.flatMap((c) => c.parentAccountId ? [c.parentAccountId] : []);
  const projects = await prisma.project.findMany({ where: { OR: [{ clientId: { in: scope.clientIds } }, { parentAccountId: { in: parentIds } }] }, select: { id: true, name: true, clientId: true, parentAccountId: true, pipelineStage: true }, orderBy: { name: "asc" } });
  return { people: scope.people, projects, clients: clients.map((c) => ({ id: c.id, name: c.isParentRecord ? c.parentAccount?.name ?? c.name : c.name, parentAccountId: c.parentAccountId })) };
}
export async function listScopes() {
  const scope = await getPlatformScope();
  return (await prisma.scopeOfWork.findMany({ where: scoped(scope.clientIds), orderBy: { updatedAt: "desc" } })).map(record);
}
export async function getScope(id: string) {
  workflowId(id, true);
  const scope = await getPlatformScope();
  const row = await prisma.scopeOfWork.findFirst({ where: { ...scoped(scope.clientIds), id } });
  if (!row) throw missing();
  return record(row);
}
export async function scopeAction(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new WorkflowError("A scope request object is required.");
  const action = (input as Record<string, unknown>).action;
  const scope = await getWorkflowContext();
  if (action === "save") {
    const data = parseScopeSave(input);
    return prisma.$transaction(async (tx) => {
      const reference = await clientReference(tx, data.clientId, data.opportunityId, scope.clientIds);
      const content = { ...data.content, tasks: data.content.tasks.map((task) => ({ ...task, engineerLabel: assignedEngineer(task.engineerKey, scope.people).engineerLabel })) };
      const saved = { title: data.title, clientId: data.clientId, clientLabel: reference?.label ?? null, opportunityId: data.opportunityId, content: JSON.stringify(content) };
      if (!data.id) return { scope: record(await tx.scopeOfWork.create({ data: { ...saved, ownerLabel: scope.attribution } })) };
      const updated = await tx.scopeOfWork.updateMany({ where: { ...scoped(scope.clientIds), id: data.id, revision: data.revision!, status: "DRAFT" }, data: { ...saved, revision: { increment: 1 } } });
      if (updated.count !== 1) throw conflict();
      return { scope: record(await tx.scopeOfWork.findFirstOrThrow({ where: { ...scoped(scope.clientIds), id: data.id } })) };
    });
  }
  if (action !== "handover") throw new WorkflowError("Unsupported scope action.");
  const b = workflowObject(input, ["action", "id", "revision"]);
  const id = workflowId(b.id, true)!, revision = workflowRevision(b.revision);
  return prisma.$transaction(async (tx) => {
    const row = await tx.scopeOfWork.findFirst({ where: { ...scoped(scope.clientIds), id } });
    if (!row) throw missing();
    if (row.status === "HANDED_OVER") {
      if (!row.projectId || !await tx.project.findFirst({ where: { id: row.projectId, OR: [{ clientId: { in: scope.clientIds } }, { parentAccount: { clients: { some: { id: { in: scope.clientIds } } } } }] } })) throw new WorkflowError("The original handover project is unavailable. No duplicate project was created.", 409);
      return { scope: record(row), projectId: row.projectId };
    }
    if (row.revision !== revision) throw conflict();
    const content = record(row).content;
    assertScopeHandover(content, row.clientId);
    const reference = await clientReference(tx, row.clientId, row.opportunityId, scope.clientIds);
    const now = new Date();
    const locked = await tx.scopeOfWork.updateMany({ where: { ...scoped(scope.clientIds), id, revision, status: "DRAFT" }, data: { status: "HANDED_OVER", handedOverAt: now, revision: { increment: 1 } } });
    if (locked.count !== 1) throw conflict();
    const project = reference?.project ?? await tx.project.create({ data: {
      name: row.title, description: content.description, clientId: row.clientId, owner: scope.attribution, source: "PRESALES_SCOPE", status: "PLANNED",
      // Handover is not a sale won and does not invent a financial value.
      pipelineStage: "LIVE_PROJECT",
    } });
    const max = await tx.projectTask.aggregate({ where: { projectId: project.id }, _max: { order: true } });
    await tx.projectTask.createMany({ data: content.tasks.map((task, index) => ({
      projectId: project.id, title: task.title.trim(), description: task.description || null,
      assignee: task.engineerLabel ?? null, plannedHours: task.hours, groupName: `Scope of Works: ${row.title}`,
      origin: "PRESALES", sourceItemId: row.id, order: (max._max.order ?? -1) + 1 + index,
    })) });
    await tx.scopeOfWork.updateMany({ where: { ...scoped(scope.clientIds), id, status: "HANDED_OVER" }, data: { projectId: project.id } });
    return { scope: record(await tx.scopeOfWork.findFirstOrThrow({ where: { ...scoped(scope.clientIds), id } })), projectId: project.id };
  });
}
