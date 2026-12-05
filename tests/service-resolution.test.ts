import assert from "node:assert/strict";
import test from "node:test";
import { closeResolution, clockDuration, liveClockSnapshot, readResolutionPauses, reopenResolution, RESOLUTION_TARGETS, resolutionSla, type ResolutionRecord } from "../lib/service-resolution";
import { nextServiceWorkingAt } from "../lib/service-calendar";
import { responseSla } from "../lib/service-desk";
import { communicationTemplate } from "../lib/service-communications";
const at = (iso: string) => new Date(iso);
const clock = (priority: keyof typeof RESOLUTION_TARGETS = "P1", start = "2026-12-07T09:00:00Z"): ResolutionRecord => ({ triagedAt: at(start), targetMinutes: RESOLUTION_TARGETS[priority], pauses: "[]", breachedAt: null });

test("internal resolution targets and client ticks count business seconds, not calendar time", () => {
  for (const [priority, due] of Object.entries({ P1: "2026-12-07T10:00:00.000Z", P2: "2026-12-07T13:00:00.000Z", P3: "2026-12-09T16:00:00.000Z", P4: "2026-12-14T14:30:00.000Z" })) {
    assert.equal(resolutionSla(clock(priority as keyof typeof RESOLUTION_TARGETS), at("2026-12-07T09:00:00Z")).dueAt, due);
  }
  const initial = resolutionSla(clock(), at("2026-12-07T09:00:00Z"));
  assert.equal(clockDuration(liveClockSnapshot(initial, "2026-12-07T09:00:00Z", at("2026-12-07T09:00:01Z")).remainingMinutes!), "00:59:59");
  const friday = resolutionSla(clock("P1", "2026-12-04T17:25:00Z"), at("2026-12-04T17:30:00Z"));
  assert.equal(liveClockSnapshot(friday, "2026-12-04T17:30:00Z", at("2026-12-05T12:00:00Z")).remainingMinutes, 55);
  assert.equal(nextServiceWorkingAt(at("2026-12-05T12:00:00Z")).toISOString(), "2026-12-07T09:00:00.000Z");
  assert.equal(nextServiceWorkingAt(at("2026-12-24T17:30:00Z")).toISOString(), "2026-12-29T09:00:00.000Z");
});
test("first response freezes independently while internal resolution continues", () => {
  const response = { triagedAt: at("2026-12-07T09:00:00Z"), slaTargetMinutes: 15, firstResponseAt: at("2026-12-07T09:05:00Z"), responseMinutes: 5, breachedAt: null };
  const frozen = responseSla(response, at("2026-12-07T09:10:00Z"));
  assert.equal(liveClockSnapshot(frozen, "2026-12-07T09:10:00Z", at("2030-01-01T10:00:00Z")).elapsedMinutes, 5);
  assert.equal(resolutionSla(clock(), at("2026-12-07T10:01:00Z")).state, "BREACHED");
  assert.equal(responseSla(response, at("2026-12-07T10:01:00Z")).breachedAt, null);
});
test("close freezes, reopened closed intervals exclude working hours and repeated actions do not reset clocks", () => {
  const closed = closeResolution(clock(), at("2026-12-07T09:20:00Z"));
  assert.equal(resolutionSla(closed, at("2030-01-01T10:00:00Z")).elapsedMinutes, 20);
  assert.deepEqual(closeResolution(closed, at("2026-12-07T11:00:00Z")), closed);
  const reopened = reopenResolution(closed, at("2026-12-07T13:00:00Z"), 60);
  assert.deepEqual(reopenResolution(reopened, at("2026-12-07T14:00:00Z"), 60), reopened);
  assert.equal(resolutionSla(reopened, at("2026-12-07T13:10:00Z")).elapsedMinutes, 30);
  assert.equal(resolutionSla(reopened, at("2026-12-07T13:10:00Z")).dueAt, "2026-12-07T13:40:00.000Z");
  assert.equal(resolutionSla(reopened, at("2026-12-07T13:40:00Z")).breachedAt, null);
  assert.equal(resolutionSla(reopened, at("2026-12-07T13:40:00.001Z")).breachedAt, "2026-12-07T13:40:00.000Z");
});
test("breaches survive closure, repeated reopening and larger target, without rewriting completed intervals", () => {
  const closed = closeResolution(clock(), at("2026-12-07T10:01:00Z"));
  assert.equal(closed.breachedAt?.toISOString(), "2026-12-07T10:00:00.000Z");
  const reopened = reopenResolution(closed, at("2026-12-08T09:00:00Z"), 240);
  const resumed = resolutionSla(reopened, at("2026-12-08T09:01:00Z"));
  assert.equal(resumed.state, "RUNNING");
  assert.equal(liveClockSnapshot(resumed, "2026-12-08T09:01:00Z", at("2026-12-08T09:01:01Z")).state, "RUNNING");
  assert.equal(resumed.breachedAt, "2026-12-07T10:00:00.000Z");
  const again = closeResolution(reopened, at("2026-12-08T09:01:00Z"));
  assert.equal(resolutionSla(again, at("2026-12-10T10:00:00Z")).elapsedMinutes, 62);
  assert.equal(resolutionSla(again, at("2026-12-10T10:00:00Z")).breachedAt, closed.breachedAt?.toISOString());
  assert.equal(readResolutionPauses(again.pauses, again.triagedAt)[0].closedAt, "2026-12-07T10:01:00.000Z");
});
test("exact-deadline closure stays met and reopening with zero remaining does not breach during the closed interval", () => {
  const closed = closeResolution(clock(), at("2026-12-07T10:00:00Z"));
  assert.equal(resolutionSla(closed, at("2026-12-07T12:00:00Z")).breachedAt, null);
  const reopened = reopenResolution(closed, at("2026-12-07T13:00:00Z"), 60);
  assert.equal(resolutionSla(reopened, at("2026-12-07T13:00:00Z")).breachedAt, null);
  assert.equal(resolutionSla(reopened, at("2026-12-07T13:00:00.001Z")).breachedAt, "2026-12-07T13:00:00.000Z");
});
test("fractional-second closed intervals preserve the exact millisecond deadline", () => {
  const closed = closeResolution(clock(), at("2026-12-07T09:00:00.001Z"));
  const reopened = reopenResolution(closed, at("2026-12-07T09:30:00.001Z"), 60);
  assert.equal(resolutionSla(reopened, at("2026-12-07T10:30:00.000Z")).dueAt, "2026-12-07T10:30:00.000Z");
  assert.equal(resolutionSla(reopened, at("2026-12-07T10:30:00.000Z")).breachedAt, null);
  assert.equal(resolutionSla(reopened, at("2026-12-07T10:30:00.001Z")).breachedAt, "2026-12-07T10:30:00.000Z");
});
test("holiday/DST and unknown coverage are explicit; corrupt/overlapping history never falls back", () => {
  const march = reopenResolution(closeResolution(clock("P1", "2026-03-27T17:00:00Z"), at("2026-03-27T17:20:00Z")), at("2026-03-30T08:00:00Z"), 60);
  assert.equal(resolutionSla(march, at("2026-03-30T08:10:00Z")).dueAt, "2026-03-30T08:40:00.000Z");
  assert.equal(resolutionSla(clock("P1", "2029-12-31T17:20:00Z"), at("2029-12-31T17:25:00Z")).state, "CALENDAR_REQUIRED");
  assert.equal(resolutionSla(null, at("2026-12-07T09:00:00Z")).state, "NOT_RECORDED");
  assert.throws(() => readResolutionPauses("bad", clock().triagedAt));
  assert.throws(() => readResolutionPauses('[{"closedAt":"2026-12-07T09:10:00.000Z","reopenedAt":null},{"closedAt":"2026-12-07T09:20:00.000Z","reopenedAt":null}]', clock().triagedAt));
});
test("client message templates use response promises only, preserve missing fields and exclude internal resolution targets", () => {
  const ticket = { id: "demo-ticket", contactName: null, priority: "P4", engineerLabel: null };
  const triage = communicationTemplate("triage", ticket, "");
  assert.ok(triage.includes("24 working hours") && !triage.includes("48") && !triage.includes("resolution"));
  assert.ok(triage.includes("[Support helpline not configured]"));
  assert.ok(communicationTemplate("assignment", ticket, "").includes("[Engineer not assigned]"));
  const closure = communicationTemplate("closure", ticket, "", "DEMO actual resolution summary");
  assert.ok(closure.includes("DEMO actual resolution summary") && closure.includes("reopened"));
  const diagnostic = communicationTemplate("email", ticket, "");
  assert.ok(diagnostic.includes("Never send passwords, MFA codes or access tokens"));
});
