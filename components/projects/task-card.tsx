"use client";

import { useDraggable } from "@dnd-kit/core";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trash2, CalendarClock } from "lucide-react";
import type { TaskItem } from "@/components/projects/kanban-board";

export function TaskCard({
  task,
  onDelete,
}: {
  task: TaskItem;
  onDelete: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: task,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border bg-card p-3 space-y-1.5 group",
        isDragging && "opacity-50 z-50 shadow-lg"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          {...listeners}
          {...attributes}
          className="cursor-grab active:cursor-grabbing flex-1 min-w-0"
        >
          <p className="font-medium text-sm">{task.title}</p>
          {task.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{task.description}</p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="opacity-0 group-hover:opacity-100 shrink-0"
          onClick={() => onDelete(task.id)}
        >
          <Trash2 className="size-3.5 text-destructive" />
        </Button>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {task.sourceCategory && (
          <Badge variant="secondary" className="text-[10px]">
            {task.sourceCategory.replace(/_/g, " ")}
          </Badge>
        )}
        {task.dueDate && (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <CalendarClock className="size-3" /> {format(new Date(task.dueDate), "dd MMM")}
          </span>
        )}
      </div>
    </div>
  );
}
