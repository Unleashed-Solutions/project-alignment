import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { DashboardScope, DashboardPreviewInfo, SectionFunctions } from "@/components/workspace/section-dashboard";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { getDashboardProjects, getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { projectDashboardMetrics } from "@/lib/section-dashboard-metrics";
import { flaggedCounts } from "@/lib/accounts";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { visualCounts } from "@/lib/dashboard-visuals";
export default async function StrategicDashboard({ searchParams }: { searchParams: Promise<{ client?: string; records?: string }> }) {
  const query=await searchParams, scope=await getSectionDashboardScope(query.client);
  const [projects, flags]=await Promise.all([getDashboardProjects(scope),flaggedCounts(scope.clientIds)]), m=projectDashboardMetrics(projects);
  const full = query.records === "all", overviewUrl = `/strategic-planning/overview?client=${scope.clientId ?? "all"}`;
  const flaggedClients = scope.clients.filter(c=>scope.clientIds.includes(c.id)&&(flags.get(c.id)??0)>0).sort((a,b)=>(flags.get(b.id)??0)-(flags.get(a.id)??0));
  const projectRows = full ? projects : [...projects].sort((a,b)=>Number(["CRITICAL","HIGH"].includes(b.priority))-Number(["CRITICAL","HIGH"].includes(a.priority)));
  return <div className="space-y-6"><PageHeader title="Strategic planning dashboard" eyebrow={scope.label} accent="purple" description="Recorded flags, real priorities and project / roadmap coverage. Inventory remediation budgets remain distinct from opportunity sell and contract figures; no benefits or investments are invented." /><DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="Flagged inventory items" value={[...flags.values()].reduce((s,n)=>s+n,0)} tone="warning" /><MetricCard label="Critical / high-priority projects" value={projects.filter(p=>p.priority==="CRITICAL"||p.priority==="HIGH").length} /><MetricCard label="Planned / active projects" value={m.planned+m.active} /><MetricCard label="Projects with roadmap dates" value={m.dated} detail={`${projects.length-m.dated} have no recorded dates`} /></div>
    <DashboardVisuals charts={[{ title: "Project priorities", note: "Recorded priorities of scoped Parent/Client projects. No inferred investment ranking.", rows: visualCounts(projects.map(project => project.priority)) }, { title: "Roadmap date coverage", note: "One project per category; a single date is not a complete scheduled plan.", kind: "donut", rows: visualCounts(projects.map(project => project.startDate && project.endDate ? "Start and end recorded" : project.startDate || project.endDate ? "One date recorded" : "No dates")) }]} />
    <Section title="Recorded findings needing review">{dashboardPreview(flaggedClients, full).map(c=><Link className="mb-2 block rounded border p-3 text-sm" key={c.id} href={`/account-management?client=${c.id}`}>{c.name} · {flags.get(c.id)??0} flagged inventory items</Link>)}{!flaggedClients.length&&<p>No recorded inventory flags; this does not establish complete assurance.</p>}<DashboardPreviewInfo total={flaggedClients.length} full={full} href={overviewUrl+(full ? "" : "&records=all")} /></Section>
    <Section title="Project / roadmap focus" description="Recorded critical/high priorities first in the preview; no invented investment ranking.">{projects.length ? <div className="space-y-2">{dashboardPreview(projectRows, full).map(p=><Link key={p.id} className="block rounded border p-3 text-sm" href={`/projects/${p.id}?tab=timeline`}>{p.name} · {p.priority} · {p.status} · {p.startDate?.toLocaleDateString("en-GB")??"No start date"} → {p.endDate?.toLocaleDateString("en-GB")??"No end date"}</Link>)}</div> : <p>No recorded projects in this scope.</p>}<DashboardPreviewInfo total={projects.length} full={full} href={overviewUrl+(full ? "" : "&records=all")} /></Section>
    <SectionFunctions title="Strategic planning" scope={scope} />
  </div>;
}
