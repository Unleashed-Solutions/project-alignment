import assert from "node:assert/strict";
import { test } from "node:test";
import { CYBER_QUESTIONNAIRE } from "@/lib/cyber-questionnaire";
import {
  canCreateServiceGap, deriveClientServices, matchesServiceControl, parseManagedServiceChoices,
  type FoundationsAnswer, type ServiceControl, type StoredService,
} from "@/lib/client-service-state";
import { computeCoverage } from "@/lib/accounts";

const client = { id: "demo-a", isMultiSite: false, siteIds: [] };
const control = (area: string, installed: boolean | null, extra: Partial<ServiceControl> = {}): ServiceControl =>
  ({ clientId: client.id, siteId: null, controlArea: area, installed, solutionSupplier: null, ...extra });
const stored = (serviceKey: string, extra: Partial<StoredService> = {}): StoredService => ({
  clientId: client.id, serviceKey, status: "AUDIT", presenceOverride: null, providedByUnleashed: null,
  vendor: null, product: null, renewalDate: null, notes: null, ...extra,
});
const state = (key: string, controls: ServiceControl[] = [], rows: StoredService[] = []) =>
  deriveClientServices(client, rows, controls, []).find((s) => s.serviceKey === key)!;

test("installed Yes/No map directly; missing, null and unrelated supplier/status evidence stay Unknown", () => {
  assert.equal(state("edr", [control("Anti-virus / EDR", true)]).status, "PRESENT");
  assert.equal(state("edr", [control("Endpoint Protection / EDR", false)]).status, "ABSENT");
  assert.equal(state("rmm", [control("RMM", null, { solutionSupplier: "Unleashed" })]).status, "UNKNOWN");
  assert.equal(state("core-it-support", [control("Remote Monitoring & Management", true)]).status, "UNKNOWN");
  assert.equal(state("mdr", [control("SIEM and Security Monitoring", true)]).status, "UNKNOWN");
  assert.equal(state("xdr", [control("Anti-virus / EDR", true)]).status, "UNKNOWN");
  assert.equal(matchesServiceControl("edr", "Antivirus"), false);
  assert.equal(matchesServiceControl("security-awareness-training", "Security awarness Training"), true);
  assert.equal(matchesServiceControl("cloud-backup", "Microsoft 365 Cloud Backup"), false);
  assert.equal(matchesServiceControl("local-backup", "Local Back-up"), true);
});

test("contradictory aliases are explicit; an unanswered duplicate never invents a No", () => {
  assert.equal(state("email-security", [control("Email Security", true), control("Email Security Gateway", false)]).status, "CONFLICT");
  assert.equal(state("rmm", [control("RMM", null), control("Remote Monitoring & Management", true)]).status, "PRESENT");
});

test("audit presence never populates provision or sales whitespace; only explicit Yes counts with us", () => {
  const controls = [control("RMM", true), control("Email Security", false)];
  const unset = deriveClientServices(client, [], controls, []);
  assert.equal(unset.find((s) => s.serviceKey === "rmm")?.providedByUnleashed, null);
  assert.equal(canCreateServiceGap(unset.find((s) => s.serviceKey === "email-security")!), false);
  assert.equal(computeCoverage(unset).managedByUs, 0);
  assert.equal(computeCoverage(unset).gaps.length, 0);
  const explicit = deriveClientServices(client, [
    stored("rmm", { providedByUnleashed: true }), stored("email-security", { providedByUnleashed: false }),
  ], controls, []);
  assert.equal(computeCoverage(explicit).managedByUs, 1);
  assert.equal(computeCoverage(explicit).gaps.length, 1);
});

test("legacy explicit provision and manual presence overrides survive; audit reset restores actual evidence", () => {
  assert.equal(state("rmm", [], [stored("rmm", { status: "UNLEASHED" })]).providedByUnleashed, true);
  assert.equal(state("rmm", [], [stored("rmm", { status: "THIRD_PARTY" })]).providedByUnleashed, false);
  assert.equal(state("rmm", [], [stored("rmm", { status: "NONE" })]).providedByUnleashed, null);
  assert.equal(state("rmm", [control("RMM", true)], [stored("rmm", { presenceOverride: false })]).status, "ABSENT");
  assert.equal(state("rmm", [control("RMM", true)], [stored("rmm")]).status, "PRESENT");
  assert.equal(state("rmm", [], [stored("rmm", { status: "UNLEASHED", providedByUnleashed: false })]).providedByUnleashed, false);
});

function filled(clientId = client.id, scopeId = clientId, siteId: string | null = null): FoundationsAnswer[] {
  return CYBER_QUESTIONNAIRE.map((q) => ({ clientId, scopeId, siteId, questionKey: q.key, score: 1 }));
}

test("filled Foundations is Complete with negative findings; partial, unknown and stale keys are not Complete", () => {
  const lookup = (answers: FoundationsAnswer[], rows: StoredService[] = []) =>
    deriveClientServices(client, rows, [], answers).find((s) => s.serviceKey === "cto-foundations")!;
  assert.equal(lookup(filled()).status, "COMPLETE");
  assert.equal(lookup(filled().slice(1)).status, "IN_PROGRESS");
  assert.equal(lookup(filled().map((a) => ({ ...a, score: null }))).status, "NONE");
  assert.equal(lookup([{ ...filled()[0], questionKey: "obsolete-question" }]).status, "NONE");
  assert.equal(lookup(filled(), [stored("cto-foundations", { status: "PLANNED" })]).status, "PLANNED");
  assert.equal(lookup(filled(), [stored("cto-foundations")]).status, "COMPLETE");
  const all = deriveClientServices(client, [], [], filled());
  assert.equal(all.find((s) => s.serviceKey === "iso-27001")?.status, "NONE");
});

test("client/site isolation and incomplete site coverage cannot become complete or universal presence", () => {
  assert.equal(state("rmm", [control("RMM", true, { clientId: "demo-b" })]).status, "UNKNOWN");
  const multi = { ...client, isMultiSite: true, siteIds: ["demo-site-a", "demo-site-b"] };
  const siteA = control("RMM", true, { siteId: "demo-site-a" });
  const lookup = (controls: ServiceControl[], answers: FoundationsAnswer[] = []) =>
    deriveClientServices(multi, [], controls, answers);
  assert.equal(lookup([siteA]).find((s) => s.serviceKey === "rmm")?.status, "PARTIAL");
  assert.equal(lookup([control("RMM", false, { siteId: "demo-site-a" })]).find((s) => s.serviceKey === "rmm")?.status, "UNKNOWN");
  assert.equal(lookup([control("RMM", true)]).find((s) => s.serviceKey === "rmm")?.status, "UNKNOWN");
  const allControls = [siteA, control("RMM", true, { siteId: "demo-site-b" })];
  assert.equal(lookup(allControls).find((s) => s.serviceKey === "rmm")?.status, "PRESENT");
  assert.equal(lookup([], filled(client.id, "demo-site-a", "demo-site-a")).find((s) => s.serviceKey === "cto-foundations")?.status, "IN_PROGRESS");
  assert.equal(lookup([], [...filled(client.id, "demo-site-a", "demo-site-a"), ...filled(client.id, "demo-site-b", "demo-site-b")]).find((s) => s.serviceKey === "cto-foundations")?.status, "COMPLETE");
  assert.equal(deriveClientServices(client, [], [], filled("demo-b")).find((s) => s.serviceKey === "cto-foundations")?.status, "NONE");
});

test("explicit form choices retain null/false/true and reject stale combined-status submissions", () => {
  const fd = new FormData();
  fd.set("presence", "AUDIT"); fd.set("providedByUnleashed", "");
  assert.deepEqual(parseManagedServiceChoices(fd), { status: "AUDIT", presenceOverride: null, providedByUnleashed: null });
  fd.set("presence", "NO"); fd.set("providedByUnleashed", "YES");
  assert.deepEqual(parseManagedServiceChoices(fd), { status: "AUDIT", presenceOverride: false, providedByUnleashed: true });
  fd.set("providedByUnleashed", "NO");
  assert.equal(parseManagedServiceChoices(fd).providedByUnleashed, false);
  assert.throws(() => parseManagedServiceChoices(new FormData()), /Reload/);
});
