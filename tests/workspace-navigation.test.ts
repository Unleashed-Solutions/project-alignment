import assert from "node:assert/strict";
import test from "node:test";
import { navigationClientId, navigationScore, SECTION_DASHBOARDS, sectionDashboardHref, workspaceNavigation } from "../lib/workspace-navigation";
import { filterReportCatalogue, REPORT_CATALOGUE, REPORT_SECTIONS } from "../lib/report-catalogue";
test("account links require a Client and retain exact Client context; global destinations remain usable", () => {
  const without = workspaceNavigation(null, null, false).find((s) => s.title === "Account management")!;
  assert.equal(without.items.find((i) => i.label === "Client inventory")!.href, null);
  assert.equal(without.items.find((i) => i.label === "Contacts")!.href, "/account-management?pick=contacts&client=all");
  assert.equal(without.items.find((i) => i.label === "All Parents / Clients")!.href, "/clients");
  const account = workspaceNavigation("demo client", null, false)[0];
  assert.equal(account.items.find((i) => i.label === "Contacts")!.href, "/clients/demo%20client/contacts");
  assert.equal(account.items.find((i) => i.label === "Details / address / contacts")!.href, "/clients/demo%20client/details");
  assert.equal(account.items.some(i=>["Open Client tickets","Open opportunities","Client pipeline / values"].includes(i.label)),false);
  assert.equal(sectionDashboardHref("Account management","demo client"),"/account-management?client=demo%20client");
});
test("all nine heading hubs retain explicit scope; All never falls back to a stale Client",()=>{
  assert.equal(SECTION_DASHBOARDS.length,9);
  assert.equal(new Set(SECTION_DASHBOARDS.map(s=>s.href)).size,9);
  for(const s of SECTION_DASHBOARDS)assert.equal(new URL(sectionDashboardHref(s.title,null)!,"http://localhost").searchParams.get("client"),"all");
  assert.equal(navigationClientId("/account-management",new URLSearchParams("client=all"),"stale"),null);
  assert.equal(navigationClientId("/pipeline",new URLSearchParams("client=current"),"stale"),"current");
  assert.equal(navigationClientId("/clients/demo/contacts",new URLSearchParams(),"stale"),"demo");
  const mapping=workspaceNavigation("demo",null,false).find(s=>s.title==="Sales mapping")!;
  assert.equal(mapping.items.filter(i=>i.label==="CTO Foundations").length,1);
  assert.equal(mapping.items.some(i=>["CTO Questionnaire","Cyber Essentials Readiness","Brilliant Basics","Backup and DR"].includes(i.label)),false);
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
