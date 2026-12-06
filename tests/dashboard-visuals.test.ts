import assert from "node:assert/strict";
import test from "node:test";
import { actualVisuals, deskVisuals, managedProvisionVisual, pipelineVisuals, projectVisuals, topVisualRows } from "../lib/dashboard-visuals";
import { SERVICES } from "../lib/platform-constants";
import type { ServiceState } from "../lib/client-service-state";
import type { CommercialAmounts, QuoteContent } from "../lib/commercial";
import type { ActualFacts } from "../lib/renewals-profitability";

test("stage visuals retain filtered totals and explicit zero versus unknown whole-contract SELL", () => {
  const amounts: CommercialAmounts = { termMonths: 6, monthlySellPence: 101, upfrontSellPence: 11, monthlyCostPence: null, upfrontCostPence: null };
  const charts = pipelineVisuals([{ stage: "FORECAST", commercialAmounts: amounts }, { stage: "FORECAST", commercialAmounts: { ...amounts, termMonths: null } },
    { stage: "WON", commercialAmounts: { ...amounts, monthlySellPence: 0, upfrontSellPence: 0 } }, { stage: "LEGACY_STAGE", commercialAmounts: null }]);
  assert.equal(charts[0].rows.reduce((sum, row) => sum + row.value!, 0), 4);
  assert.equal(charts[1].rows.find(row => row.label.includes("Forecast"))?.value, 6.17);
  assert.equal(charts[1].rows.find(row => row.label.includes("won"))?.value, 0);
  assert.equal(charts[1].rows.find(row => row.label.includes("LEGACY_STAGE"))?.value, null);
  assert.equal(charts[1].rows.find(row => row.label.includes("Quoting"))?.value, 0);
  assert.throws(() => pipelineVisuals(Array.from({ length: 2 }, () => ({ stage: "FORECAST", commercialAmounts: { ...amounts, termMonths: 1, monthlySellPence: Number.MAX_SAFE_INTEGER, upfrontSellPence: 0 } }))));
});
test("provider distribution includes every Client/service slot without inferring provision from installed status", () => {
  const service = (serviceKey: string, providedByUnleashed: boolean | null): ServiceState => ({ serviceKey, providedByUnleashed, status: "PRESENT", presenceOverride: null, vendor: "DEMO vendor", product: null, renewalDate: null, notes: null, manualStatus: null, provenance: "DEMO" });
  const chart = managedProvisionVisual([{ services: [service("rmm", true), service("edr", false), service("email-security", null)] }, { services: [] }]);
  assert.equal(chart.rows.find(row => row.label === "Unleashed: Yes")?.value, 1);
  assert.equal(chart.rows.find(row => row.label === "Unleashed: No")?.value, 1);
  assert.equal(chart.rows.find(row => row.label === "Provider not recorded")?.value, SERVICES.filter(row => row.category === "MANAGED_IT").length * 2 - 2);
});
test("desk charts keep closed/history response and internal resolution independent with complete denominators", () => {
  const clock = (state: string, breachedAt: string | null = null) => ({ state, breachedAt, targetMinutes: null, dueAt: null, elapsedMinutes: null, remainingMinutes: null, error: null });
  const charts = deskVisuals([
    { status: "IN_PROGRESS", priority: "P2", kind: "INCIDENT", supportLine: "FIRST", sla: clock("RESPONDED"), resolution: clock("RUNNING") },
    { status: "NEW", priority: null, kind: "INCIDENT", supportLine: null, sla: clock("UNTRIAGED"), resolution: clock("NOT_RECORDED") },
    { status: "CLOSED", priority: "P1", kind: "INCIDENT", supportLine: "THIRD", sla: clock("RESPONDED", "2026-12-04T12:00:00Z"), resolution: clock("CLOSED", "2026-12-04T15:00:00Z") },
  ]);
  assert.equal(charts[0].rows.reduce((sum, row) => sum + row.value!, 0), 2);
  assert.equal(charts[1].rows.reduce((sum, row) => sum + row.value!, 0), 2);
  assert.deepEqual(charts[1].rows.map(row=>row.label),["New / unrouted","1st line","2nd line","3rd line","Change"]);
  const change = deskVisuals([{status:"TRIAGED",priority:"P1",kind:"CHANGE",supportLine:"FIRST",sla:clock("PAUSED")}])[1];
  assert.equal(change.rows.find(row=>row.label==="Change")?.value,1);
  assert.equal(change.rows.find(row=>row.label==="1st line")?.value,0);
  const outcomes = charts[2].rows;
  assert.equal(outcomes.reduce((sum, row) => sum + row.value!, 0), 3);
  assert.equal(outcomes.reduce((sum, row) => sum + row.comparison!, 0), 3);
  assert.deepEqual(outcomes.find(row => row.label === "Completed within target"), { label: "Completed within target", value: 1, comparison: 0 });
  assert.equal(outcomes.find(row => row.label === "Unknown / calendar needed")?.comparison, 1);
});
test("workload uses open planned estimates only and grouping preserves known hours and unknowns", () => {
  const charts = projectVisuals([{ status: "ACTIVE", tasks: [{ status: "TODO", assignee: "DEMO A", plannedHours: 3 }, { status: "TODO", assignee: "DEMO A", plannedHours: null },
    { status: "DONE", assignee: "DEMO A", plannedHours: 99 }, { status: "TODO", assignee: null, plannedHours: 0 }] }]);
  assert.deepEqual(charts[2].rows, [{ label: "DEMO A (1/2)", value: 3 }, { label: "Unassigned (1/1)", value: 0 }]);
  const grouped = topVisualRows([{ label: "A", value: 10 }, { label: "B", value: 4 }, { label: "C", value: null }], 2);
  assert.equal(grouped.reduce((sum, row) => sum + (row.value ?? 0), 0), 14);
  assert.match(grouped[1].label, /1 unknown/);
});
test("actual versus retained quote preserves losses and does not invent a cumulative comparison", () => {
  const facts: ActualFacts = { version: 1, basis: "MONTHLY", periodKey: "2026-12", asOfDate: "2026-12-05", labourCostPence: 8000, supplierCostPence: 5000, otherCostPence: 0, revenuePence: 10000, source: "DEMO manual actuals" };
  const quote: QuoteContent = { version: 1, termMonths: 6, taxNote: "", lines: [{ offering: "MANAGED_SERVICE", description: "DEMO", billing: "MONTHLY", quantityMilli: 1000, unitCostPence: 8000, unitSellPence: 10000 }] };
  assert.deepEqual(actualVisuals(facts, JSON.stringify(quote))[0].rows[2], { label: "GP (may be a loss)", value: -30, comparison: 20 });
  assert.ok(actualVisuals({ ...facts, basis: "DELIVERY_TO_DATE", periodKey: "DELIVERY_TO_DATE" }, JSON.stringify(quote))[0].rows.every(row => row.comparison === null));
  assert.equal(actualVisuals({ ...facts, supplierCostPence: null }, JSON.stringify(quote))[0].rows[1].value, null);
});
