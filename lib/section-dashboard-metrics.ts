import { ticketRoute, type TicketView } from "@/lib/service-desk";
type ResponseWorkTicket = Pick<TicketView, "status" | "engineerKey" | "firstResponseAt"> & { sla: Pick<TicketView["sla"], "state" | "dueAt"> };
export function deskResponseWork<T extends ResponseWorkTicket>(tickets: T[]) {
  const open = tickets.filter(ticket => ticket.status !== "CLOSED");
  const awaiting = open.filter(ticket => !ticket.firstResponseAt);
  const assigned = awaiting.filter(ticket => ticket.engineerKey).sort((a, b) =>
    Number(b.sla.state === "BREACHED") - Number(a.sla.state === "BREACHED") ||
    ((a.sla.dueAt ?? "") === (b.sla.dueAt ?? "") ? 0 : (a.sla.dueAt ? Date.parse(a.sla.dueAt) : Infinity) - (b.sla.dueAt ? Date.parse(b.sla.dueAt) : Infinity)));
  return { assigned, responded: open.filter(ticket => ticket.firstResponseAt), unassigned: awaiting.filter(ticket => !ticket.engineerKey) };
}
type DashboardTicket = Pick<TicketView,"status"|"kind"|"supportLine"|"engineerKey"|"engineerLabel"> & {sla:Pick<TicketView["sla"],"state"|"breachedAt">};
export function deskDashboardMetrics<T extends DashboardTicket>(tickets: T[]) {
  const open = tickets.filter((t) => t.status !== "CLOSED");
  const workload = new Map<string, { key: string; label: string; open: number; overdue: number }>();
  for (const t of open) { const key = t.engineerKey ?? "unassigned"; const row = workload.get(key) ?? { key, label: t.engineerLabel ?? "Unassigned", open: 0, overdue: 0 }; row.open++; if (t.sla.state === "BREACHED") row.overdue++; workload.set(key,row); }
  return { open, routes: Object.fromEntries(["NEW","FIRST","SECOND","THIRD","CHANGE"].map((route) => [route,open.filter((t) => ticketRoute(t) === route).length])),
    missed: tickets.filter((t) => t.sla.breachedAt).length, currentOverdue: open.filter((t) => t.sla.state === "BREACHED").length,
    calendarRequired: open.filter((t) => t.sla.state === "CALENDAR_REQUIRED").length, unassigned: open.filter((t) => !t.engineerKey).length, workload: [...workload.values()].sort((a,b) => b.open-a.open) };
}
export function projectDashboardMetrics(projects: { status: string; startDate: Date | null; endDate: Date | null; tasks: { status: string; assignee: string | null; plannedHours: number | null }[] }[]) {
  const tasks = projects.flatMap((p) => p.tasks);
  return { tasks: tasks.length, done: tasks.filter((t) => t.status === "DONE").length, inProgress: tasks.filter((t) => t.status === "IN_PROGRESS").length,
    unassigned: tasks.filter((t) => t.status !== "DONE" && !t.assignee).length, knownHours: tasks.reduce((s,t) => s+(t.plannedHours ?? 0),0),
    unknownHours: tasks.filter((t) => t.plannedHours === null).length, active: projects.filter((p) => p.status === "ACTIVE").length,
    planned: projects.filter((p) => p.status === "PLANNED").length, onHold: projects.filter((p) => p.status === "ON_HOLD").length,
    complete: projects.filter((p) => p.status === "COMPLETE").length, dated: projects.filter((p) => p.startDate || p.endDate).length };
}
