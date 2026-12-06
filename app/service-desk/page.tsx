import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { LiveTicketQueue } from "@/components/workspace/live-ticket-clocks";
import { CreateTicket } from "@/components/workspace/service-desk-forms";
import { listServiceTickets, serviceDeskOptions } from "@/lib/service-desk.server";
import { filterServiceTickets, PRIORITIES, SUPPORT_LINES, TICKET_KINDS, TICKET_STATUSES, ticketRouteLabel } from "@/lib/service-desk";

export default async function ServiceDeskPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [query, tickets, options] = await Promise.all([searchParams, listServiceTickets(), serviceDeskOptions()]);
  const text = (key: string) => key === "client" && query[key] === "all" ? "" : typeof query[key] === "string" ? query[key] : "";
  const filters = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (typeof value === "string" && !(key === "client" && value === "all")) filters.set(key, value);
  const filtered = filterServiceTickets(tickets, filters);
  const countScope = new URLSearchParams();
  for (const key of ["client", "priority", "unassigned"]) if (text(key)) countScope.set(key, text(key));
  const queueLink = (route: string, missed = false) => { const q = new URLSearchParams(countScope); if (route) { q.set("route", route); q.set("open", "1"); } if (missed) q.set("missed", "1"); return `/service-desk${q.size ? `?${q}` : ""}`; };
  const queueCount = (route: string, missed = false) => filterServiceTickets(tickets, new URL(queueLink(route, missed), "http://localhost").searchParams).length;
  return <div className="space-y-6">
    <PageHeader eyebrow="Internal Service Desk" title="Service Desk" accent="cyan" description="Manual tickets, explicit triage and assignment. Email intake and sending remain not connected." actions={<div className="flex gap-4"><Link className="font-semibold underline" href="#new-ticket">Add ticket manually</Link><Link href={`/service-desk/problems${text("client") ? `?client=${encodeURIComponent(text("client"))}` : ""}`} className="font-semibold underline">Problems</Link></div>} />
    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7">{["", "NEW", ...SUPPORT_LINES, "CHANGE", "MISSED"].map((r) => <Link className="rounded-xl border bg-card p-3 text-sm" key={r} href={queueLink(r === "MISSED" ? "" : r, r === "MISSED")}><span className="block font-semibold">{r === "MISSED" ? "Missed SLA" : r ? ticketRouteLabel(r) : "All tickets"}</span><span className="text-2xl font-bold">{queueCount(r === "MISSED" ? "" : r, r === "MISSED")}</span></Link>)}</div>
    <Section title="Response SLA / INTERNAL resolution"><details><summary className="cursor-pointer text-sm">Targets and business-hours policy · response starts at triage</summary>
      <p className="mt-3 text-sm">Response P1 15 minutes · P2 1 hour · P3 4 hours · P4 24 business hours. Monday–Friday 09:00–17:30 London excluding England/Wales holidays; calendar coverage 2026–2029. Response stops at the first recorded human Customer communication, not at assignment or a status edit.</p>
      <p className="mt-3 text-sm">Separate INTERNAL resolution targets: P1 1h / P2 4h / P3 24h / P4 48h, using the same triage start and staffed calendar. Waiting Client info continues; Closed pauses and reopening resumes accumulated working time. These are not contracted customer SLA promises. Legacy resolution histories remain explicitly Not recorded.</p>
      <Link className="mt-3 inline-block underline" href={`/service-desk?resolutionMissed=1${text("client") ? `&client=${encodeURIComponent(text("client"))}` : ""}`}>View missed INTERNAL resolution targets (separate from response SLA)</Link>
    </details></Section>
    <Section title={`${text("missed") ? "Missed SLA" : text("route") ? ticketRouteLabel(text("route")) : "Ticket"} queue (${filtered.length})`} description="Missed SLA includes current unanswered breaches and late responses / retained prior breaches, including closed tickets. An on-time stopped response never becomes overdue later.">
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="client" aria-label="Filter Client" defaultValue={text("client")} className="rounded border bg-background p-2 text-sm"><option value="">All Clients</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="priority" aria-label="Filter priority" defaultValue={text("priority")} className="rounded border bg-background p-2 text-sm"><option value="">All priorities</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
        <select name="status" aria-label="Filter status" defaultValue={text("status")} className="rounded border bg-background p-2 text-sm"><option value="">All statuses</option>{TICKET_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="kind" aria-label="Filter classification" defaultValue={text("kind")} className="rounded border bg-background p-2 text-sm"><option value="">Incidents and Changes</option>{TICKET_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <select name="route" aria-label="Filter routing" defaultValue={text("route")} className="rounded border bg-background p-2 text-sm"><option value="">All routing</option>{["NEW", ...SUPPORT_LINES, "CHANGE"].map((r) => <option key={r} value={r}>{ticketRouteLabel(r)}</option>)}</select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="missed" value="1" defaultChecked={!!text("missed")} />Missed SLA (current / history)</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="resolutionMissed" value="1" defaultChecked={!!text("resolutionMissed")} />Missed INTERNAL resolution</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="open" value="1" defaultChecked={!!text("open")} />Open only</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="assigned" value="1" defaultChecked={!!text("assigned")} />Assigned</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="awaitingResponse" value="1" defaultChecked={!!text("awaitingResponse")} />Awaiting first response</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="responded" value="1" defaultChecked={!!text("responded")} />First response recorded</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="unassigned" value="1" defaultChecked={!!text("unassigned")} />Unassigned</label><button className="rounded border px-3 text-sm">Filter / refresh</button>
      </form>
      <LiveTicketQueue key={`${filters}:${tickets[0]?.calculatedAt ?? ""}`} initialTickets={filtered} query={filters.toString()} />
    </Section>
    <div id="new-ticket"><CreateTicket options={options} initialClientId={text("client")} /></div>
  </div>;
}
