"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { toast } from "sonner";
import { KanbanColumn } from "@/components/projects/kanban-column";
import { AddTaskDialog } from "@/components/projects/add-task-dialog";
import { TASK_STATUS_OPTIONS } from "@/lib/enums";

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: string;
  dueDate: string | null;
  notes: string | null;
  sourceCategory: string | null;
  oldHardwareCost: number | null;
  oldSoftwareCost: number | null;
  oldMonthlyCost: number | null;
  newHardwareCost: number | null;
  newSoftwareCost: number | null;
  newMonthlyCost: number | null;
  contractStartDate: string | null;
  contractEndDate: string | null;
}

export type TaskCostFields = Pick<
  TaskItem,
  | "oldHardwareCost"
  | "oldSoftwareCost"
  | "oldMonthlyCost"
  | "newHardwareCost"
  | "newSoftwareCost"
  | "newMonthlyCost"
  | "contractStartDate"
  | "contractEndDate"
>;

export function KanbanBoard({
  projectId,
  initialTasks,
}: {
  projectId: string;
  initialTasks: TaskItem[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = React.useState(initialTasks);
  const [prevInitialTasks, setPrevInitialTasks] = React.useState(initialTasks);

  if (initialTasks !== prevInitialTasks) {
    setPrevInitialTasks(initialTasks);
    setTasks(initialTasks);
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const newStatus = String(over.id);
    const task = tasks.find((t) => t.id === active.id);
    if (!task || task.status === newStatus) return;

    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: newStatus } : t)));
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    if (!res.ok) {
      toast.error("Failed to move task");
      router.refresh();
    }
  }

  async function handleDeleteTask(id: string) {
    if (!confirm("Delete this task?")) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete task");
      router.refresh();
    }
  }

  async function handleUpdateCost(id: string, costs: Partial<TaskCostFields>) {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...costs } : t)));
    const res = await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(costs),
    });
    if (!res.ok) {
      toast.error("Failed to update cost");
      router.refresh();
    } else {
      router.refresh();
    }
  }

  async function handleAddTask(values: { title: string; description: string; dueDate: string }) {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId, ...values }),
    });
    if (res.ok) {
      const created = await res.json();
      setTasks((prev) => [...prev, created]);
      toast.success("Task added");
      router.refresh();
    } else {
      toast.error("Failed to add task");
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <AddTaskDialog onCreate={handleAddTask} />
      </div>
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TASK_STATUS_OPTIONS.map((col) => (
            <KanbanColumn
              key={col.value}
              status={col.value}
              label={col.label}
              tasks={tasks.filter((t) => t.status === col.value)}
              onDeleteTask={handleDeleteTask}
              onUpdateCost={handleUpdateCost}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
