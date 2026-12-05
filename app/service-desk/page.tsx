import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Pill, Section } from "@/components/platform/ui";
import { CreateTicket } from "@/components/workspace/service-desk-forms";
import { listServiceTickets, serviceDeskOptions } from "@/lib/service-desk.server";
import { filterServiceTickets, PRIORITIES, SUPPORT_LINES, TICKET_KINDS, TICKET_STATUSES, ticketRoute, ticketRouteLabel } from "@/lib/service-desk";

export default async function ServiceDeskPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [query, tickets, options] = await Promise.all([searchParams, listServiceTickets(), serviceDeskOptions()]);
  const text = (key: string) => typeof query[key] === "string" ? query[key] : "";
  const filters = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (typeof value === "string") filters.set(key, value);
  const filtered = filterServiceTickets(tickets, filters);
  const countScope = new URLSearchParams();
  for (const key of ["client", "priority", "unassigned"]) if (text(key)) countScope.set(key, text(key));
  const queueLink = (route: string, missed = false) => { const q = new URLSearchParams(countScope); if (route) { q.set("route", route); q.set("open", "1"); } if (missed) q.set("missed", "1"); return `/service-desk${q.size ? `?${q}` : ""}`; };
  const queueCount = (route: string, missed = false) => filterServiceTickets(tickets, new URL(queueLink(route, missed), "http://localhost").searchParams).length;
  return <div className="space-y-6">
    <PageHeader eyebrow="Internal Service Desk" title="Service Desk" accent="cyan" description="New tickets route explicitly to a support line or Change. Problems group existing tickets without replacing their records or SLA. Client email intake, replies and alert feeds remain pending connections." actions={<Link href={`/service-desk/problems${text("client") ? `?client=${encodeURIComponent(text("client"))}` : ""}`} className="font-semibold underline">Problems</Link>} />
    <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7">{["", "NEW", ...SUPPORT_LINES, "CHANGE", "MISSED"].map((r) => <Link className="rounded-xl border bg-card p-3 text-sm" key={r} href={queueLink(r === "MISSED" ? "" : r, r === "MISSED")}><span className="block font-semibold">{r === "MISSED" ? "Missed SLA" : r ? ticketRouteLabel(r) : "All tickets"}</span><span className="text-2xl font-bold">{queueCount(r === "MISSED" ? "" : r, r === "MISSED")}</span></Link>)}</div>
    <Section title="First human response SLA" description="P1 15 minutes · P2 1 hour · P3 4 hours · P4 24 business hours. Monday–Friday 09:00–17:30 Europe/London, excluding England/Wales bank holidays. Local published calendar covers 2026–2029; no external calendar connection.">
      <p className="text-sm">Clock starts once at triage and stops permanently at the first recorded human Customer communication. Automatic acknowledgements, internal notes and status edits never stop it. Refresh for an updated server-calculated countdown; this is not a resolution SLA.</p>
    </Section>
    <Section title={`${text("missed") ? "Missed SLA" : text("route") ? ticketRouteLabel(text("route")) : "Ticket"} queue (${filtered.length})`} description="Missed SLA includes current unanswered breaches and late responses / retained prior breaches, including closed tickets. An on-time stopped response never becomes overdue later.">
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="client" aria-label="Filter Client" defaultValue={text("client")} className="rounded border bg-background p-2 text-sm"><option value="">All Clients</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="priority" aria-label="Filter priority" defaultValue={text("priority")} className="rounded border bg-background p-2 text-sm"><option value="">All priorities</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
        <select name="status" aria-label="Filter status" defaultValue={text("status")} className="rounded border bg-background p-2 text-sm"><option value="">All statuses</option>{TICKET_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="kind" aria-label="Filter classification" defaultValue={text("kind")} className="rounded border bg-background p-2 text-sm"><option value="">Incidents and Changes</option>{TICKET_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <select name="route" aria-label="Filter routing" defaultValue={text("route")} className="rounded border bg-background p-2 text-sm"><option value="">All routing</option>{["NEW", ...SUPPORT_LINES, "CHANGE"].map((r) => <option key={r} value={r}>{ticketRouteLabel(r)}</option>)}</select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="missed" value="1" defaultChecked={!!text("missed")} />Missed SLA (current / history)</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="open" value="1" defaultChecked={!!text("open")} />Open only</label>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="unassigned" value="1" defaultChecked={!!text("unassigned")} />Unassigned</label><button className="rounded border px-3 text-sm">Filter / refresh</button>
      </form>
      {filtered.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Ticket / Client", "Priority / routing", "Engineer / status", "First response SLA"].map((h) => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{filtered.map((t) => <tr key={t.id} className="border-t"><td className="p-2"><Link href={`/service-desk/${t.id}${text("client") ? `?client=${encodeURIComponent(text("client"))}` : ""}`} className="font-semibold underline">{t.subject}</Link><p>{t.clientLabel}</p></td><td className="p-2">{t.priority ?? "Untriaged"}<p>{ticketRouteLabel(ticketRoute(t))}</p></td><td className="p-2">{t.engineerLabel ?? "Unassigned"}<p>{t.status.replaceAll("_", " ")}</p></td><td className="p-2"><Pill tone={t.sla.breachedAt ? "danger" : "neutral"}>{t.sla.state === "BREACHED" ? "Current overdue" : t.firstResponseAt && t.sla.breachedAt ? "Responded — missed SLA" : t.sla.state}</Pill>{t.sla.breachedAt && <p className="text-red-600">Prior breach retained: {new Date(t.sla.breachedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })}</p>}{t.sla.elapsedMinutes !== null && <p>{t.sla.elapsedMinutes.toFixed(2)} business min counted{t.firstResponseAt ? " (frozen)" : ""}</p>}{t.sla.remainingMinutes !== null && !t.firstResponseAt && <p>{Math.ceil(t.sla.remainingMinutes)} business min remaining</p>}{t.sla.error && <p className="text-red-600">{t.sla.error}</p>}</td></tr>)}</tbody></table></div> : <p className="text-sm">No matching tickets. No demo tickets or email intake have been created.</p>}
    </Section>
    <CreateTicket options={options} initialClientId={text("client")} />
  </div>;
}
