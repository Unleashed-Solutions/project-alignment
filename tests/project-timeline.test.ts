import assert from "node:assert/strict";
import test from "node:test";
import { projectCalendarDay, projectTaskSchedule } from "../lib/project-timeline";

test("Gantt uses inclusive recorded ranges and date-only days through DST", () => {
  const row = projectTaskSchedule({ startDate: "2026-03-28T00:00:00.000Z", dueDate: "2026-03-30T00:00:00.000Z" });
  assert.equal(row.kind, "RANGE");
  assert.equal(row.end! - row.start! + 1, 3);
  assert.equal(projectTaskSchedule({ startDate: "2026-12-07", dueDate: "2026-12-07" }).kind, "RANGE");
});
test("single dates stay milestones and missing dates are never invented", () => {
  assert.equal(projectTaskSchedule({ startDate: null, dueDate: "2026-12-07" }).kind, "DUE_ONLY");
  assert.equal(projectTaskSchedule({ startDate: "2026-12-07", dueDate: null }).kind, "START_ONLY");
  const empty = projectTaskSchedule({ startDate: null, dueDate: null });
  assert.equal(empty.kind, "UNSCHEDULED"); assert.equal(empty.start, null); assert.equal(empty.end, null);
});
test("invalid and reversed legacy dates are explicitly labelled, never drawable ranges", () => {
  assert.equal(projectCalendarDay("2026-02-30"), null);
  assert.equal(projectCalendarDay("not a date"), null);
  assert.equal(projectCalendarDay("2026-12-07junk"), null);
  assert.equal(projectTaskSchedule({ startDate: "2026-12-08", dueDate: "2026-12-07" }).kind, "INVALID");
  assert.equal(projectTaskSchedule({ startDate: "bad", dueDate: null }).kind, "INVALID");
});
