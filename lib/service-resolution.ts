import { businessMinutesBetween, CalendarCoverageError, isServiceWorkingTime, responseDueAt } from "@/lib/service-calendar";
import { WorkflowError, workflowObject } from "@/lib/workflow-input";

export const RESOLUTION_TARGETS = { P1: 60, P2: 240, P3: 1440, P4: 2880 } as const;
export type ResolutionPause = { closedAt: string; reopenedAt: string | null };
export type ResolutionRecord = { triagedAt: Date; targetMinutes: number; pauses: string; breachedAt: Date | null };
export type ClockSnapshot = {
  state: string; targetMinutes: number | null; elapsedMinutes: number | null; remainingMinutes: number | null;
  dueAt: string | null; breachedAt: string | null; error: string | null;
};
function timestamp(value: unknown): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) throw new WorkflowError("Invalid recorded resolution timestamp.", 500);
  return value;
}
export function readResolutionPauses(raw: string, start: Date): ResolutionPause[] {
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; throw new WorkflowError("Recorded resolution history is invalid.", 500); }
  if (!Array.isArray(value) || value.length > 500) throw new WorkflowError("Recorded resolution history must contain at most 500 closed intervals.", 500);
  let previous = start.toISOString();
  return value.map((entry, index) => {
    const row = workflowObject(entry, ["closedAt", "reopenedAt"]);
    const closedAt = timestamp(row.closedAt), reopenedAt = row.reopenedAt === null ? null : timestamp(row.reopenedAt);
    if (closedAt < previous || (reopenedAt !== null && reopenedAt < closedAt) || (reopenedAt === null && index !== value.length - 1)) throw new WorkflowError("Recorded resolution intervals overlap or are out of order.", 500);
    previous = reopenedAt ?? closedAt;
    return { closedAt, reopenedAt };
  });
}
export function resolutionSla(record: ResolutionRecord | null, now: Date): ClockSnapshot {
  const base: ClockSnapshot = {
    state: "NOT_RECORDED", targetMinutes: record?.targetMinutes ?? null, dueAt: null,
    elapsedMinutes: null, remainingMinutes: null, breachedAt: record?.breachedAt?.toISOString() ?? null, error: null,
  };
  if (!record) return { ...base, error: "Internal resolution history is not recorded. Legacy closure times have not been invented." };
  if (!Number.isSafeInteger(record.targetMinutes) || record.targetMinutes <= 0) throw new WorkflowError("Recorded resolution target is invalid.", 500);
  const pauses = readResolutionPauses(record.pauses, record.triagedAt);
  let cursor = record.triagedAt, elapsedMs = 0;
  const deadline: { due: Date | null; breachedAt: Date | null } = { due: null, breachedAt: record.breachedAt };
  let closed = false;
  try {
    const active = (until: Date) => {
      if (until > now || until < cursor) throw new WorkflowError("Resolution history contains an invalid or future interval.", 500);
      const remaining = (record.targetMinutes * 60000 - elapsedMs) / 60000;
      if (remaining > 0) deadline.due = responseDueAt(cursor, remaining);
      else if (!deadline.breachedAt) deadline.due = cursor;
      elapsedMs += Math.round(businessMinutesBetween(cursor, until) * 60000);
      if (!deadline.breachedAt && deadline.due && until > deadline.due) deadline.breachedAt = deadline.due;
    };
    for (const pause of pauses) {
      active(new Date(pause.closedAt));
      if (pause.reopenedAt === null) { closed = true; break; }
      cursor = new Date(pause.reopenedAt);
      if (cursor > now) throw new WorkflowError("Resolution history contains a future reopening.", 500);
    }
    if (!closed) active(now);
    return {
      ...base, dueAt: deadline.due?.toISOString() ?? null, elapsedMinutes: elapsedMs / 60000,
      remainingMinutes: Math.max(0, record.targetMinutes - elapsedMs / 60000), breachedAt: deadline.breachedAt?.toISOString() ?? null,
      state: closed ? "CLOSED" : deadline.due && now > deadline.due ? "BREACHED" : isServiceWorkingTime(now) ? "RUNNING" : "PAUSED",
    };
  } catch (error) {
    if (!(error instanceof CalendarCoverageError)) throw error;
    return { ...base, state: "CALENDAR_REQUIRED", error: error.message };
  }
}
export function closeResolution(record: ResolutionRecord, at: Date) {
  const pauses = readResolutionPauses(record.pauses, record.triagedAt);
  if (pauses.at(-1)?.reopenedAt === null) return record;
  if (pauses.length >= 500) throw new WorkflowError("Resolution history has reached its interval limit; no history was discarded.");
  const before = resolutionSla(record, at);
  return { ...record, pauses: JSON.stringify([...pauses, { closedAt: at.toISOString(), reopenedAt: null }]), breachedAt: record.breachedAt ?? (before.breachedAt ? new Date(before.breachedAt) : null) };
}
export function reopenResolution(record: ResolutionRecord, at: Date, targetMinutes: number) {
  const pauses = readResolutionPauses(record.pauses, record.triagedAt);
  const last = pauses.at(-1);
  if (!last || last.reopenedAt !== null) return record;
  if (at < new Date(last.closedAt)) throw new WorkflowError("Reopening precedes the recorded closure.");
  return { ...record, targetMinutes, pauses: JSON.stringify([...pauses.slice(0, -1), { ...last, reopenedAt: at.toISOString() }]) };
}
export function liveClockSnapshot(snapshot: ClockSnapshot, calculatedAt: string, now: Date): ClockSnapshot {
  if (["RESPONDED", "CLOSED", "UNTRIAGED", "NOT_RECORDED", "CALENDAR_REQUIRED"].includes(snapshot.state)) return snapshot;
  if (snapshot.targetMinutes === null || snapshot.elapsedMinutes === null) throw new WorkflowError("A running clock is missing its authoritative snapshot.", 500);
  try {
    const elapsedMinutes = snapshot.elapsedMinutes + businessMinutesBetween(new Date(calculatedAt), now);
    const missed = !!snapshot.dueAt && now > new Date(snapshot.dueAt);
    return { ...snapshot, elapsedMinutes, remainingMinutes: Math.max(0, snapshot.targetMinutes - elapsedMinutes),
      breachedAt: snapshot.breachedAt ?? (missed ? snapshot.dueAt : null),
      state: missed ? "BREACHED" : isServiceWorkingTime(now) ? "RUNNING" : "PAUSED" };
  } catch (error) {
    if (!(error instanceof CalendarCoverageError)) throw error;
    return { ...snapshot, state: "CALENDAR_REQUIRED", error: error.message };
  }
}
export function clockDuration(minutes: number) {
  const seconds = Math.max(0, Math.ceil(minutes * 60));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}
