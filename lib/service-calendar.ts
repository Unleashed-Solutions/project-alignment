// Published England/Wales dates verified against https://www.gov.uk/bank-holidays.json
// on 2026-12-05. Review this local list when additional holidays are announced.
export const SERVICE_CALENDAR = {
  start: "2026-01-01", end: "2029-12-31", zone: "Europe/London",
  holidays: new Set([
    "2026-01-01", "2026-04-03", "2026-04-06", "2026-05-04", "2026-05-25", "2026-08-31", "2026-12-25", "2026-12-28",
    "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28",
    "2028-01-03", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-08-28", "2028-12-25", "2028-12-26",
    "2029-01-01", "2029-03-30", "2029-04-02", "2029-05-07", "2029-05-28", "2029-08-27", "2029-12-25", "2029-12-26",
  ]),
};
const london = new Intl.DateTimeFormat("en-GB", { timeZone: SERVICE_CALENDAR.zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export class CalendarCoverageError extends Error {
  constructor() { super("The local England/Wales holiday calendar covers 2026-2029 only. Update and verify its dates before calculating outside that range."); }
}
function parts(at: Date) {
  if (!Number.isFinite(at.getTime())) throw new Error("Invalid service calendar timestamp.");
  const values = Object.fromEntries(london.formatToParts(at).map((part) => [part.type, part.value]));
  return { day: `${values.year}-${values.month}-${values.day}`, hour: Number(values.hour), minute: Number(values.minute) };
}
function covered(day: string) {
  if (day < SERVICE_CALENDAR.start || day > SERVICE_CALENDAR.end) throw new CalendarCoverageError();
}
function nextDay(day: string) { return new Date(Date.parse(day + "T12:00:00Z") + 86400000).toISOString().slice(0, 10); }
function windowFor(day: string): [number, number] | null {
  covered(day);
  const noon = Date.parse(day + "T12:00:00Z");
  const weekday = new Date(noon).getUTCDay();
  if (weekday === 0 || weekday === 6 || SERVICE_CALENDAR.holidays.has(day)) return null;
  // Working boundaries are never ambiguous DST-transition hours.
  const offsetMinutes = (parts(new Date(noon)).hour - 12) * 60;
  const midnight = Date.parse(day + "T00:00:00Z");
  return [midnight + (540 - offsetMinutes) * 60000, midnight + (1050 - offsetMinutes) * 60000];
}
export function isServiceWorkingTime(at: Date): boolean {
  const window = windowFor(parts(at).day);
  return !!window && at.getTime() >= window[0] && at.getTime() < window[1];
}
export function nextServiceWorkingAt(at: Date): Date {
  for (let day = parts(at).day; ; day = nextDay(day)) {
    const window = windowFor(day);
    if (window && at.getTime() < window[1]) return new Date(Math.max(at.getTime(), window[0]));
  }
}
export function businessMinutesBetween(start: Date, end: Date): number {
  const first = parts(start).day, last = parts(end).day;
  covered(first); covered(last);
  if (end <= start) return 0;
  let ms = 0;
  for (let day = first; day <= last; day = nextDay(day)) {
    const window = windowFor(day);
    if (window) ms += Math.max(0, Math.min(end.getTime(), window[1]) - Math.max(start.getTime(), window[0]));
  }
  return ms / 60000;
}
export function responseDueAt(start: Date, minutes: number): Date {
  if (!Number.isFinite(minutes) || minutes <= 0) throw new Error("Invalid response target.");
  let remaining = Math.round(minutes * 60000);
  for (let day = parts(start).day; ; day = nextDay(day)) {
    const window = windowFor(day);
    if (!window) continue;
    const from = Math.max(start.getTime(), window[0]);
    const available = Math.max(0, window[1] - from);
    if (available >= remaining) return new Date(from + remaining);
    remaining -= available;
  }
}
