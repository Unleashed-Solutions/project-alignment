import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { DashboardScope, DashboardPreviewInfo, SectionFunctions } from "@/components/workspace/section-dashboard";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { getClientServiceStates } from "@/lib/client-services.server";
import { computeCoverage, flaggedCounts } from "@/lib/accounts";
import { prisma } from "@/lib/prisma";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { visualCounts, topVisualRows } from "@/lib/dashboard-visuals";
import { SERVICES } from "@/lib/platform-constants";
export default async function SalesMappingDashboard({ searchParams }: { searchParams: Promise<{ client?: string; records?: string }> }) {
  const query = await searchParams, scope = await getSectionDashboardScope(query.client);
  const [states, flags, controlCount] = await Promise.all([getClientServiceStates(scope.clientIds), flaggedCounts(scope.clientIds), prisma.cyberControl.count({ where: { clientId: { in: scope.clientIds } } })]);
  const rows = scope.clients.filter((c)=>scope.clientIds.includes(c.id)).map((c)=>({client:c,coverage:computeCoverage(states.get(c.id) ?? []),services:states.get(c.id) ?? [], flags:flags.get(c.id) ?? 0}));
  const full = query.records === "all";
  const preview = dashboardPreview(full ? rows : [...rows].sort((a,b)=>b.flags-a.flags), full);
  return <div className="space-y-6"><PageHeader title="Sales mapping dashboard" eyebrow={scope.label} accent="purple" description="Actual CTO / CISO workshop status, assessment flags and recorded product controls. Completion means recorded work / answers, not certification. No new assessment or vendor feed is generated." /><DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="CTO workshops complete" value={rows.reduce((s,r)=>s+r.coverage.ctoDone,0)} detail={`of ${rows.reduce((s,r)=>s+r.coverage.ctoTotal,0)} Client workshop slots`} /><MetricCard label="CISO workshops complete" value={rows.reduce((s,r)=>s+r.coverage.cisoDone,0)} detail={`of ${rows.reduce((s,r)=>s+r.coverage.cisoTotal,0)} Client workshop slots`} /><MetricCard label="Flagged inventory findings" value={rows.reduce((s,r)=>s+r.flags,0)} tone="warning" /><MetricCard label="Recorded cyber / product controls" value={controlCount} detail="Existing records; not live alerts" /></div>
    <DashboardVisuals charts={[{ title: "Workshop capture status", note: "Each CTO/CISO Client-workshop slot appears once. COMPLETE is captured work, not certification.", kind: "donut", rows: visualCounts(rows.flatMap(row => SERVICES.filter(service => ["FRACTIONAL_CTO", "FRACTIONAL_CISO"].includes(service.category)).map(service => row.services.find(item => item.serviceKey === service.key)?.status ?? "UNKNOWN"))) }, { title: "Recorded assessment / inventory flags", note: "Current scoped findings; no invented risk trend.", rows: topVisualRows(rows.map(row => ({ label: row.client.name, value: row.flags }))) }]} />
    <Section title={full ? "Workshop / assessment coverage by Client" : "Assessment attention preview"} description="Largest recorded flag counts first; incomplete / unknown workshop slots are not treated as complete.">{rows.length ? <div className="space-y-3">{preview.map((r)=><div className="rounded border p-3 text-sm" key={r.client.id}><Link className="font-semibold underline" href={`/account-management?client=${r.client.id}`}>{r.client.name}</Link><p>CTO {r.coverage.ctoDone}/{r.coverage.ctoTotal} complete · CISO {r.coverage.cisoDone}/{r.coverage.cisoTotal} complete · {r.flags} flagged items</p><p>{r.coverage.ctoActive+r.coverage.cisoActive} planned / active workshops.</p></div>)}</div> : <p>No Client assessment coverage available.</p>}<DashboardPreviewInfo total={rows.length} full={full} href={`/sales-mapping?client=${scope.clientId ?? "all"}${full ? "" : "&records=all"}`} /></Section><SectionFunctions title="Sales mapping" scope={scope} /></div>;
}
