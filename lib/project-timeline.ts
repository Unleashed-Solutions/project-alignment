const DAY = 86_400_000;

export function projectCalendarDay(value: string | null): number | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return null;
  if (!Number.isFinite(Date.parse(value))) return null;
  const text = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const time = Date.parse(`${text}T00:00:00Z`);
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== text) return null;
  return Math.floor(time / DAY);
}

export function projectDayLabel(day: number) {
  return new Date(day * DAY).toLocaleDateString("en-GB", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" });
}

export function projectTaskSchedule(task: { startDate: string | null; dueDate: string | null }) {
  const start = projectCalendarDay(task.startDate), end = projectCalendarDay(task.dueDate);
  if ((task.startDate && start === null) || (task.dueDate && end === null)) return { kind: "INVALID" as const, start, end, label: "Invalid recorded date" };
  if (start !== null && end !== null && end < start) return { kind: "INVALID" as const, start, end, label: "Due date precedes start" };
  if (start !== null && end !== null) return { kind: "RANGE" as const, start, end, label: `${projectDayLabel(start)} to ${projectDayLabel(end)}` };
  if (start !== null) return { kind: "START_ONLY" as const, start, end, label: `Start only: ${projectDayLabel(start)}` };
  if (end !== null) return { kind: "DUE_ONLY" as const, start, end, label: `Due only: ${projectDayLabel(end)}` };
  return { kind: "UNSCHEDULED" as const, start, end, label: "Unscheduled - no dates recorded" };
}
