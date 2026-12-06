import assert from "node:assert/strict";
import test from "node:test";
import { businessMinutesBetween, CalendarCoverageError, isServiceWorkingTime, responseDueAt } from "../lib/service-calendar";
import { filterServiceTickets, isHumanCustomerCommunication, parseCommunication, parseProblem, parseTicketUpdate, RESPONSE_TARGETS, responseSla, ticketRoute, type TicketView } from "../lib/service-desk";
import { WorkflowError } from "../lib/workflow-input";
const at = (iso: string) => new Date(iso);

test("all four response targets use actual business time, including 24 business hours for P4", () => {
  const start = at("2026-12-07T09:00:00Z");
  for (const [priority, expected] of Object.entries({ P1: "2026-12-07T09:15:00.000Z", P2: "2026-12-07T10:00:00.000Z", P3: "2026-12-07T13:00:00.000Z", P4: "2026-12-09T16:00:00.000Z" })) {
    assert.equal(responseDueAt(start, RESPONSE_TARGETS[priority as keyof typeof RESPONSE_TARGETS]).toISOString(), expected);
  }
  assert.equal(businessMinutesBetween(start, at("2026-12-09T16:00:00Z")), 1440);
});
test("after-hours, weekends, England/Wales holidays and substitute holidays pause the clock", () => {
  assert.equal(responseDueAt(at("2026-12-04T17:20:00Z"), 15).toISOString(), "2026-12-07T09:05:00.000Z");
  assert.equal(responseDueAt(at("2026-12-05T12:00:00Z"), 15).toISOString(), "2026-12-07T09:15:00.000Z");
  assert.equal(responseDueAt(at("2026-12-24T17:20:00Z"), 15).toISOString(), "2026-12-29T09:05:00.000Z");
  assert.equal(businessMinutesBetween(at("2026-12-24T17:20:00Z"), at("2026-12-29T09:00:00Z")), 10);
  assert.equal(isServiceWorkingTime(at("2026-12-28T10:00:00Z")), false);
  assert.equal(responseDueAt(at("2026-06-15T08:00:00Z"), 15).toISOString(), "2026-06-15T08:15:00.000Z"); // Scotland-only holiday is not excluded.
});
test("London DST boundaries use local 09:00/17:30, never the host timezone", () => {
  assert.equal(responseDueAt(at("2026-03-27T17:20:00Z"), 15).toISOString(), "2026-03-30T08:05:00.000Z");
  assert.equal(responseDueAt(at("2026-10-23T16:20:00Z"), 15).toISOString(), "2026-10-26T09:05:00.000Z");
  assert.equal(businessMinutesBetween(at("2026-03-27T17:20:00Z"), at("2026-03-30T08:05:00Z")), 15);
});
test("unknown calendar coverage is explicit and an expired deadline is not hidden by the paused clock", () => {
  assert.throws(() => responseDueAt(at("2029-12-31T17:29:00Z"), 15), CalendarCoverageError);
  const row = { triagedAt: at("2026-12-04T17:15:00Z"), slaTargetMinutes: 15, firstResponseAt: null, responseMinutes: null, breachedAt: null };
  assert.equal(responseSla(row, at("2026-12-04T17:30:00Z")).breachedAt, null);
  assert.equal(responseSla(row, at("2026-12-04T17:30:00.001Z")).state, "BREACHED");
  assert.equal(responseSla(row, at("2026-12-05T10:00:00Z")).elapsedMinutes, 15);
  assert.equal(responseSla(row, at("2026-12-05T10:00:00Z")).breachedAt, "2026-12-04T17:30:00.000Z");
  assert.equal(responseSla({ ...row, triagedAt: at("2030-01-02T10:00:00Z") }, at("2030-01-02T10:05:00Z")).state, "CALENDAR_REQUIRED");
});
test("first human response freezes elapsed time and prior breach survives changed targets", () => {
  const row = { triagedAt: at("2026-12-07T09:00:00Z"), slaTargetMinutes: 15, firstResponseAt: at("2026-12-07T09:15:00Z"), responseMinutes: 15, breachedAt: null };
  assert.equal(responseSla(row, at("2030-01-02T12:00:00Z")).state, "RESPONDED");
  assert.equal(responseSla(row, at("2030-01-02T12:00:00Z")).breachedAt, null);
  assert.equal(responseSla(row, at("2030-01-02T12:00:00Z")).elapsedMinutes, 15);
  assert.equal(responseSla({ ...row, slaTargetMinutes: 1440, breachedAt: at("2026-12-07T09:15:00Z") }, at("2026-12-08T12:00:00Z")).breachedAt, "2026-12-07T09:15:00.000Z");
  for (const type of ["INTERNAL_NOTE", "AUTOMATIC_ACKNOWLEDGEMENT", "STATUS", "ASSIGNMENT"]) assert.equal(isHumanCustomerCommunication(type), false);
  assert.equal(isHumanCustomerCommunication("CUSTOMER_COMMUNICATION"), true);
});
test("manual events, priorities and Problem inputs reject clock/status spoofing and destructive grouping", () => {
  assert.throws(() => parseTicketUpdate({ action: "update", id: "demo", revision: 1, status: "CUSTOMER_CONTACTED" }), WorkflowError);
  assert.throws(() => parseTicketUpdate({ action: "update", id: "demo", revision: 1, priority: "P1", triagedAt: "old-date" }), WorkflowError);
  assert.throws(() => parseCommunication({ action: "communicate", id: "demo", revision: 1, type: "AUTOMATIC_ACKNOWLEDGEMENT", text: "Auto" }), WorkflowError);
  assert.throws(() => parseProblem({ action: "problem", clientId: "demo", title: "Demo", description: "Manual", ticketIds: ["same", "same"] }), WorkflowError);
});
test("line / Change routing is independent of triage and engineer; Client and missed-SLA filters combine", () => {
  const record = { triagedAt: at("2026-12-07T09:00:00Z"), slaTargetMinutes: 15, firstResponseAt: null, responseMinutes: null, breachedAt: null };
  const now = at("2026-12-07T10:00:00Z");
  const ticket = (id: string, supportLine: string | null, extra: Partial<TicketView> = {}): TicketView => ({
    id, createdAt:record.triagedAt.toISOString(), supportLine, clientId: "demo-client", clientLabel: "Demo", subject: "Demo", description: "Demo", contactName: null, contactEmail: null,
    kind: "INCIDENT", status: "TRIAGED", priority: "P1", engineerKey: "demo-engineer", engineerLabel: "Demo engineer", problemId: null,
    triagedAt: record.triagedAt.toISOString(), firstResponseAt: null, revision: 1, calculatedAt: now.toISOString(), sla: responseSla(record, now), ...extra,
  });
  const late = ticket("late", "FIRST", { status: "CLOSED", firstResponseAt: now.toISOString(), sla: responseSla({ ...record, firstResponseAt: now, responseMinutes: 60 }, now) });
  const onTime = ticket("on-time", "FIRST", { status: "CLOSED", firstResponseAt: "2026-12-07T09:15:00Z", sla: responseSla({ ...record, firstResponseAt: at("2026-12-07T09:15:00Z"), responseMinutes: 15 }, at("2030-01-02T12:00:00Z")) });
  const retained = ticket("retained", "FIRST", { sla: responseSla({ ...record, slaTargetMinutes: 1440, breachedAt: at("2026-12-07T09:15:00Z") }, now) });
  const rows = [ticket("new", null), ticket("first", "FIRST"), ticket("second", "SECOND"), ticket("change", "FIRST", { kind: "CHANGE" }), ticket("other-client", "FIRST", { clientId: "other-client" }), late, onTime, retained];
  assert.equal(filterServiceTickets(rows, new URLSearchParams("client=all")).length, rows.length);
  assert.equal(ticketRoute(rows[0]), "NEW");
  assert.deepEqual(filterServiceTickets(rows, new URLSearchParams("client=demo-client&line=FIRST&missed=1")).map((t) => t.id), ["first", "late", "retained"]);
  assert.deepEqual(filterServiceTickets(rows, new URLSearchParams("client=demo-client&route=CHANGE")).map((t) => t.id), ["change"]);
  assert.deepEqual(filterServiceTickets(rows, new URLSearchParams("client=demo-client&route=FIRST&missed=1&open=1")).map((t) => t.id), ["first", "retained"]);
  assert.deepEqual(filterServiceTickets(rows,new URLSearchParams("client=demo-client&open=1&assigned=1&awaitingResponse=1")).map(t=>t.id),["new","first","second","change","retained"]);
  assert.equal(filterServiceTickets(rows,new URLSearchParams("client=demo-client&open=1&responded=1")).length,0);
  assert.deepEqual(filterServiceTickets([...rows,ticket("unassigned",null,{engineerKey:null})],new URLSearchParams("client=demo-client&open=1&unassigned=1&awaitingResponse=1")).map(t=>t.id),["unassigned"]);
  assert.equal(late.sla.state, "RESPONDED");
  assert.equal(retained.sla.state, "RUNNING");
  assert.equal(onTime.sla.breachedAt, null);
  assert.equal(parseTicketUpdate({ id: "demo", revision: 1, supportLine: "THIRD" }).supportLine, "THIRD");
  assert.throws(() => parseTicketUpdate({ id: "demo", revision: 1, supportLine: "FOURTH" }), WorkflowError);
});
