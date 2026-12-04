"use client";

import * as React from "react";
import Link from "next/link";
import { addMonths, differenceInCalendarDays, format, isBefore, startOfMonth } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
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

const YEAR_WINDOWS = [
  { label: "Next 12 months", offset: 0 },
  { label: "Year 2", offset: 12 },
  { label: "Year 3", offset: 24 },
];

export function RoadmapTimeline({
  projects,
  showClient = false,
}: {
  projects: RoadmapProject[];
  /** Shows each project's client name under its title - used on the cross-client Home page roadmap where the client isn't implied by page context. */
  showClient?: boolean;
}) {
  const [windowIndex, setWindowIndex] = React.useState(0);

  const dated = projects.filter((p) => p.startDate && p.endDate);
  const undated = projects.filter((p) => !p.startDate || !p.endDate);

  function undatedList() {
    if (undated.length === 0) return null;
    return (
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          Awaiting scheduling ({undated.length}) — set a start/end date on these projects to place them on the timeline above.
        </p>
        <div className="space-y-1.5">
          {undated.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-sm hover:bg-muted/60"
            >
              <span className={`size-1.5 rounded-full shrink-0 ${PRIORITY_COLORS[project.priority] ?? "bg-slate-400"}`} />
              <span className="flex-1 min-w-0 truncate">
                <span className="font-medium">{project.name}</span>
                {showClient && project.clientName && (
                  <span className="text-xs text-muted-foreground"> · {project.clientName}</span>
                )}
              </span>
              <span className="text-xs text-muted-foreground shrink-0">
                {project.taskCount > 0 ? `${project.doneCount}/${project.taskCount} tasks` : "No tasks"}
              </span>
              <Badge variant="secondary" className="shrink-0 text-[10px]">
                {PROJECT_STATUS_LABELS[project.status] ?? project.status}
              </Badge>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  if (dated.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground py-6 text-center">
          No projects have both a start and end date yet, so nothing is plotted on the Gantt view below —
          but {projects.length} project{projects.length === 1 ? " is" : "s are"} listed and ready for scheduling.
        </p>
        {undatedList()}
      </div>
    );
  }

  const windowStart = startOfMonth(addMonths(new Date(), YEAR_WINDOWS[windowIndex].offset));
  const windowEnd = addMonths(windowStart, 12);
  const totalDays = differenceInCalendarDays(windowEnd, windowStart);

  const visible = dated.filter((p) => {
    const start = new Date(p.startDate as string);
    const end = new Date(p.endDate as string);
    return end >= windowStart && start <= windowEnd;
  });

  function leftPercent(date: Date) {
    const clamped = date < windowStart ? windowStart : date > windowEnd ? windowEnd : date;
    return (differenceInCalendarDays(clamped, windowStart) / totalDays) * 100;
  }
  function widthPercent(start: Date, end: Date) {
    const clampedStart = start < windowStart ? windowStart : start;
    const clampedEnd = end > windowEnd ? windowEnd : end;
    return Math.max((differenceInCalendarDays(clampedEnd, clampedStart) / totalDays) * 100, 1.5);
  }

  const monthTicks = Array.from({ length: 12 }, (_, i) => addMonths(windowStart, i));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {YEAR_WINDOWS.map((w, i) => (
          <Button
            key={w.label}
            size="sm"
            variant={windowIndex === i ? "default" : "outline"}
            onClick={() => setWindowIndex(i)}
          >
            {w.label}
          </Button>
        ))}
      </div>
      <div className="flex text-[10px] text-muted-foreground border-b pb-1">
        {monthTicks.map((m) => (
          <span key={m.toISOString()} className="flex-1 text-center truncate">
            {format(m, "MMM yy")}
          </span>
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground py-12 text-center">
          No projects fall within {YEAR_WINDOWS[windowIndex].label.toLowerCase()}.
        </p>
      ) : (
        <div className="space-y-3">
          {visible.map((project) => {
            const start = new Date(project.startDate as string);
            const end = new Date(project.endDate as string);
            const progress = project.taskCount > 0 ? project.doneCount / project.taskCount : 0;
            const isOverdue = project.status !== "COMPLETE" && isBefore(end, new Date());
            const isCritical = project.priority === "CRITICAL" || isOverdue;
            return (
              <div
                key={project.id}
                className={`flex items-center gap-3 rounded-md ${
                  isCritical ? "border border-red-500/60 bg-red-500/5 p-2 -mx-2" : ""
                }`}
              >
                <Link
                  href={`/projects/${project.id}`}
                  className="w-48 shrink-0 text-sm font-medium truncate hover:underline flex items-center gap-1"
                  title={project.name}
                >
                  {isCritical && (
                    <AlertTriangle className="size-3.5 text-red-500 shrink-0" aria-label={isOverdue ? "Overdue" : "Critical priority"} />
                  )}
                  <span className="min-w-0 truncate">
                    <span className="truncate">{project.name}</span>
                    {showClient && project.clientName && (
                      <span className="block text-[10px] font-normal text-muted-foreground truncate">
                        {project.clientName}
                      </span>
                    )}
                  </span>
                </Link>
                <div className="relative flex-1 h-6 rounded bg-muted">
                  <div
                    className={`absolute top-0.5 h-5 rounded ${PRIORITY_COLORS[project.priority] ?? "bg-slate-400"} opacity-80 ${
                      isCritical ? "ring-2 ring-red-500" : ""
                    }`}
                    style={{
                      left: `${leftPercent(start)}%`,
                      width: `${widthPercent(start, end)}%`,
                    }}
                    title={`${format(start, "dd MMM yyyy")} → ${format(end, "dd MMM yyyy")}${isOverdue ? " (overdue)" : ""}`}
                  >
                    <div
                      className="h-full rounded bg-black/25"
                      style={{ width: `${progress * 100}%` }}
                    />
                  </div>
                </div>
                <Badge
                  variant={isCritical ? "destructive" : "secondary"}
                  className="w-28 justify-center shrink-0 text-[10px]"
                >
                  {isOverdue ? "Overdue" : PROJECT_STATUS_LABELS[project.status] ?? project.status}
                </Badge>
              </div>
            );
          })}
        </div>
      )}
      {undatedList()}
    </div>
  );
}
