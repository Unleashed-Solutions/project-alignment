import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ChevronDown } from "lucide-react";
import { PROJECT_STATUS_LABELS } from "@/lib/enums";

export interface LiveProjectSummary {
  id: string;
  name: string;
  status: string;
  priority: string;
  startDate: string | null;
  endDate: string | null;
  siteName: string | null;
  taskCount: number;
  doneCount: number;
}

const PRIORITY_BORDER: Record<string, string> = {
  CRITICAL: "border-l-red-500",
  HIGH: "border-l-orange-500",
  MEDIUM: "border-l-yellow-500",
  LOW: "border-l-green-500",
};

function ProjectTile({ project }: { project: LiveProjectSummary }) {
  const progress = project.taskCount > 0 ? Math.round((project.doneCount / project.taskCount) * 100) : 0;
  const isOverdue = project.status !== "COMPLETE" && !!project.endDate && new Date(project.endDate) < new Date();
  const isCritical = project.priority === "CRITICAL" || isOverdue;

  return (
    <Link
      href={`/projects/${project.id}`}
      className={`rounded-2xl border border-l-4 p-4 transition-all duration-200 hover:-translate-y-0.5 ${
        isCritical ? "border-red-500 ring-1 ring-red-500/40 bg-red-500/5" : PRIORITY_BORDER[project.priority] ?? "border-l-slate-400"
      } bg-background/75 hover:bg-accent/50`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1 text-sm font-medium truncate">
          {isCritical && <AlertTriangle className="size-3.5 text-red-500 shrink-0" />}
          <span className="truncate">{project.name}</span>
        </span>
        <Badge variant={isOverdue ? "destructive" : "secondary"} className="text-[10px] shrink-0">
          {isOverdue ? "Overdue" : PROJECT_STATUS_LABELS[project.status] ?? project.status}
        </Badge>
      </div>
      <div className="mb-1.5 h-2 rounded-full bg-muted overflow-hidden">
        <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
      </div>
      <p className="text-[11px] text-muted-foreground">
        {project.doneCount}/{project.taskCount} tasks complete · {progress}%
      </p>
    </Link>
  );
}

/** Compact list of active/planned projects for the current client, shown on the dashboard. */
export function LiveProjectsCard({ projects }: { projects: LiveProjectSummary[] }) {
  const groupedProjects = projects.reduce<Array<{ siteName: string; projects: LiveProjectSummary[] }>>((groups, project) => {
    const siteName = project.siteName ?? "Client-level projects";
    const existing = groups.find((group) => group.siteName === siteName);
    if (existing) {
      existing.projects.push(project);
    } else {
      groups.push({ siteName, projects: [project] });
    }
    return groups;
  }, []);
  const showSiteGroups = groupedProjects.length > 1 || projects.some((project) => project.siteName);

  return (
    <div className="section-card p-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Live projects</h2>
          <p className="mt-1 text-xs text-muted-foreground">Delivery workstreams already in motion for this client.</p>
        </div>
        <Link href="/projects" className="text-xs text-primary hover:underline">
          View all projects →
        </Link>
      </div>
      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No active projects yet. Add flagged items to a project to get started.
        </p>
      ) : (
        showSiteGroups ? (
          <div className="space-y-2">
            {groupedProjects.map((group, index) => (
              <details key={group.siteName} className="group rounded-2xl border bg-background/60" open={index === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <h3 className="text-sm font-semibold">{group.siteName}</h3>
                    <p className="text-xs text-muted-foreground">
                      {group.projects.length} active/planned project{group.projects.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="grid gap-3 border-t p-3 sm:grid-cols-2 lg:grid-cols-3">
                  {group.projects.map((project) => (
                    <ProjectTile key={project.id} project={project} />
                  ))}
                </div>
              </details>
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectTile key={project.id} project={project} />
            ))}
          </div>
        )
      )}
    </div>
  );
}
