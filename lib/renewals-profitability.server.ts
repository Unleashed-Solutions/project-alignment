import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getWorkflowContext } from "@/lib/workflow-context.server";
import { getPlatformScope } from "@/lib/platform-scope";
import { getDashboardProjects, getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { calendarDate, actualTotals, actualGpVariance, parseActualFacts, parseRenewalFacts, readActualFacts, readRenewalFacts, noticeDeadline, type RenewalFacts } from "@/lib/renewals-profitability";
import { readQuoteContent, requireOfficialQuote } from "@/lib/commercial";
import { WorkflowError, workflowId, workflowObject } from "@/lib/workflow-input";

export interface RenewalSource {
  clientId: string; key: string; name: string; source: string; renewalDate: string | null; contractEndDate: string | null; noticeText: string | null; owner: string; href: string;
}
function latest<T extends { revision: number }>(rows: T[], key: (row: T) => string) {
  const map = new Map<string, T>();
  for (const row of rows) if (!map.has(key(row)) || map.get(key(row))!.revision < row.revision) map.set(key(row), row);
  return [...map.values()];
}
export async function getRenewalWorkspace(requested = "all") {
  const permitted = await getPlatformScope();
  if (requested !== "all" && requested !== "" && !permitted.clientIds.includes(requested)) throw new WorkflowError("Client is unavailable in the permitted scope.", 404);
  const scope = await getSectionDashboardScope(requested);
  const where = { clientId: { in: scope.clientIds } };
  const [services, licences, tasks, registers, snapshots] = await Promise.all([
    prisma.clientService.findMany({ where: { ...where, OR: [{ renewalDate: { not: null } }, { category: "MANAGED_IT", providedByUnleashed: 1 }] } }),
    prisma.clientLicence.findMany({ where }),
    prisma.projectTask.findMany({ where: { project: where, OR: [{ contractStartDate: { not: null } }, { contractEndDate: { not: null } }] }, include: { project: { select: { clientId: true } } } }),
    prisma.serviceAssessmentAnswer.findMany({ where: { ...where, assessmentKey: "msp-supplier-review", questionKey: "__specialist__" }, select: { id: true, clientId: true, answer: true } }),
    prisma.renewalPlanSnapshot.findMany({ where, orderBy: { revision: "desc" } }),
  ]);
  const sources: RenewalSource[] = [
    ...services.map(row => ({ clientId: row.clientId, key: `service:${row.id}`, name: row.product || row.serviceKey, source: "Current service register", renewalDate: row.renewalDate?.toISOString().slice(0, 10) ?? null, contractEndDate: null, noticeText: null, owner: "", href: `/clients/${row.clientId}` })),
    ...licences.map(row => ({ clientId: row.clientId, key: `licence:${row.id}`, name: `${row.platform} ${row.licenceType}`, source: "Client licensing register", renewalDate: row.renewalDate?.toISOString().slice(0, 10) ?? null, contractEndDate: null, noticeText: null, owner: "", href: `/clients/${row.clientId}` })),
    ...tasks.map(row => ({ clientId: row.project.clientId!, key: `task:${row.id}`, name: row.title, source: "Existing task contract dates (may originate from an asset expiry)", renewalDate: null, contractEndDate: row.contractEndDate?.toISOString().slice(0, 10) ?? null, noticeText: null, owner: row.assignee || "", href: `/projects/${row.projectId}` })),
  ];
  for (const register of registers) {
    if (!register.answer) continue;
    let data: unknown;
    try { data = JSON.parse(register.answer); } catch (error) { if (!(error instanceof SyntaxError)) throw error; throw new WorkflowError("An existing MSP register cannot be read. Repair it in its assessment before using renewal planning.", 500); }
    const object = workflowObject(data, ["organisation", "sectionNotes", "services"]);
    if (!Array.isArray(object.services)) throw new WorkflowError("An existing MSP service register is invalid.", 500);
    for (const value of object.services) {
      if (!value || typeof value !== "object") throw new WorkflowError("An existing MSP service row is invalid.", 500);
      const row = value as Record<string, unknown>;
      if (typeof row.id !== "string" || typeof row.name !== "string" || typeof row.product !== "string") throw new WorkflowError("An existing MSP service reference is invalid.", 500);
      if (!row.name.trim() && !row.product.trim()) continue;
      const field = (key: string) => { const value = row[key]; if (value == null) return ""; if (typeof value !== "string") throw new WorkflowError("An existing MSP renewal field is invalid.", 500); return value; };
      const renewalDate = field("renewalDate");
      sources.push({ clientId: register.clientId, key: `msp:${register.id}:${row.id}`, name: row.name || row.product, source: "MSP supplier assessment register", renewalDate: calendarDate(renewalDate, "MSP renewal date"), contractEndDate: null, noticeText: field("noticePeriod") || null, owner: field("owner"), href: "/assessments/service/msp-supplier-review" });
    }
  }
  const current = latest(snapshots, row => `${row.clientId}:${row.sourceKey}`);
  const plans = current.map(row => ({ ...row, content: readRenewalFacts(row.content), createdAt: row.createdAt.toISOString() }));
  const sourceMap = new Map(sources.map(source => [`${source.clientId}:${source.key}`, source]));
  const entries = sources.map(source => ({ source, plan: plans.find(plan => plan.clientId === source.clientId && plan.sourceKey === source.key) ?? null }));
  for (const plan of plans) if (!sourceMap.has(`${plan.clientId}:${plan.sourceKey}`)) entries.push({ source: { clientId: plan.clientId, key: plan.sourceKey, name: plan.content.name, source: plan.sourceKey.startsWith("manual:") ? "Manually recorded contract facts" : "Retained facts; original register row no longer available", renewalDate: null, contractEndDate: null, noticeText: null, owner: plan.content.owner, href: "" }, plan });
  return { scope, entries, snapshots: snapshots.map(row => ({ ...row, content: readRenewalFacts(row.content), createdAt: row.createdAt.toISOString() })) };
}
function expectedRevision(value: unknown) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= 2147483646) throw new WorkflowError("A saved revision or explicit new-record revision 0 is required.");
  return value;
}
async function saved<T>(action: () => Promise<T>) {
  try { return await action(); }
  catch (error) { if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === "P2002" || error.code === "P2034")) throw new WorkflowError("These facts changed elsewhere. Reload the latest snapshot; your edits have not overwritten it.", 409); throw error; }
}
export async function saveRenewal(input: unknown) {
  const b = workflowObject(input, ["clientId", "sourceKey", "revision", "facts"]);
  const context = await getWorkflowContext();
  const clientId = workflowId(b.clientId, true)!;
  if (!context.clientIds.includes(clientId)) throw new WorkflowError("Client is unavailable.", 403);
  const sourceKey = workflowId(b.sourceKey) ?? `manual:${randomUUID()}`;
  const expected = expectedRevision(b.revision);
  const workspace = await getRenewalWorkspace(clientId);
  const source = workspace.entries.find(entry => entry.source.key === sourceKey);
  if (!source && !sourceKey.startsWith("manual:")) throw new WorkflowError("Select an available source register row.", 404);
  if (!source && b.sourceKey) throw new WorkflowError("The previous renewal facts are unavailable; no replacement was created.", 404);
  const facts = parseRenewalFacts(b.facts);
  return saved(() => prisma.$transaction(async tx => {
    const current = await tx.renewalPlanSnapshot.findFirst({ where: { clientId, sourceKey }, orderBy: { revision: "desc" } });
    if ((current?.revision ?? 0) !== expected) throw new WorkflowError("Renewal facts changed. Reload the latest snapshot.", 409);
    const row = await tx.renewalPlanSnapshot.create({ data: { clientId, sourceKey, revision: expected + 1, content: JSON.stringify(facts), actor: context.attribution } });
    return { id: row.id, sourceKey, revision: row.revision, noticeDeadline: noticeDeadline(facts) };
  }));
}
export async function getActualWorkspace(projectId: string) {
  const scope = await getSectionDashboardScope("all");
  const project = (await getDashboardProjects(scope)).find(project => project.id === projectId);
  if (!project) throw new WorkflowError("Project is unavailable in the permitted Client/Parent scope.", 404);
  const rows = await prisma.projectActualSnapshot.findMany({
    where: { projectId, clientId: project.clientId, parentAccountId: project.parentAccountId },
    orderBy: { revision: "desc" },
  });
  const snapshots = rows.map(row => ({ ...row, content: readActualFacts(row.content), createdAt: row.createdAt.toISOString() }));
  return { project: { id: project.id, name: project.name, scopeName: project.client?.name ?? project.parentAccount?.name ?? "Parent", clientId: project.clientId, parentAccountId: project.parentAccountId }, current: latest(snapshots, row => `${row.basis}:${row.periodKey}`), snapshots };
}
export async function saveActual(input: unknown) {
  const b = workflowObject(input, ["projectId", "revision", "facts"]);
  const projectId = workflowId(b.projectId, true)!;
  const context = await getWorkflowContext();
  const workspace = await getActualWorkspace(projectId);
  const expected = expectedRevision(b.revision);
  const facts = parseActualFacts(b.facts);
  actualTotals(facts);
  return saved(() => prisma.$transaction(async tx => {
    const project = await tx.project.findFirst({ where: { id: projectId, clientId: workspace.project.clientId, parentAccountId: workspace.project.parentAccountId } });
    if (!project) throw new WorkflowError("The project scope changed. Reload before saving.", 409);
    const current = await tx.projectActualSnapshot.findFirst({ where: { projectId, basis: facts.basis, periodKey: facts.periodKey }, orderBy: { revision: "desc" } });
    if ((current?.revision ?? 0) !== expected) throw new WorkflowError("Actuals changed. Reload the current snapshot.", 409);
    let quoteSnapshot: string | null = current?.quoteSnapshot ?? null;
    let quoteId: string | null = current?.quoteId ?? null;
    if (!current && project.officialCommercial) {
      const quote = await tx.opportunityQuote.findFirst({ where: { id: project.officialQuoteId ?? "", projectId, clientId: project.clientId ?? "", status: "OFFICIAL" } });
      if (!quote || quote.content !== project.officialCommercial) throw new WorkflowError("Official quote snapshot is inconsistent. No inferred baseline was substituted.", 500);
      requireOfficialQuote(readQuoteContent(quote.content));
      quoteSnapshot = quote.content;
      quoteId = quote.id;
    }
    actualGpVariance(facts, quoteSnapshot);
    const row = await tx.projectActualSnapshot.create({ data: { projectId, clientId: project.clientId, parentAccountId: project.parentAccountId, basis: facts.basis, periodKey: facts.periodKey, revision: expected + 1, content: JSON.stringify(facts), quoteSnapshot, quoteId, actor: context.attribution } });
    return { id: row.id, revision: row.revision };
  }));
}
export function initialRenewalFacts(source: RenewalSource): RenewalFacts {
  return { version: 1, name: source.name, endDate: null, noticeValue: null, noticeUnit: null, owner: source.owner, nextAction: "", source: source.source };
}
