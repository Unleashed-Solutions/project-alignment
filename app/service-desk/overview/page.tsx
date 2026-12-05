import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { DashboardScope, SectionFunctions } from "@/components/workspace/section-dashboard";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { deskDashboardMetrics } from "@/lib/section-dashboard-metrics";
import { listServiceTickets } from "@/lib/service-desk.server";
import { ticketRouteLabel } from "@/lib/service-desk";
import { prisma } from "@/lib/prisma";
export default async function ServiceDeskDashboard({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const query=await searchParams, scope=await getSectionDashboardScope(query.client);
  const [all, problems]=await Promise.all([listServiceTickets(scope.clientId??undefined),prisma.serviceProblem.count({where:{clientId:{in:scope.clientIds}}})]);
  const tickets=all.filter(t=>scope.clientIds.includes(t.clientId)), m=deskDashboardMetrics(tickets);
  const suffix=scope.clientId ? `&client=${scope.clientId}` : "";
  return <div className="space-y-6"><PageHeader title="Service Desk dashboard" eyebrow={scope.label} accent="cyan" description="Actual support queues, engineer workload and authoritative first human response SLA. Email intake/replies and Acronis/Defender/CyberSmart alerts remain not connected." /><DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><MetricCard label="Open tickets" value={m.open.length} /><MetricCard label="Current overdue responses" value={m.currentOverdue} tone="danger" /><MetricCard label="Missed SLA (current / history)" value={m.missed} detail="Includes retained late completed responses" tone="warning" /><MetricCard label="Unassigned engineers" value={m.unassigned} /><MetricCard label="Problem groups" value={problems} /></div>
    <Section title="Routing queues"><div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(m.routes).map(([route,count])=><Link key={route} href={`/service-desk?route=${route}&open=1${suffix}`} className="rounded border p-3 text-sm"><p>{ticketRouteLabel(route)}</p><p className="text-2xl font-bold">{count}</p></Link>)}<Link className="rounded border p-3 text-sm" href={`/service-desk?missed=1${suffix}`}>Missed SLA <p className="text-2xl font-bold">{m.missed}</p></Link></div></Section>
    <Section title="Engineer workload" description="Open tickets, grouped by the actual assigned display identity; line and priority remain independent.">{m.workload.length ? <div className="space-y-2">{m.workload.map(w=><p key={w.key} className="rounded border p-3 text-sm">{w.label} · {w.open} open · {w.overdue} currently overdue</p>)}</div> : <p>No open engineer workload.</p>}</Section>
    <Section title="SLA / feed coverage"><p className="text-sm">{m.calendarRequired} open tickets require calendar configuration. P1 15min, P2 1h, P3 4h, P4 24 business hours, Mon-Fri 09:00-17:30 Europe/London excluding England/Wales holidays. Same server calculation as ticket queues, no resolution clock.</p><Link className="mt-3 inline-block underline" href={`/service-desk/alerts${scope.clientId ? `?client=${scope.clientId}` : ""}`}>Alerts: not connected / no live feed</Link></Section>
    <SectionFunctions title="Service Desk" scope={scope} />
  </div>;
}
