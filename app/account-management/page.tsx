import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section, money } from "@/components/platform/ui";
import { DashboardScope, SectionFunctions } from "@/components/workspace/section-dashboard";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { getAccountSummaries } from "@/lib/accounts";
import { listServiceTickets } from "@/lib/service-desk.server";
import { OPEN_STAGES } from "@/lib/platform-constants";
export default async function AccountDashboard({ searchParams }: { searchParams: Promise<{ client?: string; pick?: string }> }) {
  const query = await searchParams, scope = await getSectionDashboardScope(query.pick ? "all" : query.client);
  const [{ accounts, pipeline }, tickets] = await Promise.all([getAccountSummaries(scope.clientIds), listServiceTickets(scope.clientId??undefined)]);
  const openTickets = tickets.filter((t) => scope.clientIds.includes(t.clientId) && t.status !== "CLOSED");
  const opportunities = pipeline.filter((p) => OPEN_STAGES.includes(p.stage));
  const knownValue = accounts.reduce((s,a) => s+a.pipeline.openValue,0), unknownValue = accounts.reduce((s,a) => s+a.pipeline.unknownCount,0);
  const drill = `/pipeline?client=${encodeURIComponent(scope.clientId ?? "all")}`;
  return <div className="space-y-6"><PageHeader title="Account management dashboard" eyebrow={scope.label} accent="cyan" description="Account details, contacts, services, inventory and selected-Client ticket / opportunity summaries. Sales drilldown stays in Opportunity management; tickets stay in Service Desk." />
    {query.pick && <Section title={`Select a Client for ${query.pick === "contacts" ? "Contacts" : "Details / address"}`} description="No Client has been assumed. Pick the Client whose records you want."><div className="grid gap-2 sm:grid-cols-2">{scope.clients.map((c) => <Link className="rounded border p-3 text-sm underline" key={c.id} href={`/clients/${c.id}/${query.pick === "contacts" ? "contacts" : "details"}`}>{c.name}</Link>)}</div></Section>}
    <DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><MetricCard label="Clients in overview" value={accounts.length} /><MetricCard label="Contacts" value={accounts.reduce((s,a)=>s+a.contactCount,0)} /><MetricCard label="Open tickets" value={openTickets.length} tone={openTickets.length ? "warning" : "info"} /><MetricCard label="Open opportunities" value={opportunities.length} /><MetricCard label="Open pipeline (year one)" value={money.format(knownValue)} detail={`${unknownValue} unknown values excluded; not whole contract`} /></div>
    <Section title="Accounts / current services / inventory" description="Service counts use recorded provision and workshop completion, not assumed compliance or live vendor feeds."><div className="space-y-3">{accounts.map((a) => <div key={a.id} className="rounded border p-3 text-sm"><Link className="font-semibold underline" href={`/clients/${a.id}/details`}>{scope.clients.find((c)=>c.id===a.id)?.name ?? a.name}</Link><p>{a.contactCount} contacts · {a.coverage.managedByUs}/{a.coverage.managedTotal} managed services explicitly with Unleashed · {a.flaggedItems} flagged inventory items · {a.pipeline.openCount} open opportunities</p><div className="mt-2 flex flex-wrap gap-3"><Link href={`/clients/${a.id}/contacts`} className="underline">Contacts</Link><Link href={`/clients/${a.id}#current-services`} className="underline">Current services / inventory</Link><Link href={`/pipeline?client=${a.id}`} className="underline">Opportunity management</Link><Link href={`/service-desk?client=${a.id}&open=1`} className="underline">Client tickets</Link></div></div>)}</div>{!accounts.length && <p>No Clients available.</p>}</Section>
    <Section title={`Open Client tickets (${openTickets.length})`} actions={<Link className="underline text-sm" href={`/service-desk?open=1${scope.clientId ? `&client=${scope.clientId}` : ""}`}>Service Desk drilldown</Link>}>{openTickets.length ? <div className="space-y-2">{openTickets.slice(0,8).map((t) => <Link className="block rounded border p-3 text-sm" href={`/service-desk/${t.id}?client=${t.clientId}`} key={t.id}>{t.subject} · {t.clientLabel} · {t.priority ?? "Untriaged"} · {t.engineerLabel ?? "Unassigned"} · {t.sla.state}</Link>)}</div> : <p>No open tickets in this scope.</p>}</Section>
    <Section title={`Open opportunities (${opportunities.length})`} actions={<Link className="underline text-sm" href={drill}>Opportunity management / pipeline</Link>}>{opportunities.length ? <div className="space-y-2">{opportunities.slice(0,8).map((p) => <Link className="block rounded border p-3 text-sm" href={`/opportunities/quotes/${p.id}`} key={p.id}>{p.name} · {p.clientName} · {p.stage} · {p.commercialSource.toLowerCase()} figures</Link>)}</div> : <p>No open opportunities in this scope.</p>}</Section>
    <SectionFunctions title="Account management" scope={scope} />
  </div>;
}
