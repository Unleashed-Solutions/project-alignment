"use client";

import { differenceInCalendarDays, format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { TASK_STATUS_LABELS } from "@/lib/enums";
import type { TaskItem } from "@/components/projects/kanban-board";

const STATUS_COLORS: Record<string, string> = {
  TODO: "bg-slate-400",
  IN_PROGRESS: "bg-blue-500",
  DONE: "bg-green-500",
};

export function ProjectTimeline({
  tasks,
  projectStart,
  projectEnd,
}: {
  tasks: TaskItem[];
  projectStart: string | null;
  projectEnd: string | null;
}) {
  const dated = tasks.filter((t) => t.dueDate);
  const allDates = [
    ...(projectStart ? [new Date(projectStart)] : []),
    ...(projectEnd ? [new Date(projectEnd)] : []),
    ...dated.map((t) => new Date(t.dueDate as string)),
  ];

  if (allDates.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        No dated tasks yet. Add due dates to tasks to see them on the timeline.
      </p>
    );
  }

  const minDate = new Date(Math.min(...allDates.map((d) => d.getTime())));
  const maxDate = new Date(Math.max(...allDates.map((d) => d.getTime())));
  const totalDays = Math.max(differenceInCalendarDays(maxDate, minDate), 1);

  function positionPercent(date: Date) {
    return (differenceInCalendarDays(date, minDate) / totalDays) * 100;
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{format(minDate, "dd MMM yyyy")}</span>
        <span>{format(maxDate, "dd MMM yyyy")}</span>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => (
          <div key={task.id} className="flex items-center gap-3">
            <span className="w-40 shrink-0 text-sm truncate" title={task.title}>
              {task.title}
            </span>
            <div className="relative flex-1 h-6 rounded bg-muted">
              {task.dueDate && (
                <div
                  className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-3 rounded-full ${
                    STATUS_COLORS[task.status] ?? "bg-slate-400"
                  }`}
                  style={{ left: `${positionPercent(new Date(task.dueDate))}%` }}
                  title={`${task.title} — due ${format(new Date(task.dueDate), "dd MMM yyyy")}`}
                />
              )}
            </div>
            <Badge variant="secondary" className="w-24 justify-center shrink-0 text-[10px]">
              {TASK_STATUS_LABELS[task.status] ?? task.status}
            </Badge>
          </div>
        ))}
      </div>
    </div>
  );
}
