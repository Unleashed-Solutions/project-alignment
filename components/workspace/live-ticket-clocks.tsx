"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Pill } from "@/components/platform/ui";
import { type TicketView, ticketRoute, ticketRouteLabel, serviceTicketPage } from "@/lib/service-desk";
import { clockDuration, liveClockSnapshot, type ClockSnapshot } from "@/lib/service-resolution";
import { isServiceWorkingTime, nextServiceWorkingAt } from "@/lib/service-calendar";
import { deskResponseWork } from "@/lib/section-dashboard-metrics";

function validClock(value: unknown): value is ClockSnapshot {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return typeof row.state === "string" && ["targetMinutes", "elapsedMinutes", "remainingMinutes"].every(key => row[key] === null || typeof row[key] === "number" && Number.isFinite(row[key])) &&
    ["dueAt", "breachedAt", "error"].every(key => row[key] === null || typeof row[key] === "string");
}
function validTicket(value: unknown): value is TicketView {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return ["id", "clientId", "clientLabel", "subject", "status", "kind", "calculatedAt", "createdAt"].every(key => typeof row[key] === "string") &&
    typeof row.createdAt === "string" && Number.isFinite(Date.parse(row.createdAt)) &&
    ["engineerKey", "engineerLabel", "priority", "supportLine", "firstResponseAt"].every(key => row[key] === null || typeof row[key] === "string") &&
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
function LiveClock({ value, calculatedAt, elapsedMs, internal = false, compact = false }: { value?: ClockSnapshot; calculatedAt: string; elapsedMs: number; internal?: boolean; compact?: boolean }) {
  if (!value) return <p>{compact ? "Not recorded" : "Internal resolution history not recorded."}</p>;
  const now = new Date(Date.parse(calculatedAt) + elapsedMs);
  const clock = liveClockSnapshot(value, calculatedAt, now);
  const frozen = clock.state === "RESPONDED" || clock.state === "CLOSED";
  const active = !["UNTRIAGED", "NOT_RECORDED", "CALENDAR_REQUIRED"].includes(clock.state) && !frozen;
  const paused = active && !isServiceWorkingTime(now);
  const overdue = clock.targetMinutes !== null && clock.elapsedMinutes !== null ? Math.max(0, clock.elapsedMinutes - clock.targetMinutes) : null;
  if(compact) return <div className="space-y-1 text-xs" data-clock-kind={internal ? "internal-resolution" : "first-response"} data-clock-state={clock.state}>
    <Pill tone={clock.breachedAt||clock.state==="BREACHED" ? "danger" : "neutral"}>{clock.state==="UNTRIAGED" ? "Not started" : frozen ? `${clock.state==="CLOSED" ? "Closed" : "Recorded"} / ${clock.breachedAt ? "missed" : clock.elapsedMinutes===null||clock.targetMinutes===null ? "unknown" : "met"}` : clock.state.replaceAll("_"," ")}{paused&&clock.state!=="PAUSED" ? " / paused" : ""}</Pill>
    {!frozen&&clock.remainingMinutes!==null&&<p className="font-mono font-semibold" role="timer" aria-live="off" data-clock-value="">{clock.state==="BREACHED" ? `Overdue ${clockDuration(overdue??0)}` : clockDuration(clock.remainingMinutes)}</p>}
    {clock.error&&<p title={clock.error}>Calendar / history needs review</p>}
  </div>;
  return <div className="space-y-1" data-clock-kind={internal ? "internal-resolution" : "first-response"} data-clock-state={clock.state}>
    <Pill tone={clock.breachedAt ? "danger" : "neutral"}>{clock.state === "UNTRIAGED" ? "Not started" : clock.state.replaceAll("_", " ")}{frozen ? " - frozen" : ""}</Pill>
    {clock.remainingMinutes !== null && <p className="font-mono text-lg font-semibold" role="timer" aria-live="off" data-clock-value="">
      {clock.state === "BREACHED" ? `Overdue ${clockDuration(overdue ?? 0)}` : clockDuration(clock.remainingMinutes)}<span className="ml-2 font-sans text-xs font-normal">{clock.state === "BREACHED" ? "working time" : "remaining"}</span>
    </p>}
    {paused && <p>Paused outside staffed hours. Resumes {when(nextServiceWorkingAt(now).toISOString())} London.</p>}
    <details open={compact ? undefined : true}><summary className="text-xs cursor-pointer">Clock details{clock.breachedAt ? " / breach retained" : ""}</summary>
    {clock.elapsedMinutes !== null && <p className="text-xs">{clockDuration(clock.elapsedMinutes)} business time counted{frozen ? " (frozen)" : ""}</p>}
    {clock.dueAt && <p className="text-xs">Working deadline: {when(clock.dueAt)} London{clock.state === "CLOSED" ? " (active-period deadline; Closed is paused)" : ""}</p>}
    {clock.breachedAt && <p className="text-xs text-red-600">Breach retained: {when(clock.breachedAt)}</p>}
    </details>
    {clock.error && <p role="alert" className="text-sm text-red-600">{clock.error}</p>}
  </div>;
}
export function LiveTicketClocks({ initialTicket }: { initialTicket: TicketView }) {
  const live = useLiveTickets([initialTicket], new URLSearchParams({ id: initialTicket.id }).toString());
  const ticket = live.tickets[0];
  return <div className="space-y-3">{live.error && <p role="alert" className="text-red-600">{live.error}</p>}
    <div className="grid gap-4 sm:grid-cols-2"><div><h3 className="mb-2 font-semibold">First human response SLA</h3><LiveClock value={ticket.sla} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></div>
      <div><h3 className="mb-2 font-semibold">INTERNAL resolution target</h3><LiveClock internal value={ticket.resolution} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></div></div>
    <p className="text-xs text-muted-foreground">Response stops on first recorded human contact. INTERNAL resolution continues until Closed and is not a contracted customer SLA.</p>
  </div>;
}
export function LiveTicketQueue({ initialTickets, query, dashboard = false }: { initialTickets: TicketView[]; query: string; dashboard?: boolean }) {
  const live = useLiveTickets(initialTickets, query);
  const params=new URLSearchParams(query), sort=params.get("sort")==="oldest" ? "oldest" : "newest";
  const page=serviceTicketPage(live.tickets,sort,Number(params.get("page")??"1"));
  const pageLink=(nextPage:number,nextSort=sort)=>{const q=new URLSearchParams(query);q.set("page",String(nextPage));q.set("sort",nextSort);return `/service-desk?${q}`;};
  const table = (tickets: TicketView[]) => <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Ticket / Client", "Priority / routing", "Engineer / status", "Response SLA", "INTERNAL resolution"].map(h => <th className="p-2" key={h}>{h}</th>)}{!dashboard&&<th className="p-2" aria-sort={sort==="newest" ? "descending" : "ascending"}><Link className="underline" href={pageLink(1,sort==="newest"?"oldest":"newest")}>Created · {sort==="newest" ? "newest first" : "oldest first"}</Link></th>}</tr></thead>
      <tbody>{tickets.map(ticket => <tr key={ticket.id} data-ticket-id={ticket.id} className="border-t"><td className="p-2"><Link href={`/service-desk/${ticket.id}?client=${encodeURIComponent(ticket.clientId)}`} className="font-semibold underline">{ticket.subject}</Link><p>{ticket.clientLabel}</p></td>
        <td className="p-2">{ticket.priority ?? "Not triaged"}<p>{ticketRouteLabel(ticketRoute(ticket))}</p></td><td className="p-2">{ticket.engineerKey ? ticket.engineerLabel ?? "Assigned / name not recorded" : "Unassigned"}<p>{ticket.status.replaceAll("_", " ")}</p></td>
        <td className="p-2"><LiveClock compact value={ticket.sla} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></td>
        <td className="p-2"><LiveClock compact internal value={ticket.resolution} calculatedAt={ticket.calculatedAt} elapsedMs={live.elapsedMs} /></td>{!dashboard&&<td className="p-2 text-xs">{when(ticket.createdAt)}</td>}</tr>)}</tbody></table></div>;
  const work = dashboard ? deskResponseWork(live.tickets) : null;
  const groups = work ? [
    { key: "assigned-awaiting-response", title: "Assigned - awaiting first human response", rows: work.assigned, filter: { assigned: "1", awaitingResponse: "1" }, note: "Assignment does not stop the response SLA. Paused and overdue clocks stay in this list; overdue responses appear first." },
    { key: "response-recorded", title: "First response recorded - resolution outstanding", rows: work.responded, filter: { responded: "1" }, note: "First-response clocks are frozen. INTERNAL resolution continues until Closed; missing history remains explicit." },
    { key: "unassigned-awaiting-response", title: "Unassigned - awaiting first human response", rows: work.unassigned, filter: { unassigned: "1", awaitingResponse: "1" }, note: "Route/assign and triage explicitly. No priority means the clock has not started." },
  ] : [];
  return <div>{live.error && <p role="alert" className="mb-3 text-red-600">{live.error}</p>}
    {work ? <div className="space-y-4">{groups.map(group => {
      const full = new URLSearchParams(query); Object.entries(group.filter).forEach(([key, value]) => full.set(key, value)); full.set("open", "1");
      const contents = <><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{group.title} ({group.rows.length})</h3><Link className="text-sm underline" href={`/service-desk?${full}`}>View all {group.rows.length}</Link></div><p className="my-2 text-xs text-muted-foreground">{group.note}</p>
        {group.rows.length ? <>{table(group.rows.slice(0, 5))}<p className="mt-2 text-xs">Showing {Math.min(5, group.rows.length)} of {group.rows.length}{group.rows.length > 5 ? `; ${group.rows.length - 5} more in the full queue` : ""}.</p></> : <p className="text-sm">No matching open tickets.</p>}</>;
      return group.key === "assigned-awaiting-response" ? <section key={group.key} data-ticket-workgroup={group.key}>{contents}</section> :
        <details key={group.key} data-ticket-workgroup={group.key}><summary className="cursor-pointer font-semibold">{group.title} ({group.rows.length}) · {group.rows.filter(ticket => ticket.sla.state === "BREACHED" || ticket.resolution?.state === "BREACHED").length} currently overdue</summary><div className="mt-3">{contents}</div></details>;
    })}</div> : <>{table(page.items)}<nav className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Ticket pagination"><span>Showing {page.total ? (page.page-1)*25+1 : 0}–{Math.min(page.page*25,page.total)} of {page.total} · page {page.page}/{page.pages} · 25 maximum</span><div className="flex gap-4">{page.page>1 ? <Link className="underline" href={pageLink(page.page-1)}>Previous</Link> : <span>Previous</span>}{page.page<page.pages ? <Link className="underline" href={pageLink(page.page+1)}>Next</Link> : <span>Next</span>}</div></nav></>}
    <p className="mt-2 text-xs text-muted-foreground">Times count staffed business hours. Paused clocks are still outstanding; click a ticket for deadlines, breach reasons and history.</p>
    {!live.tickets.length && <p>No matching recorded tickets.</p>}
  </div>;
}
