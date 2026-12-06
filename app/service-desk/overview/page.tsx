import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { DashboardScope, SectionFunctions } from "@/components/workspace/section-dashboard";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { deskDashboardMetrics, deskResponseWork } from "@/lib/section-dashboard-metrics";
import { listServiceTickets } from "@/lib/service-desk.server";
import { ticketRouteLabel } from "@/lib/service-desk";
import { prisma } from "@/lib/prisma";
import { LiveTicketQueue } from "@/components/workspace/live-ticket-clocks";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { deskVisuals } from "@/lib/dashboard-visuals";
export default async function ServiceDeskDashboard({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const query=await searchParams, scope=await getSectionDashboardScope(query.client);
  const [all, problems]=await Promise.all([listServiceTickets(scope.clientId??undefined),prisma.serviceProblem.count({where:{clientId:{in:scope.clientIds}}})]);
  const tickets=all.filter(t=>scope.clientIds.includes(t.clientId)), m=deskDashboardMetrics(tickets);
  const suffix=scope.clientId ? `&client=${scope.clientId}` : "";
  const work = deskResponseWork(tickets);
  return <div className="space-y-6"><PageHeader title="Service Desk dashboard" eyebrow={scope.label} accent="cyan" description="Actual support queues, engineer workload and authoritative first human response SLA. Email intake/replies and Acronis/Defender/CyberSmart alerts remain not connected." /><DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><MetricCard label="Open tickets" value={m.open.length} /><MetricCard label="Assigned / awaiting response" value={work.assigned.length} detail="Includes paused and not-started clocks" /><MetricCard label="Current overdue responses" value={m.currentOverdue} tone="danger" /><MetricCard label="Current overdue INTERNAL resolution" value={m.open.filter(t=>t.resolution?.state==="BREACHED").length} tone="warning" /><MetricCard label="Unassigned tickets" value={m.unassigned} /></div>
    <Section title="Assigned work / live clocks" description="Response is the customer SLA; resolution is INTERNAL only. Clocks pause outside staffed hours, not when assigned."><LiveTicketQueue dashboard key={tickets[0]?.calculatedAt} initialTickets={m.open} query={`open=1${suffix}`} /></Section>
    <DashboardVisuals charts={deskVisuals(tickets).slice(0,2)} />
    <details><summary className="cursor-pointer text-sm font-semibold">Response / INTERNAL resolution outcomes, including history</summary><div className="mt-3"><DashboardVisuals charts={deskVisuals(tickets).slice(2)} /></div></details>
    <Section title="Queue shortcuts"><details><summary className="cursor-pointer text-sm">Open full queues · {m.missed} missed response SLAs (current / history) · {problems} Problem groups</summary><div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">{Object.entries(m.routes).map(([route,count])=><Link key={route} href={`/service-desk?route=${route}&open=1${suffix}`} className="rounded border p-3 text-sm"><p>{ticketRouteLabel(route)}</p><p className="text-2xl font-bold">{count}</p></Link>)}<Link className="rounded border p-3 text-sm" href={`/service-desk?missed=1${suffix}`}>Missed SLA <p className="text-2xl font-bold">{m.missed}</p></Link></div></details></Section>
    <Section title="Engineer workload" description="Actual assigned identity; line and priority remain independent.">{m.workload.length ? <div className="space-y-2">{m.workload.slice(0,5).map(w=><p key={w.key} className="rounded border p-3 text-sm">{w.label} · {w.open} open · {w.overdue} currently overdue</p>)}</div> : <p>No open engineer workload.</p>}<p className="mt-2 text-xs">Showing {Math.min(5,m.workload.length)} of {m.workload.length} assignment groups.</p>{m.workload.length>5&&<details className="mt-2"><summary className="cursor-pointer text-sm">View all {m.workload.length} workload groups</summary>{m.workload.map(w=><p key={w.key} className="p-2 text-sm">{w.label} · {w.open} open · {w.overdue} currently overdue</p>)}</details>}</Section>
    <Section title="SLA / feed coverage"><details><summary className="cursor-pointer text-sm">{m.calendarRequired} clocks need calendar configuration · {tickets.filter(t=>t.resolution?.state==="NOT_RECORDED").length} resolution histories missing · email and alerts not connected</summary><p className="mt-3 text-sm">Response P1 15min / P2 1h / P3 4h / P4 24h; INTERNAL resolution P1 1h / P2 4h / P3 24h / P4 48h. All business hours, Mon-Fri 09:00-17:30 London excluding England/Wales holidays. {tickets.filter(t=>t.resolution?.breachedAt).length} internal resolution breaches/history, separate from response SLA.</p><Link className="mt-3 inline-block underline" href={`/service-desk?resolutionMissed=1${suffix}`}>Missed internal resolution</Link><Link className="ml-3 inline-block underline" href={`/service-desk/alerts${scope.clientId ? `?client=${scope.clientId}` : ""}`}>Alerts: not connected / no live feed</Link></details></Section>
    <SectionFunctions title="Service Desk" scope={scope} />
  </div>;
}
