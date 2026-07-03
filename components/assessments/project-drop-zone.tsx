"use client";

import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { PROJECT_PRIORITY_LABELS, PROJECT_STATUS_LABELS } from "@/lib/enums";

export interface ProjectOption {
  id: string;
  name: string;
  priority: string;
  status: string;
  taskCount: number;
}

export function ProjectDropZone({ project }: { project: ProjectOption }) {
  const { setNodeRef, isOver } = useDroppable({ id: `project:${project.id}` });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "rounded-lg border-2 border-dashed p-3 space-y-1 transition-colors",
        isOver ? "border-primary bg-primary/5" : "border-border"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-sm truncate">{project.name}</span>
        <Badge variant="outline" className="text-[10px] shrink-0">
          {PROJECT_PRIORITY_LABELS[project.priority] ?? project.priority}
        </Badge>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>{PROJECT_STATUS_LABELS[project.status] ?? project.status}</span>
        <span>&middot;</span>
        <span>{project.taskCount} task(s)</span>
      </div>
      {isOver && <p className="text-xs text-primary">Drop to add as a task</p>}
    </div>
  );
}
