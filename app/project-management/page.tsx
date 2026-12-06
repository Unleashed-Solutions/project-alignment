import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { DashboardScope, DashboardPreviewInfo, SectionFunctions } from "@/components/workspace/section-dashboard";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { getDashboardProjects, getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { projectDashboardMetrics } from "@/lib/section-dashboard-metrics";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { projectVisuals } from "@/lib/dashboard-visuals";
export default async function ProjectManagementPage({ searchParams }: { searchParams: Promise<{ view?: string; client?: string; records?: string }> }) {
  const {view,client,records}=await searchParams,scope=await getSectionDashboardScope(client);
  const all=await getDashboardProjects(scope),m=projectDashboardMetrics(all),projects=all.filter(p=>view!=="live"||p.status==="ACTIVE");
  const full = records === "all", overviewUrl = `/project-management?client=${scope.clientId ?? "all"}&view=${encodeURIComponent(view ?? "")}`;
  const preview = dashboardPreview(full ? projects : [...projects].sort((a,b)=>Number(b.status==="ON_HOLD")-Number(a.status==="ON_HOLD")||Number(["CRITICAL","HIGH"].includes(b.priority))-Number(["CRITICAL","HIGH"].includes(a.priority))), full);
  const actualsLink = <Section title="Delivered profitability" description="Manual actual cost/revenue snapshots, separate from planned task hours and official quote figures."><Link className="text-sm underline" href={`/project-management/profitability?client=${scope.clientId ?? "all"}`}>Open scoped project actuals and comparable quoted baselines</Link></Section>;
  return <div className="space-y-6"><PageHeader title="Project management dashboard" eyebrow={scope.label} accent="purple" description="Delivery status, assignment and planned hours. On-hold projects, then recorded critical/high priorities appear first in the preview." />
    <DashboardScope scope={scope} hidden={{view:view??""}} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="Active delivery projects" value={m.active} detail={`${m.planned} planned · ${m.onHold} on hold · ${m.complete} complete`} /><MetricCard label="Project tasks" value={m.tasks} detail={`${m.done} done · ${m.inProgress} in progress`} /><MetricCard label="Unassigned open tasks" value={m.unassigned} /><MetricCard label="Known planned hours" value={m.knownHours} detail={`${m.unknownHours} estimates unknown; not actual timesheets`} /></div>
    <DashboardVisuals charts={projectVisuals(projects)} />
    <form className="flex flex-wrap gap-3"><select aria-label="Project view" name="view" defaultValue={view ?? ""} className="rounded border bg-background p-2"><option value="">All projects</option><option value="live">Live delivery / Active</option></select><input type="hidden" name="client" value={scope.clientId??"all"} /><button type="submit" className="rounded border px-3">Filter projects</button></form>
    <Section title={`${full ? "Select a project" : "Delivery attention preview"} (${projects.length})`} actions={<Link href="/reports?section=PROJECT_MANAGEMENT" className="text-sm underline">Project reports</Link>}>
      {projects.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Project / account", "Delivery status", "Tasks", "Open existing view"].map((h) => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{preview.map((p) => <tr className="border-t" key={p.id}><td className="p-2 font-semibold">{p.name}<p className="font-normal">{p.parentAccount?.name ?? p.client?.name ?? "Unassigned"}{p.parentAccount ? " · Parent" : " · Client"}</p></td><td className="p-2">{p.status.replaceAll("_"," ")}</td><td className="p-2">{p.tasks.length}</td><td className="space-x-3 p-2"><Link href={`/projects/${p.id}?tab=kanban`} className="underline">Kanban board</Link><Link href={`/projects/${p.id}?tab=timeline`} className="underline">Timeline</Link><Link href={`/projects/${p.id}`} className="underline">Project / pricing</Link></td></tr>)}</tbody></table></div> : <p className="text-sm">No projects match this view.</p>}
      <DashboardPreviewInfo total={projects.length} full={full} href={overviewUrl+(full ? "" : "&records=all")} />
    </Section>{actualsLink}<SectionFunctions title="Project management" scope={scope} /></div>;
}
