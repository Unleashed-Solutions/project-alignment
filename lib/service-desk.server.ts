import "server-only";
import { Prisma, type ServiceTicket } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { assignedEngineer, getWorkflowContext } from "@/lib/workflow-context.server";
import { WorkflowError, workflowId, workflowObject } from "@/lib/workflow-input";
import { businessMinutesBetween, CalendarCoverageError } from "@/lib/service-calendar";
import { closeResolution, readResolutionPauses, reopenResolution, RESOLUTION_TARGETS, resolutionSla, type ResolutionRecord } from "@/lib/service-resolution";
import { isHumanCustomerCommunication, parseCommunication, parseProblem, parseTicketCreate, parseTicketUpdate, RESPONSE_TARGETS, responseSla, ticketRoute, type TicketView } from "@/lib/service-desk";

const conflict = () => new WorkflowError("This ticket changed elsewhere. Your action was not saved. Reload the latest ticket before retrying.", 409);
const missing = () => new WorkflowError("Ticket not found in the available Client scope.", 404);
function view(row: ServiceTicket, now = new Date(), resolution: ResolutionRecord | null = null): TicketView {
  const internal = resolutionSla(resolution, now);
  return { ...row, createdAt:row.createdAt.toISOString(), triagedAt: row.triagedAt?.toISOString() ?? null, firstResponseAt: row.firstResponseAt?.toISOString() ?? null, sla: responseSla(row, now), resolution: !row.triagedAt ? { ...internal, state: "UNTRIAGED", error: null } : internal, calculatedAt: now.toISOString() };
}
async function scopedClient(tx: Prisma.TransactionClient, id: string, clientIds: string[]) {
  const client = await tx.client.findFirst({ where: { id, AND: { id: { in: clientIds } } }, select: { name: true, isParentRecord: true, parentAccount: { select: { name: true } } } });
  if (!client) throw new WorkflowError("The selected Client is unavailable.", 403);
  return client.isParentRecord ? client.parentAccount?.name ?? client.name : client.name;
}
export async function serviceDeskOptions() {
  const scope = await getWorkflowContext();
  const [clients, problems] = await Promise.all([
    prisma.client.findMany({ where: { id: { in: scope.clientIds } }, orderBy: { name: "asc" }, select: { id: true, name: true, isParentRecord: true, parentAccount: { select: { name: true } } } }),
    prisma.serviceProblem.findMany({ where: scope.clientWhere, orderBy: { createdAt: "desc" } }),
  ]);
  return { clients: clients.map((c) => ({ id: c.id, name: c.isParentRecord ? c.parentAccount?.name ?? c.name : c.name })), people: scope.people, routing: scope.routing, helpline: scope.helpline, problems: problems.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })) };
}
export async function listServiceTickets(clientId?: string) {
  const scope = await getPlatformScope();
  if(clientId&&!scope.clientIds.includes(clientId))throw new WorkflowError("Client is unavailable in the permitted scope.",403);
  const now = new Date();
  const where = {...scope.clientWhere,...(clientId?{clientId}:{})};
  const [rows, clocks] = await Promise.all([
    prisma.serviceTicket.findMany({ where, orderBy: { updatedAt: "desc" } }),
    prisma.serviceResolutionClock.findMany({ where }),
  ]);
  const byTicket = new Map(clocks.map(clock => [clock.ticketId, clock]));
  return rows.map(row => view(row, now, byTicket.get(row.id) ?? null));
}
export async function getServiceTicket(id: string) {
  workflowId(id, true);
  const scope = await getPlatformScope();
  const ticket = await prisma.serviceTicket.findFirst({ where: { ...scope.clientWhere, id } });
  if (!ticket) throw missing();
  const events = await prisma.serviceTicketEvent.findMany({ where: { ...scope.clientWhere, ticketId: id }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  const clock = await prisma.serviceResolutionClock.findFirst({ where: { ticketId: id, clientId: ticket.clientId } });
  return { ticket: view(ticket, new Date(), clock), events: events.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() })) };
}
async function updateTicket(input: unknown, communication: boolean) {
  const data = communication ? parseCommunication(input) : parseTicketUpdate(input);
  const scope = await getWorkflowContext();
  return prisma.$transaction(async (tx) => {
    const row = await tx.serviceTicket.findFirst({ where: { ...scope.clientWhere, id: data.id } });
    if (!row) throw missing();
    if (row.revision !== data.revision) throw conflict();
    const now = new Date();
    const before = responseSla(row, now);
    const savedClock = await tx.serviceResolutionClock.findFirst({ where: { ticketId: row.id, clientId: row.clientId } });
    let clock: ResolutionRecord | null = savedClock;
    if ("status" in data && data.status === row.status && [data.priority, data.engineerKey, data.kind, data.problemId, data.supportLine].every(value => value === undefined)) {
      return { ticket: view(row, now, clock) };
    }
    const beforeResolution = resolutionSla(clock, now);
    const change: Prisma.ServiceTicketUpdateManyMutationInput = { revision: { increment: 1 } };
    const after = { ...row };
    const history: { type: string; text: string }[] = [];
    if ("type" in data) {
      history.push({ type: data.type, text: data.text });
      if (isHumanCustomerCommunication(data.type) && !row.firstResponseAt) {
        let minutes: number | null = null;
        try { minutes = row.triagedAt ? businessMinutesBetween(row.triagedAt, now) : 0; }
        catch (error) { if (!(error instanceof CalendarCoverageError)) throw error; }
        Object.assign(after, { firstResponseAt: now, responseMinutes: minutes, status: "CUSTOMER_CONTACTED" });
        Object.assign(change, { firstResponseAt: now, responseMinutes: minutes, status: "CUSTOMER_CONTACTED" });
      }
    } else {
      if (data.priority !== undefined) {
        const first = !row.triagedAt;
        const fields = {
          priority: data.priority, triagedAt: row.triagedAt ?? now,
          slaTargetMinutes: row.firstResponseAt && !first ? row.slaTargetMinutes : RESPONSE_TARGETS[data.priority],
          ...(first && !row.firstResponseAt ? { status: "TRIAGED" } : {}),
          ...(first && row.firstResponseAt ? { responseMinutes: 0 } : {}),
        };
        Object.assign(after, fields); Object.assign(change, fields);
        history.push({ type: first ? "TRIAGE" : "PRIORITY", text: `${row.priority ?? "Untriaged"} -> ${data.priority}; original triage start retained. Response target ${fields.slaTargetMinutes} business minutes${row.firstResponseAt ? " (stopped SLA unchanged)" : ""}.` });
        if (first) clock = { triagedAt: fields.triagedAt, targetMinutes: RESOLUTION_TARGETS[data.priority], pauses: "[]", breachedAt: null };
        else if (clock && readResolutionPauses(clock.pauses, clock.triagedAt).at(-1)?.reopenedAt !== null) {
          clock = { ...clock, targetMinutes: RESOLUTION_TARGETS[data.priority] };
        }
      }
      if (data.engineerKey !== undefined) {
        const engineer = assignedEngineer(data.engineerKey, scope.people);
        Object.assign(change, engineer);
        history.push({ type: "ASSIGNMENT", text: `${row.engineerLabel ?? "Unassigned"} -> ${engineer.engineerLabel ?? "Unassigned"}` });
      }
      if (data.kind !== undefined) { change.kind = data.kind; history.push({ type: "CLASSIFICATION", text: `${row.kind} -> ${data.kind}` }); }
      if (data.supportLine !== undefined || data.kind !== undefined) {
        const nextKind = data.kind ?? row.kind;
        if (nextKind === "CHANGE" && data.supportLine) throw new WorkflowError("Route to Change or a support line, not both.");
        const nextLine = nextKind === "CHANGE" ? null : data.supportLine === undefined ? row.supportLine : data.supportLine;
        change.supportLine = nextLine;
        history.push({ type: "ROUTING", text: `${ticketRoute(row)} -> ${ticketRoute({ kind: nextKind, supportLine: nextLine })}; priority, engineer and original SLA retained.` });
      }
      if (data.status !== undefined) {
        if (!row.firstResponseAt || !after.triagedAt) throw new WorkflowError("Triage and record a real human customer communication before progressing or closing. Status changes never stop the response SLA.");
        if (data.status === "CLOSED" && row.status !== "CLOSED") {
          if (!data.resolutionSummary.trim()) throw new WorkflowError("Record an explicit resolution summary before closing.");
          if (clock) clock = closeResolution(clock, now);
          history.push({ type: "RESOLUTION_SUMMARY", text: data.resolutionSummary.trim() });
          history.push({ type: "CLOSURE_MESSAGE_PREPARED", text: `DRAFT ONLY - mailbox not connected; no email sent.\nThanks, we have closed ticket ${row.id}.\nResolution: ${data.resolutionSummary.trim()}\nIf the issue persists, please contact support and quote this ticket reference.` });
        } else if (row.status === "CLOSED" && data.status !== "CLOSED") {
          if (!data.reopenReason.trim()) throw new WorkflowError("Record a reason before reopening this ticket.");
          if (clock && after.priority && after.priority in RESOLUTION_TARGETS) clock = reopenResolution(clock, now, RESOLUTION_TARGETS[after.priority as keyof typeof RESOLUTION_TARGETS]);
          history.push({ type: "REOPEN_REASON", text: `${data.reopenReason.trim()}\nOriginal response stays frozen. Prior internal resolution time/breach retained; closed time excluded where recorded.` });
        }
        change.status = data.status;
        history.push({ type: "STATUS", text: `${row.status} -> ${data.status}` });
      }
      if (data.problemId !== undefined) {
        if (data.problemId && !await tx.serviceProblem.findFirst({ where: { id: data.problemId, clientId: row.clientId, AND: scope.clientWhere } })) throw new WorkflowError("Select a Problem from the same Client.");
        change.problemId = data.problemId;
        history.push({ type: "PROBLEM_LINK", text: `${row.problemId ?? "No Problem"} -> ${data.problemId ?? "No Problem"}; individual ticket/history retained.` });
      }
    }
    const afterSla = responseSla(after, now);
    const breachedAt = row.breachedAt ?? (before.breachedAt ? new Date(before.breachedAt) : afterSla.breachedAt ? new Date(afterSla.breachedAt) : null);
    if (breachedAt) change.breachedAt = breachedAt;
    if (clock) {
      const next = resolutionSla(clock, now);
      clock = { ...clock, breachedAt: clock.breachedAt ?? (beforeResolution.breachedAt ? new Date(beforeResolution.breachedAt) : next.breachedAt ? new Date(next.breachedAt) : null) };
    }
    const updated = await tx.serviceTicket.updateMany({ where: { ...scope.clientWhere, id: row.id, revision: data.revision }, data: change });
    if (updated.count !== 1) throw conflict();
    if (clock) {
      const fields = { triagedAt: clock.triagedAt, targetMinutes: clock.targetMinutes, pauses: clock.pauses, breachedAt: clock.breachedAt };
      if (savedClock) await tx.serviceResolutionClock.update({ where: { ticketId: row.id }, data: fields });
      else await tx.serviceResolutionClock.create({ data: { ...fields, ticketId: row.id, clientId: row.clientId } });
    }
    await tx.serviceTicketEvent.createMany({ data: history.map((event) => ({ ...event, ticketId: row.id, clientId: row.clientId, actor: scope.attribution, createdAt: now })) });
    return { ticket: view(await tx.serviceTicket.findFirstOrThrow({ where: { ...scope.clientWhere, id: row.id } }), now, clock) };
  });
}
export async function serviceDeskAction(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new WorkflowError("A request object is required.");
  const action = (input as Record<string, unknown>).action;
  if (action === "update") return updateTicket(input, false);
  if (action === "communicate") return updateTicket(input, true);
  const scope = await getWorkflowContext();
  if (action === "create") {
    const data = parseTicketCreate(input);
    return prisma.$transaction(async (tx) => {
      const clientLabel = await scopedClient(tx, data.clientId, scope.clientIds);
      const ticket = await tx.serviceTicket.create({ data: { ...data, clientLabel } });
      await tx.serviceTicketEvent.create({ data: { clientId: data.clientId, ticketId: ticket.id, type: "CREATED", text: "Manual ticket created. Email intake is not connected.", actor: scope.attribution } });
      return { ticket: view(ticket) };
    });
  }
  if (action === "problem") {
    const data = parseProblem(input);
    return prisma.$transaction(async (tx) => {
      const clientLabel = await scopedClient(tx, data.clientId, scope.clientIds);
      const tickets = await tx.serviceTicket.findMany({ where: { id: { in: data.ticketIds }, clientId: data.clientId, AND: scope.clientWhere } });
      if (tickets.length !== data.ticketIds.length) throw new WorkflowError("All selected tickets must belong to the same available Client.");
      const problem = await tx.serviceProblem.create({ data: { clientId: data.clientId, clientLabel, title: data.title, description: data.description, createdBy: scope.attribution } });
      for (const ticket of tickets) {
        const updated = await tx.serviceTicket.updateMany({ where: { id: ticket.id, clientId: data.clientId, revision: ticket.revision }, data: { problemId: problem.id, revision: { increment: 1 } } });
        if (updated.count !== 1) throw conflict();
        await tx.serviceTicketEvent.create({ data: { ticketId: ticket.id, clientId: data.clientId, type: "PROBLEM_LINK", actor: scope.attribution, text: `${ticket.problemId ?? "No Problem"} -> ${problem.id}; ticket, Client and first-response history retained.` } });
      }
      return { problemId: problem.id };
    });
  }
  workflowObject(input, ["action"]);
  throw new WorkflowError("Unsupported Service Desk action.");
}
