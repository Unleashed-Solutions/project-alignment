"use client";

import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { TaskCard } from "@/components/projects/task-card";
import type { TaskItem, TaskCostFields } from "@/components/projects/kanban-board";

export function KanbanColumn({
  status,
  label,
  tasks,
  onDeleteTask,
  onUpdateCost,
}: {
  status: string;
  label: string;
  tasks: TaskItem[];
  onDeleteTask: (id: string) => void;
  onUpdateCost: (id: string, costs: Partial<TaskCostFields>) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex flex-col rounded-lg border bg-muted/30 min-h-[400px] transition-colors",
        isOver && "bg-primary/5 border-primary"
      )}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b">
        <span className="text-sm font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">{tasks.length}</span>
      </div>
      <div className="flex-1 p-2 space-y-2 overflow-y-auto">
        {tasks.map((task) => (
          <TaskCard
            key={`${task.id}:${task.updatedAt ?? ""}`}
            task={task}
            onDelete={onDeleteTask}
            onUpdateCost={onUpdateCost}
          />
        ))}
        {tasks.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-6">Drop tasks here</p>
        )}
      </div>
    </div>
  );
}
