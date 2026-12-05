import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ClipboardList } from "lucide-react";
import { PROJECT_STATUS_LABELS } from "@/lib/enums";
import type { RecentProjectSummary } from "@/lib/home-overview";

const PRIORITY_BORDER: Record<string, string> = {
  CRITICAL: "border-l-red-500",
  HIGH: "border-l-orange-500",
  MEDIUM: "border-l-yellow-500",
  LOW: "border-l-green-500",
};

/** CEO home page widget: recently created projects across every client, with client name attached. */
export function RecentProjectsList({ projects }: { projects: RecentProjectSummary[] }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium flex items-center gap-1.5">
          <ClipboardList className="size-4 text-primary" /> All Projects
        </h2>
        <span className="text-xs text-muted-foreground">Most recent</span>
      </div>
      {projects.length === 0 ? (
        <p className="text-sm text-muted-foreground">No projects created yet.</p>
      ) : (
        <div className="space-y-2">
          {projects.map((p) => {
            const progress = p.taskCount > 0 ? Math.round((p.doneCount / p.taskCount) * 100) : 0;
            return (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className={`block rounded-md border border-l-4 ${PRIORITY_BORDER[p.priority] ?? "border-l-slate-400"} bg-background p-2.5 hover:bg-accent/50 transition-colors`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium truncate">{p.name}</span>
                  <Badge variant="secondary" className="text-[10px] shrink-0">
                    {PROJECT_STATUS_LABELS[p.status] ?? p.status}
                  </Badge>
                </div>
                <p className="text-[11px] text-muted-foreground truncate">
                  {p.clientName ?? "Unassigned"} · {p.doneCount}/{p.taskCount} tasks · {progress}%
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
