"use client";

import Link from "next/link";
import { differenceInCalendarDays, format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { PROJECT_STATUS_LABELS } from "@/lib/enums";

export interface RoadmapProject {
  id: string;
  name: string;
  status: string;
  priority: string;
  clientName: string | null;
  startDate: string | null;
  endDate: string | null;
  taskCount: number;
  doneCount: number;
}

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-500",
  HIGH: "bg-orange-500",
  MEDIUM: "bg-yellow-500",
  LOW: "bg-green-500",
};

export function RoadmapTimeline({ projects }: { projects: RoadmapProject[] }) {
  const dated = projects.filter((p) => p.startDate && p.endDate);

  if (dated.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-12 text-center">
        No projects have both a start and end date yet. Set dates on a project to see it on the
        roadmap.
      </p>
    );
  }

  const starts = dated.map((p) => new Date(p.startDate as string));
  const ends = dated.map((p) => new Date(p.endDate as string));
  const minDate = new Date(Math.min(...starts.map((d) => d.getTime())));
  const maxDate = new Date(Math.max(...ends.map((d) => d.getTime())));
  const totalDays = Math.max(differenceInCalendarDays(maxDate, minDate), 1);

  function leftPercent(date: Date) {
    return (differenceInCalendarDays(date, minDate) / totalDays) * 100;
  }
  function widthPercent(start: Date, end: Date) {
    return Math.max((differenceInCalendarDays(end, start) / totalDays) * 100, 1.5);
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{format(minDate, "dd MMM yyyy")}</span>
        <span>{format(maxDate, "dd MMM yyyy")}</span>
      </div>
      <div className="space-y-3">
        {dated.map((project) => {
          const start = new Date(project.startDate as string);
          const end = new Date(project.endDate as string);
          const progress = project.taskCount > 0 ? project.doneCount / project.taskCount : 0;
          return (
            <div key={project.id} className="flex items-center gap-3">
              <Link
                href={`/projects/${project.id}`}
                className="w-48 shrink-0 text-sm font-medium truncate hover:underline"
                title={project.name}
              >
                {project.name}
              </Link>
              <div className="relative flex-1 h-6 rounded bg-muted">
                <div
                  className={`absolute top-0.5 h-5 rounded ${PRIORITY_COLORS[project.priority] ?? "bg-slate-400"} opacity-80`}
                  style={{
                    left: `${leftPercent(start)}%`,
                    width: `${widthPercent(start, end)}%`,
                  }}
                  title={`${format(start, "dd MMM yyyy")} → ${format(end, "dd MMM yyyy")}`}
                >
                  <div
                    className="h-full rounded bg-black/25"
                    style={{ width: `${progress * 100}%` }}
                  />
                </div>
              </div>
              <Badge variant="secondary" className="w-28 justify-center shrink-0 text-[10px]">
                {PROJECT_STATUS_LABELS[project.status] ?? project.status}
              </Badge>
            </div>
          );
        })}
      </div>
    </div>
  );
}
