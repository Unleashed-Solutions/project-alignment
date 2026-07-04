"use client";

import * as React from "react";
import Link from "next/link";
import { addMonths, differenceInCalendarDays, format, startOfMonth } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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

export function RoadmapTimeline({ projects }: { projects: RoadmapProject[] }) {
  const [windowIndex, setWindowIndex] = React.useState(0);

  const dated = projects.filter((p) => p.startDate && p.endDate);

  if (dated.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-12 text-center">
        No projects have both a start and end date yet. Set dates on a project to see it on the
        roadmap.
      </p>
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
      )}
    </div>
  );
}
