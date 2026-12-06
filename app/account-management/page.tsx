import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section, money } from "@/components/platform/ui";
import { DashboardScope, DashboardPreviewInfo, SectionFunctions } from "@/components/workspace/section-dashboard";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { getAccountSummaries } from "@/lib/accounts";
import { listServiceTickets } from "@/lib/service-desk.server";
import { OPEN_STAGES } from "@/lib/platform-constants";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { managedProvisionVisual, topVisualRows } from "@/lib/dashboard-visuals";
export default async function AccountDashboard({ searchParams }: { searchParams: Promise<{ client?: string; pick?: string; records?: string }> }) {
  const query = await searchParams, scope = await getSectionDashboardScope(query.pick ? "all" : query.client);
  const [{ accounts, pipeline }, tickets] = await Promise.all([getAccountSummaries(scope.clientIds), listServiceTickets(scope.clientId??undefined)]);
  const openTickets = tickets.filter((t) => scope.clientIds.includes(t.clientId) && t.status !== "CLOSED");
  const opportunities = pipeline.filter((p) => OPEN_STAGES.includes(p.stage));
  const knownValue = accounts.reduce((s,a) => s+a.pipeline.openValue,0), unknownValue = accounts.reduce((s,a) => s+a.pipeline.unknownCount,0);
  const drill = `/pipeline?client=${encodeURIComponent(scope.clientId ?? "all")}`;
  const full = query.records === "all";
  const accountRows = dashboardPreview(full ? accounts : [...accounts].sort((a,b)=>b.flaggedItems-a.flaggedItems), full);
  const overviewUrl = `/account-management?client=${scope.clientId ?? "all"}`;
  return <div className="space-y-6"><PageHeader title="Account management dashboard" eyebrow={scope.label} accent="cyan" description="Account details, contacts, services, inventory and selected-Client ticket / opportunity summaries. Sales drilldown stays in Opportunity management; tickets stay in Service Desk." />
    {query.pick && <Section title={`Select a Client for ${query.pick === "contacts" ? "Contacts" : "Details / address"}`} description="No Client has been assumed. Pick the Client whose records you want."><div className="grid gap-2 sm:grid-cols-2">{scope.clients.map((c) => <Link className="rounded border p-3 text-sm underline" key={c.id} href={`/clients/${c.id}/${query.pick === "contacts" ? "contacts" : "details"}`}>{c.name}</Link>)}</div></Section>}
    <DashboardScope scope={scope} />
    <Section title="Renewals" description="Existing service/licensing/contract register dates and explicitly recorded expiry/notice facts. Unknown dates are not inferred from quote terms."><Link className="text-sm underline" href={`/account-management/renewals?client=${scope.clientId ?? "all"}`}>Open scoped renewal deadlines, owners and next actions</Link></Section>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><MetricCard label="Clients in overview" value={accounts.length} /><MetricCard label="Contacts" value={accounts.reduce((s,a)=>s+a.contactCount,0)} /><MetricCard label="Open tickets" value={openTickets.length} tone={openTickets.length ? "warning" : "info"} /><MetricCard label="Open opportunities" value={opportunities.length} /><MetricCard label="Open pipeline (year one)" value={money.format(knownValue)} detail={`${unknownValue} unknown values excluded; not whole contract`} /></div>
    <DashboardVisuals charts={[managedProvisionVisual(accounts), { title: "Recorded inventory flags", note: "Scoped observed flags, not a completeness/compliance score. Other groups retain their total.", rows: topVisualRows(accounts.map(account => ({ label: scope.clients.find(client => client.id === account.id)?.name ?? account.name, value: account.flaggedItems }))) }]} />
    <Section title={full ? "Accounts / current services / inventory" : "Account attention preview"} description="Highest recorded flag counts first in the preview; not an inferred risk score."><div className="space-y-3">{accountRows.map((a) => <div key={a.id} className="rounded border p-3 text-sm"><Link className="font-semibold underline" href={`/clients/${a.id}/details`}>{scope.clients.find((c)=>c.id===a.id)?.name ?? a.name}</Link><p>{a.contactCount} contacts · {a.coverage.managedByUs}/{a.coverage.managedTotal} managed services explicitly with Unleashed · {a.flaggedItems} flagged inventory items · {a.pipeline.openCount} open opportunities</p><div className="mt-2 flex flex-wrap gap-3"><Link href={`/clients/${a.id}/contacts`} className="underline">Contacts</Link><Link href={`/clients/${a.id}#current-services`} className="underline">Current services / inventory</Link><Link href={`/pipeline?client=${a.id}`} className="underline">Opportunity management</Link><Link href={`/service-desk?client=${a.id}&open=1`} className="underline">Client tickets</Link></div></div>)}</div>{!accounts.length && <p>No Clients available.</p>}<DashboardPreviewInfo total={accounts.length} full={full} href={overviewUrl+(full ? "" : "&records=all")} /></Section>
    <Section title={`Open Client tickets (${openTickets.length})`}>{openTickets.length ? <div className="space-y-2">{dashboardPreview([...openTickets].sort((a,b)=>Number(b.sla.state==="BREACHED")-Number(a.sla.state==="BREACHED"))).map((t) => <Link className="block rounded border p-3 text-sm" href={`/service-desk/${t.id}?client=${t.clientId}`} key={t.id}>{t.subject} · {t.clientLabel} · {t.priority ?? "Untriaged"} · {t.engineerLabel ?? "Unassigned"} · {t.sla.state}</Link>)}</div> : <p>No open tickets in this scope.</p>}<DashboardPreviewInfo total={openTickets.length} href={`/service-desk?open=1${scope.clientId ? `&client=${scope.clientId}` : ""}`} /></Section>
    <Section title={`Open opportunities (${opportunities.length})`}>{opportunities.length ? <div className="space-y-2">{dashboardPreview(opportunities).map((p) => <Link className="block rounded border p-3 text-sm" href={`/opportunities/quotes/${p.id}`} key={p.id}>{p.name} · {p.clientName} · {p.stage} · {p.commercialSource.toLowerCase()} figures</Link>)}</div> : <p>No open opportunities in this scope.</p>}<DashboardPreviewInfo total={opportunities.length} href={drill+"&records=all"} /></Section>
    <SectionFunctions title="Account management" scope={scope} />
  </div>;
}
