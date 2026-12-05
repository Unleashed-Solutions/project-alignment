import assert from "node:assert/strict";
import test from "node:test";
import { navigationScore, workspaceNavigation } from "../lib/workspace-navigation";
import { filterReportCatalogue, REPORT_CATALOGUE, REPORT_SECTIONS } from "../lib/report-catalogue";
test("account links require a Client and retain exact Client context; global destinations remain usable", () => {
  const without = workspaceNavigation(null, null, false).find((s) => s.title === "Account management")!;
  assert.equal(without.items.find((i) => i.label === "Client inventory")!.href, null);
  assert.equal(without.items.find((i) => i.label === "Contacts")!.href, null);
  assert.equal(without.items.find((i) => i.label === "All Parents / Clients")!.href, "/clients");
  const account = workspaceNavigation("demo client", null, false)[0];
  assert.equal(account.items.find((i) => i.label === "Open Client tickets")!.href, "/service-desk?client=demo%20client&open=1");
  assert.equal(account.items.find((i) => i.label === "Client pipeline / values")!.href, "/clients/demo%20client/pipeline");
});
test("support queues retain explicit Client context and query-specific active matching", () => {
  const desk = workspaceNavigation("other-client", "demo-client", false).find((s) => s.title === "Service Desk")!;
  const first = desk.items.find((i) => i.label === "1st line")!;
  const params = new URL(first.href!, "http://localhost").searchParams;
  assert.equal(params.get("client"), "demo-client");
  assert.ok(navigationScore(first, "/service-desk", params, "") >= 0);
  assert.equal(navigationScore(desk.items.find((i) => i.label === "All tickets")!, "/service-desk", params, ""), -1);
  assert.equal(navigationScore(desk.items.find((i) => i.label === "2nd line")!, "/service-desk", params, ""), -1);
  assert.ok(navigationScore(first, "/service-desk", new URLSearchParams(params.toString() + "&missed=1"), "") === -1);
  assert.match(desk.items.find((i) => i.label === "Missed SLA")!.href!, /missed=1&client=demo-client/);
  assert.ok(navigationScore(desk.items.find((i) => i.label === "Missed SLA")!, "/service-desk", new URLSearchParams(params.toString() + "&missed=1"), "") >= 0);
});
test("all reports restores the unchanged catalogue; section filters cover actual reports and empty sections stay empty", () => {
  const before = JSON.stringify(REPORT_CATALOGUE);
  assert.deepEqual(filterReportCatalogue(REPORT_CATALOGUE, "ALL"), REPORT_CATALOGUE);
  assert.deepEqual(filterReportCatalogue(REPORT_CATALOGUE, "ACCOUNT").map((r) => r.key), ["core", "edge"]);
  assert.deepEqual(filterReportCatalogue(REPORT_CATALOGUE, "PROJECT_MANAGEMENT").map((r) => r.key), ["strategic"]);
  assert.equal(filterReportCatalogue(REPORT_CATALOGUE, "SERVICE_DESK").length, 0);
  assert.equal(filterReportCatalogue(REPORT_CATALOGUE, "MARKETING").length, 0);
  const covered = new Set(REPORT_SECTIONS.flatMap((s) => filterReportCatalogue(REPORT_CATALOGUE, s.key).map((r) => r.key)));
  assert.equal(covered.size, REPORT_CATALOGUE.length);
  assert.equal(JSON.stringify(REPORT_CATALOGUE), before);
});
