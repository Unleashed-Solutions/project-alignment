import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Pill, Section } from "@/components/platform/ui";
import { CreateTicket } from "@/components/workspace/service-desk-forms";
import { listServiceTickets, serviceDeskOptions } from "@/lib/service-desk.server";
import { PRIORITIES, TICKET_KINDS, TICKET_STATUSES } from "@/lib/service-desk";

export default async function ServiceDeskPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [query, tickets, options] = await Promise.all([searchParams, listServiceTickets(), serviceDeskOptions()]);
  const text = (key: string) => typeof query[key] === "string" ? query[key] : "";
  const filtered = tickets.filter((t) => (!text("client") || t.clientId === text("client")) && (!text("priority") || t.priority === text("priority")) && (!text("status") || t.status === text("status")) && (!text("kind") || t.kind === text("kind")) && (!text("unassigned") || !t.engineerKey));
  return <div className="space-y-6">
    <PageHeader eyebrow="Internal Service Desk" title="Service Desk" accent="cyan" description="Manual tickets, triage, engineer assignment, Problems and Changes. Client email intake and replies remain pending connections." actions={<Link href="/service-desk/problems" className="font-semibold underline">Problems</Link>} />
    <Section title="First human response SLA" description="P1 15 minutes · P2 1 hour · P3 4 hours · P4 24 business hours. Monday–Friday 09:00–17:30 Europe/London, excluding England/Wales bank holidays. Local published calendar covers 2026–2029; no external calendar connection.">
      <p className="text-sm">Clock starts once at triage and stops permanently at the first recorded human Customer communication. Automatic acknowledgements, internal notes and status edits never stop it. Refresh for an updated server-calculated countdown; this is not a resolution SLA.</p>
    </Section>
    <Section title="Ticket queue">
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="client" aria-label="Filter Client" defaultValue={text("client")} className="rounded border bg-background p-2 text-sm"><option value="">All Clients</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select name="priority" aria-label="Filter priority" defaultValue={text("priority")} className="rounded border bg-background p-2 text-sm"><option value="">All priorities</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select>
        <select name="status" aria-label="Filter status" defaultValue={text("status")} className="rounded border bg-background p-2 text-sm"><option value="">All statuses</option>{TICKET_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="kind" aria-label="Filter classification" defaultValue={text("kind")} className="rounded border bg-background p-2 text-sm"><option value="">Incidents and Changes</option>{TICKET_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="unassigned" value="1" defaultChecked={!!text("unassigned")} />Unassigned</label><button className="rounded border px-3 text-sm">Filter / refresh</button>
      </form>
      {filtered.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Ticket / Client", "Priority / type", "Engineer / status", "First response SLA"].map((h) => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{filtered.map((t) => <tr key={t.id} className="border-t"><td className="p-2"><Link href={`/service-desk/${t.id}`} className="font-semibold underline">{t.subject}</Link><p>{t.clientLabel}</p></td><td className="p-2">{t.priority ?? "Untriaged"} · {t.kind}</td><td className="p-2">{t.engineerLabel ?? "Unassigned"}<p>{t.status.replaceAll("_", " ")}</p></td><td className="p-2"><Pill>{t.sla.state}</Pill>{t.sla.breachedAt && <p className="text-red-600">Breach history retained</p>}{t.sla.remainingMinutes !== null && <p>{Math.ceil(t.sla.remainingMinutes)} business min remaining</p>}{t.sla.error && <p className="text-red-600">{t.sla.error}</p>}</td></tr>)}</tbody></table></div> : <p className="text-sm">No matching tickets. No demo tickets or email intake have been created.</p>}
    </Section>
    <CreateTicket options={options} />
  </div>;
}
