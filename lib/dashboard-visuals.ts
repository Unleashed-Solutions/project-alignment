import { commercialTotals } from "@/lib/commercial";
import { SERVICES, PIPELINE_STAGE } from "@/lib/platform-constants";
import { managedProvision, type ServiceState } from "@/lib/client-service-state";
import type { PipelineRow } from "@/lib/pipeline";
import type { TicketView } from "@/lib/service-desk";
import { ticketRoute, ticketRouteLabel } from "@/lib/service-desk";
import { actualTotals, comparableActualBaseline, type ActualFacts } from "@/lib/renewals-profitability";
import { WorkflowError } from "@/lib/workflow-input";

export type VisualRow = { label: string; value: number | null; comparison?: number | null };
export type DashboardVisual = { title: string; note: string; rows: VisualRow[]; kind?: "bar" | "donut"; unit?: "count" | "hours" | "gbp"; valueLabel?: string; comparisonLabel?: string };
export function visualCounts(values: string[]): VisualRow[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].map(([label, value]) => ({ label, value }));
}
export function topVisualRows(rows: VisualRow[], limit = 8): VisualRow[] {
  const sorted = [...rows].sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  if (sorted.length <= limit) return sorted;
  const rest = sorted.slice(limit - 1);
  const known = rest.filter(row => row.value !== null), unknown = rest.length - known.length;
  return [...sorted.slice(0, limit - 1), { label: `Other ${rest.length} groups${unknown ? ` (${unknown} unknown)` : ""}`, value: known.length ? known.reduce((sum, row) => sum + row.value!, 0) : null }];
}
export function pipelineVisuals(rows: Pick<PipelineRow, "stage" | "commercialAmounts">[]): DashboardVisual[] {
  const definitions: { value: string; label: string }[] = [...PIPELINE_STAGE.list, ...visualCounts(rows.filter(row => !PIPELINE_STAGE.values.some(value => value === row.stage)).map(row => row.stage)).map(row => ({ value: row.label, label: `Other stage: ${row.label}` }))];
  const stages = definitions.map(stage => ({ label: stage.label, value: rows.filter(row => row.stage === stage.value).length }));
  const money = definitions.map(stage => {
    const members = rows.filter(row => row.stage === stage.value);
    const known = members.flatMap(row => {
      const value = row.commercialAmounts ? commercialTotals(row.commercialAmounts).contract.sellPence : null;
      return value === null ? [] : [value];
    });
    const total = known.reduce((sum, value) => sum + BigInt(value), BigInt(0));
    if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new WorkflowError("Recorded stage SELL total is too large to chart safely.");
    return { label: `${stage.label} (${known.length}/${members.length} known)`, value: members.length === 0 ? 0 : known.length ? Number(total) / 100 : null };
  });
  return [{ title: "Opportunity stages", note: "Client-linked counts in the current Client/stage filter, not a trend. Parent-only projects remain in Portfolio / Project management.", rows: stages },
    { title: "Known whole-contract SELL by stage", note: "GBP: monthly SELL x explicit months + upfront once. Legacy/unset term or amounts excluded; known/total count shown.", rows: money, unit: "gbp" }];
}
export function managedProvisionVisual(accounts: { services: ServiceState[] }[]): DashboardVisual {
  const values = accounts.flatMap(account => {
    const byKey = new Map(account.services.map(service => [service.serviceKey, service]));
    return SERVICES.filter(service => service.category === "MANAGED_IT").map(service => {
      const provided = managedProvision(byKey.get(service.key));
      return provided === true ? "Unleashed: Yes" : provided === false ? "Unleashed: No" : "Provider not recorded";
    });
  });
  return { title: "Managed-service provision", note: "One slot per Client/service. Explicit Yes/No only; installed/vendor evidence does not establish provider.", kind: "donut", rows: visualCounts(values) };
}
type ClockTicket = Pick<TicketView, "status" | "priority" | "kind" | "supportLine" | "sla" | "resolution">;
export function deskVisuals(tickets: ClockTicket[]): DashboardVisual[] {
  const open = tickets.filter(ticket => ticket.status !== "CLOSED");
  function outcome(state: string | undefined, breachedAt: string | null | undefined, resolution: boolean) {
    if (breachedAt || state === "BREACHED") return "Missed / retained breach";
    if (state === (resolution ? "CLOSED" : "RESPONDED")) return "Completed within target";
    if (state === "UNTRIAGED" || state === "NOT_STARTED") return "Not started";
    if (state === "RUNNING" || state === "PAUSED") return "Ongoing";
    return "Unknown / calendar needed";
  }
  const response = tickets.map(ticket => outcome(ticket.sla.state, ticket.sla.breachedAt, false));
  const resolution = tickets.map(ticket => outcome(ticket.resolution?.state, ticket.resolution?.breachedAt, true));
  const labels = ["Completed within target", "Missed / retained breach", "Ongoing", "Not started", "Unknown / calendar needed"];
  return [{ title: "Open ticket priority", note: "Current open tickets; untriaged priority remains a separate category.", kind: "donut", rows: visualCounts(open.map(ticket => ticket.priority ?? "Untriaged")) },
    { title: "Open tickets by support queue", note: "1st, 2nd and 3rd line are ticket routing, not engineer assignment. New/unrouted and Change are separate; closed excluded.", rows: ["NEW", "FIRST", "SECOND", "THIRD", "CHANGE"].map(route => ({ label: ticketRouteLabel(route), value: open.filter(ticket => ticketRoute(ticket) === route).length })) },
    { title: "Response vs INTERNAL resolution", note: "All scoped tickets. Response is the configured customer SLA; resolution is internal, not a client promise. Retained breaches stay missed.", valueLabel: "Response", comparisonLabel: "Internal resolution",
      rows: labels.map(label => ({ label, value: response.filter(value => value === label).length, comparison: resolution.filter(value => value === label).length })) }];
}
type VisualProject = { status: string; tasks: { status: string; assignee: string | null; plannedHours: number | null }[] };
export function projectVisuals(projects: VisualProject[]): DashboardVisual[] {
  const tasks = projects.flatMap(project => project.tasks), open = tasks.filter(task => task.status !== "DONE");
  const workload = new Map<string, { hours: number; known: number; total: number }>();
  for (const task of open) {
    const label = task.assignee?.trim() || "Unassigned";
    const row = workload.get(label) ?? { hours: 0, known: 0, total: 0 };
    row.total++; if (task.plannedHours !== null) { row.hours += task.plannedHours; row.known++; }
    workload.set(label, row);
  }
  return [{ title: "Delivery status", note: "Current project status, not sales pipeline stage.", kind: "donut", rows: visualCounts(projects.map(project => project.status.replaceAll("_", " "))) },
    { title: "Task status", note: "Current tasks of the displayed projects; no inferred progress history.", rows: visualCounts(tasks.map(task => task.status.replaceAll("_", " "))) },
    { title: "Open-task planned workload", note: "Known estimates only, not actual timesheets. Labels show known/total estimates; unknown hours are not zero.", unit: "hours",
      rows: topVisualRows([...workload].map(([label, row]) => ({ label: `${label} (${row.known}/${row.total})`, value: row.known ? row.hours : null }))) }];
}
export function actualVisuals(facts: ActualFacts, quoteSnapshot: string | null): DashboardVisual[] {
  const actual = actualTotals(facts), quoted = comparableActualBaseline(facts, quoteSnapshot);
  return [{ title: `${facts.basis.replaceAll("_", " ")} / ${facts.periodKey}: actual and quote`, note: `Latest revision only, as of ${facts.asOfDate}. Same upfront/monthly basis; cumulative delivery-to-date has no comparable contract baseline.`,
    unit: "gbp", valueLabel: "Actual", comparisonLabel: "Retained quote", rows: [
      { label: "Revenue / SELL", value: actual.sellPence === null ? null : actual.sellPence / 100, comparison: quoted?.sellPence == null ? null : quoted.sellPence / 100 },
      { label: "Incurred / quoted COST", value: actual.costPence === null ? null : actual.costPence / 100, comparison: quoted?.costPence == null ? null : quoted.costPence / 100 },
      { label: "GP (may be a loss)", value: actual.gpPence === null ? null : actual.gpPence / 100, comparison: quoted?.gpPence == null ? null : quoted.gpPence / 100 },
    ] }];
}
