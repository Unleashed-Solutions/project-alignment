"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Pill } from "@/components/platform/ui";
import { type TicketView, ticketRoute, ticketRouteLabel } from "@/lib/service-desk";
import { clockDuration, liveClockSnapshot, type ClockSnapshot } from "@/lib/service-resolution";
import { isServiceWorkingTime, nextServiceWorkingAt } from "@/lib/service-calendar";

function validClock(value: unknown): value is ClockSnapshot {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.state === "string" && ["targetMinutes", "elapsedMinutes", "remainingMinutes"].every(key => row[key] === null || typeof row[key] === "number" && Number.isFinite(row[key])) &&
    ["dueAt", "breachedAt", "error"].every(key => row[key] === null || typeof row[key] === "string");
}
function validTicket(value: unknown): value is TicketView {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["id", "clientId", "clientLabel", "subject", "status", "kind", "calculatedAt"].every(key => typeof row[key] === "string") &&
    typeof row.calculatedAt === "string" && Number.isFinite(Date.parse(row.calculatedAt)) && validClock(row.sla) &&
    (row.resolution === undefined || validClock(row.resolution));
}
function useLiveTickets(initial: TicketView[], query: string) {
  const [tickets, setTickets] = useState(initial);
  const [elapsedMs, setElapsed] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    let anchor = performance.now(), alive = true, loading = false;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.visibilityState !== "visible" || loading) return;
      loading = true;
      try {
        const response = await fetch(`/api/service-desk?${query}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error(`Clock refresh failed (${response.status}). Reload to recheck your Client scope.`);
        const result: unknown = await response.json();
        if (!result || typeof result !== "object") throw new Error("The server returned an invalid clock response.");
        const payload = result as Record<string, unknown>;
        const rows = Array.isArray(payload.tickets) ? payload.tickets : [payload.ticket];
        if (!rows.every(validTicket)) throw new Error("The server returned an invalid ticket/clock snapshot.");
        const filters = new URLSearchParams(query);
        if (filters.has("id") && (rows.length !== 1 || rows[0].id !== filters.get("id"))) throw new Error("The refreshed ticket reference is inconsistent.");
        if (filters.has("client") && filters.get("client") !== "all" && !rows.every(row => row.clientId === filters.get("client"))) throw new Error("The refreshed Client scope is inconsistent.");
        if (alive) { setTickets(rows); anchor = performance.now(); setElapsed(0); setError(""); }
      } catch (failure) {
        if (alive) setError(failure instanceof Error ? failure.message : "Clock resync failed. The last recorded snapshot is retained.");
      } finally { loading = false; }
    };
    const tick = window.setInterval(() => { if (document.visibilityState === "visible") setElapsed(performance.now() - anchor); }, 1000);
    const poll = window.setInterval(() => { void refresh(); }, 30000);
    const visible = () => { if (document.visibilityState === "visible") void refresh(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", visible);
    void refresh();
    return () => { alive = false; controller.abort(); window.clearInterval(tick); window.clearInterval(poll); document.removeEventListener("visibilitychange", visible); window.removeEventListener("focus", visible); };
  }, [query]);
  return { tickets, elapsedMs, error };
}
const when = (value: string) => new Date(value).toLocaleString("en-GB", { timeZone: "Europe/London" });
function LiveClock({ value, calculatedAt, elapsedMs, internal = false }: { value?: ClockSnapshot; calculatedAt: string; elapsedMs: number; internal?: boolean }) {
  if (!value) return <p>Internal resolution history not recorded.</p>;
  const now = new Date(Date.parse(calculatedAt) + elapsedMs);
  const clock = liveClockSnapshot(value, calculatedAt, now);
  const frozen = clock.state === "RESPONDED" || clock.state === "CLOSED";
  const active = !["UNTRIAGED", "NOT_RECORDED", "CALENDAR_REQUIRED"].includes(clock.state) && !frozen;
  const paused = active && !isServiceWorkingTime(now);
  const overdue = clock.targetMinutes !== null && clock.elapsedMinutes !== null ? Math.max(0, clock.elapsedMinutes - clock.targetMinutes) : null;
  return <div className="space-y-1" data-clock-kind={internal ? "internal-resolution" : "first-response"} data-clock-state={clock.state}>
    <Pill tone={clock.breachedAt ? "danger" : "neutral"}>{clock.state === "UNTRIAGED" ? "Not started" : clock.state.replaceAll("_", " ")}{frozen ? " - frozen" : ""}</Pill>
    {clock.remainingMinutes !== null && <p className="font-mono text-lg font-semibold" role="timer" aria-live="off" data-clock-value="">
      {clock.state === "BREACHED" ? `Overdue ${clockDuration(overdue ?? 0)}` : clockDuration(clock.remainingMinutes)}<span className="ml-2 font-sans text-xs font-normal">{clock.state === "BREACHED" ? "working time" : "remaining"}</span>
    </p>}
    {paused && <p>Paused outside staffed hours. Resumes {when(nextServiceWorkingAt(now).toISOString())} London.</p>}
    {clock.elapsedMinutes !== null && <p className="text-xs">{clockDuration(clock.elapsedMinutes)} business time counted{frozen ? " (frozen)" : ""}</p>}
    {clock.dueAt && <p className="text-xs">Working deadline: {when(clock.dueAt)} London{clock.state === "CLOSED" ? " (active-period deadline; Closed is paused)" : ""}</p>}
    {clock.breachedAt && <p className="text-xs text-red-600">Breach retained: {when(clock.breachedAt)}</p>}
    {clock.error && <p role="alert" className="text-sm text-red-600">{clock.error}</p>}
  </div>;
}
export function LiveTicketClocks({ initialTicket }: { initialTicket: TicketView }) {
  const live = useLiveTickets([initialTicket], new URLSearchParams({ id: initialTicket.id }).toString());
  const ticket = live.tickets[0];
  return <div className="space-y-3">{live.error && <p role="alert" className="text-red-600">{live.error}</p>}
    <div className="grid gap-4 sm:grid-cols-2"><div><h3 className="mb-2 font-semibold">First human response SLA</h3><LiveClock value={ticket.sla} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></div>
      <div><h3 className="mb-2 font-semibold">INTERNAL resolution target</h3><LiveClock internal value={ticket.resolution} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></div></div>
    <p className="text-xs text-muted-foreground">Presentation ticks locally using the verified business-hours calendar. Server snapshot resync every 30 seconds while visible and on return to this tab. No timer writes; internal resolution is not a contracted customer SLA.</p>
  </div>;
}
export function LiveTicketQueue({ initialTickets, query }: { initialTickets: TicketView[]; query: string }) {
  const live = useLiveTickets(initialTickets, query);
  return <div>{live.error && <p role="alert" className="mb-3 text-red-600">{live.error}</p>}
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Ticket / Client", "Priority / routing", "Engineer / status", "First response SLA", "INTERNAL resolution"].map(h => <th className="p-2" key={h}>{h}</th>)}</tr></thead>
      <tbody>{live.tickets.map(ticket => <tr key={ticket.id} className="border-t"><td className="p-2"><Link href={`/service-desk/${ticket.id}?client=${encodeURIComponent(ticket.clientId)}`} className="font-semibold underline">{ticket.subject}</Link><p>{ticket.clientLabel}</p></td>
        <td className="p-2">{ticket.priority ?? "Untriaged"}<p>{ticketRouteLabel(ticketRoute(ticket))}</p></td><td className="p-2">{ticket.engineerLabel ?? "Unassigned"}<p>{ticket.status.replaceAll("_", " ")}</p></td>
        <td className="p-2"><LiveClock value={ticket.sla} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></td>
        <td className="p-2"><LiveClock internal value={ticket.resolution} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></td></tr>)}</tbody></table></div>
    {!live.tickets.length && <p>No matching recorded tickets.</p>}
  </div>;
}
