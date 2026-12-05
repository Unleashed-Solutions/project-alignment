import {
  DashboardLinkCard,
  EmptyFocusedDashboard,
  FocusedDashboardShell,
  InsightList,
  MetricCard,
} from "@/components/dashboard/focused-dashboard";
import { LiveProjectsCard } from "@/components/dashboard/live-projects-card";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { getBudgetReport } from "@/lib/budget-report";
import { getFocusedDashboardScope } from "@/lib/focused-dashboard-scope";
import { prisma } from "@/lib/prisma";

const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export default async function StrategicPlanningDashboardPage() {
  const scope = await getFocusedDashboardScope();
  if (!scope) {
    return <EmptyFocusedDashboard title="Strategic Planning" message="Select a client or site to review projects, budgets, and roadmap planning." />;
  }

  const [projects, budget] = await Promise.all([
    prisma.project.findMany({
      where: scope.where,
      include: { site: true, tasks: true },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    getBudgetReport(scope.client.id, scope.siteId),
  ]);
  const taskCount = projects.reduce((sum, project) => sum + project.tasks.length, 0);
  const doneCount = projects.reduce((sum, project) => sum + project.tasks.filter((task) => task.status === "DONE").length, 0);
  const highPriorityCount = projects.filter((project) => project.priority === "CRITICAL" || project.priority === "HIGH").length;
  const liveProjects = projects
    .filter((project) => project.status === "ACTIVE" || project.status === "PLANNED")
    .map((project) => ({
      id: project.id,
      name: project.name,
      status: project.status,
      priority: project.priority,
      startDate: project.startDate ? project.startDate.toISOString() : null,
      endDate: project.endDate ? project.endDate.toISOString() : null,
      siteName: project.site?.name ?? null,
      taskCount: project.tasks.length,
      doneCount: project.tasks.filter((task) => task.status === "DONE").length,
    }));
  const roadmapProjects = projects.map((project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    priority: project.priority,
    clientName: scope.client.name,
    startDate: project.startDate ? project.startDate.toISOString() : null,
    endDate: project.endDate ? project.endDate.toISOString() : null,
    taskCount: project.tasks.length,
    doneCount: project.tasks.filter((task) => task.status === "DONE").length,
  }));

  return (
    <FocusedDashboardShell
      title="Strategic Planning"
      scopeName={scope.scopeName}
      description="Focused dashboard combining live projects, flagged-item budgeting, and the roadmap view so strategic remediation work can be reported together."
    >
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard label="Projects" value={projects.length.toLocaleString("en-GB")} detail={`${highPriorityCount.toLocaleString("en-GB")} critical/high priority`} tone={highPriorityCount > 0 ? "warning" : "info"} />
        <MetricCard label="Project tasks" value={taskCount.toLocaleString("en-GB")} detail={`${doneCount.toLocaleString("en-GB")} completed`} tone="info" />
        <MetricCard label="Flagged budget" value={money.format(budget.totals.oneOff)} detail={`${budget.flaggedItemCount.toLocaleString("en-GB")} flagged items priced or listed`} tone="danger" />
        <MetricCard label="Monthly impact" value={`${money.format(budget.totals.monthly)}/mo`} detail={`${money.format(budget.totals.yearOne)} year-one view`} tone="warning" />
      </div>

      <LiveProjectsCard projects={liveProjects} />

      <div className="rounded-lg border bg-card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-medium">Roadmap - high level</h2>
        </div>
        <RoadmapTimeline projects={roadmapProjects} />
      </div>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold">Flagged budget by area</h2>
            <p className="mt-1 text-xs text-muted-foreground">Same flagged-only scope as the budget report, grouped by remediation area.</p>
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {budget.areaBudgets.map((area) => (
            <div key={area.key} className="rounded-2xl border bg-background/70 p-4">
              <p className="text-sm font-semibold">{area.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{area.flaggedCount.toLocaleString("en-GB")} flagged item(s)</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="font-semibold tabular-nums">{money.format(area.totals.oneOff)}</p>
                  <p className="text-[11px] text-muted-foreground">one-off</p>
                </div>
                <div>
                  <p className="font-semibold tabular-nums">{money.format(area.totals.monthly)}</p>
                  <p className="text-[11px] text-muted-foreground">monthly</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <DashboardLinkCard
          href="/projects"
          title="Projects"
          description="Manage live remediation projects, Kanban tasks, notes, priorities, and project-specific exports."
          meta={`${projects.length.toLocaleString("en-GB")} projects · ${taskCount.toLocaleString("en-GB")} tasks`}
        />
        <DashboardLinkCard
          href="/budget-report"
          title="Flagged Items Budget"
          description="Review budget estimates for flagged data infrastructure, network, cyber controls, and client compute items only."
          meta={`${money.format(budget.totals.oneOff)} one-off · ${money.format(budget.totals.monthly)}/mo`}
        />
        <DashboardLinkCard
          href="/roadmap"
          title="Roadmap"
          description="View active projects and remediation workstreams across the timeline."
          meta={`${highPriorityCount.toLocaleString("en-GB")} critical/high priority projects`}
        />
      </section>

      <InsightList
        title="Priority project workstreams"
        empty="No projects have been created yet."
        items={projects.slice(0, 8).map((project) => ({
          id: project.id,
          title: project.name,
          detail: project.description ?? `${project.tasks.length} task(s) in scope`,
          badge: project.priority,
        }))}
      />
    </FocusedDashboardShell>
  );
}
