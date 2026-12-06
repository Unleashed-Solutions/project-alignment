import { businessMinutesBetween, CalendarCoverageError, isServiceWorkingTime, responseDueAt } from "@/lib/service-calendar";
import { WorkflowError, workflowChoice, workflowId, workflowObject, workflowRevision, workflowText } from "@/lib/workflow-input";
import type { ClockSnapshot } from "@/lib/service-resolution";

export const RESPONSE_TARGETS = { P1: 15, P2: 60, P3: 240, P4: 1440 } as const;
export const PRIORITIES = ["P1", "P2", "P3", "P4"] as const;
export const TICKET_KINDS = ["INCIDENT", "CHANGE"] as const;
export const SUPPORT_LINES = ["FIRST", "SECOND", "THIRD"] as const;
export const SUPPORT_LINE_LABELS = { FIRST: "1st line", SECOND: "2nd line", THIRD: "3rd line" } as const;
export function ticketRoute(ticket: { kind: string; supportLine: string | null }) { return ticket.kind === "CHANGE" ? "CHANGE" : ticket.supportLine ?? "NEW"; }
export function ticketRouteLabel(route: string) { return route === "NEW" ? "New / unrouted" : route === "CHANGE" ? "Change" : route === "FIRST" ? "1st line" : route === "SECOND" ? "2nd line" : route === "THIRD" ? "3rd line" : route; }
export function filterServiceTickets(tickets: TicketView[], query: URLSearchParams) {
  const get = (key: string) => query.get(key) ?? "";
  return tickets.filter((t) => (!get("client") || get("client") === "all" || t.clientId === get("client")) && (!get("priority") || t.priority === get("priority")) &&
    (!get("status") || t.status === get("status")) && (!get("kind") || t.kind === get("kind")) &&
    (!get("route") || ticketRoute(t) === get("route")) && (!get("line") || (t.kind !== "CHANGE" && (t.supportLine ?? "UNASSIGNED") === get("line"))) &&
    (!get("missed") || !!t.sla.breachedAt) && (!get("resolutionMissed") || !!t.resolution?.breachedAt) && (!get("open") || t.status !== "CLOSED") &&     (!get("unassigned") || !t.engineerKey) && (!get("assigned") || !!t.engineerKey) &&
        (!get("awaitingResponse") || !t.firstResponseAt) && (!get("responded") || !!t.firstResponseAt));
}
export function serviceTicketPage<T extends { id: string; createdAt: string }>(tickets: T[], sort: "newest" | "oldest" = "newest", requestedPage = 1) {
  const ordered = [...tickets].sort((a,b)=>(Date.parse(a.createdAt)-Date.parse(b.createdAt))*(sort==="oldest"?1:-1)||a.id.localeCompare(b.id));
  const pages=Math.max(1,Math.ceil(ordered.length/25));
  const page=Math.min(pages,Math.max(1,Number.isSafeInteger(requestedPage)?requestedPage:1));
  return {items:ordered.slice((page-1)*25,page*25),page,pages,total:ordered.length};
}
export const TICKET_STATUSES = ["UNTRIAGED", "TRIAGED", "CUSTOMER_CONTACTED", "IN_PROGRESS", "WAITING_CLIENT_INFO", "CLOSED"] as const;
export type SlaRecord = {
  triagedAt: Date | null; slaTargetMinutes: number | null; firstResponseAt: Date | null;
  responseMinutes: number | null; breachedAt: Date | null;
};
export function responseSla(ticket: SlaRecord, now: Date) {
  const base = { targetMinutes: ticket.slaTargetMinutes, dueAt: null as string | null, elapsedMinutes: null as number | null, remainingMinutes: null as number | null, breachedAt: ticket.breachedAt?.toISOString() ?? null, error: null as string | null };
  if (!ticket.triagedAt) return { ...base, state: "UNTRIAGED" };
  if (!ticket.slaTargetMinutes) throw new Error("Triaged ticket is missing its response target.");
  try {
    const elapsed = ticket.firstResponseAt ? ticket.responseMinutes ?? businessMinutesBetween(ticket.triagedAt, ticket.firstResponseAt) : businessMinutesBetween(ticket.triagedAt, now);
    if (elapsed === null) throw new Error("Stopped response SLA is missing its elapsed snapshot.");
    const due = responseDueAt(ticket.triagedAt, ticket.slaTargetMinutes);
    const missed = (ticket.firstResponseAt ?? now).getTime() > due.getTime();
    const breachedAt = ticket.breachedAt ?? (missed ? due : null);
    return {
      ...base, dueAt: due.toISOString(), elapsedMinutes: elapsed,
      remainingMinutes: Math.max(0, ticket.slaTargetMinutes - elapsed), breachedAt: breachedAt?.toISOString() ?? null,
      state: ticket.firstResponseAt ? "RESPONDED" : missed ? "BREACHED" : isServiceWorkingTime(now) ? "RUNNING" : "PAUSED",
    };
  } catch (error) {
    if (!(error instanceof CalendarCoverageError)) throw error;
    return { ...base, state: "CALENDAR_REQUIRED", error: error.message };
  }
}
export function isHumanCustomerCommunication(type: string) { return type === "CUSTOMER_COMMUNICATION"; }
export function parseTicketCreate(input: unknown) {
  const b = workflowObject(input, ["action", "clientId", "subject", "description", "contactName", "contactEmail", "kind"]);
  const email = workflowText(b.contactEmail, "Contact email", 254).trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new WorkflowError("Enter a valid contact email or leave it blank. No email is sent.");
  return {
    clientId: workflowId(b.clientId, true)!, subject: workflowText(b.subject, "Subject", 200, true).trim(),
    description: workflowText(b.description, "Description", 10000, true), contactName: workflowText(b.contactName, "Contact name", 200).trim() || null,
    contactEmail: email || null, kind: workflowChoice(b.kind ?? "INCIDENT", TICKET_KINDS),
  };
}
export function parseTicketUpdate(input: unknown) {
  const b = workflowObject(input, ["action", "id", "revision", "priority", "engineerKey", "kind", "status", "problemId", "supportLine", "resolutionSummary", "reopenReason"]);
  if (["priority", "engineerKey", "kind", "status", "problemId", "supportLine"].every((key) => b[key] === undefined)) throw new WorkflowError("Select a ticket change to save.");
  return {
    id: workflowId(b.id, true)!, revision: workflowRevision(b.revision),
    priority: b.priority === undefined ? undefined : workflowChoice(b.priority, PRIORITIES),
    engineerKey: b.engineerKey === undefined ? undefined : workflowId(b.engineerKey),
    kind: b.kind === undefined ? undefined : workflowChoice(b.kind, TICKET_KINDS),
    supportLine: b.supportLine === undefined ? undefined : b.supportLine === null ? null : workflowChoice(b.supportLine, SUPPORT_LINES),
    status: b.status === undefined ? undefined : workflowChoice(b.status, ["IN_PROGRESS", "WAITING_CLIENT_INFO", "CLOSED"] as const),
    resolutionSummary: workflowText(b.resolutionSummary, "Resolution summary", 4000),
    reopenReason: workflowText(b.reopenReason, "Reopening reason", 2000),
    problemId: b.problemId === undefined ? undefined : workflowId(b.problemId),
  };
}
export function parseCommunication(input: unknown) {
  const b = workflowObject(input, ["action", "id", "revision", "type", "text"]);
  return { id: workflowId(b.id, true)!, revision: workflowRevision(b.revision), type: workflowChoice(b.type, ["INTERNAL_NOTE", "CUSTOMER_COMMUNICATION"] as const), text: workflowText(b.text, "Communication / note", 10000, true) };
}
export function parseProblem(input: unknown) {
  const b = workflowObject(input, ["action", "clientId", "title", "description", "ticketIds"]);
  if (!Array.isArray(b.ticketIds) || b.ticketIds.length < 2 || b.ticketIds.length > 100) throw new WorkflowError("Select 2-100 tickets from the same Client.");
  const ticketIds = b.ticketIds.map((id) => workflowId(id, true)!);
  if (new Set(ticketIds).size !== ticketIds.length) throw new WorkflowError("Select distinct tickets.");
  return { clientId: workflowId(b.clientId, true)!, title: workflowText(b.title, "Problem title", 200, true).trim(), description: workflowText(b.description, "Problem description", 10000, true), ticketIds };
}
export type TicketSla = ReturnType<typeof responseSla>;
export type TicketView = {
  id: string; clientId: string; clientLabel: string; subject: string; description: string; contactName: string | null; contactEmail: string | null;
  kind: string; supportLine: string | null; status: string; priority: string | null; engineerKey: string | null; engineerLabel: string | null; problemId: string | null;
  createdAt: string; triagedAt: string | null; firstResponseAt: string | null; revision: number; sla: TicketSla; resolution?: ClockSnapshot; calculatedAt: string;
};
