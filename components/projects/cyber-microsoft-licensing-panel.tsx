"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { TaskItem } from "@/components/projects/kanban-board";

export function CyberMicrosoftLicensingPanel({ tasks }: { tasks: TaskItem[] }) {
  const router = useRouter();
  const [savingTaskId, setSavingTaskId] = React.useState<string | null>(null);
  const cyberTasks = tasks.filter((task) => task.sourceCategory === "CYBER" && task.sourceItemId);

  if (cyberTasks.length === 0) return null;

  async function markTask(task: TaskItem, useExistingMicrosoftLicensing: boolean) {
    setSavingTaskId(task.id);
    try {
      const response = await fetch(`/api/tasks/${task.id}/microsoft-licensing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useExistingMicrosoftLicensing }),
      });
      if (!response.ok) throw new Error("Failed to update Microsoft licensing decision");
      toast.success(
        useExistingMicrosoftLicensing
          ? "Moved to existing Microsoft licensing"
          : "Kept in Cyber Control Project"
      );
      router.refresh();
    } catch {
      toast.error("Failed to update Microsoft licensing decision");
    } finally {
      setSavingTaskId(null);
    }
  }

  return (
    <section className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Do you plan to use your incumbent Microsoft licensing to complete this task?</h2>
          <p className="mt-1 text-xs opacity-80">
            Mark <strong>Yes</strong> for Cyber Control findings that will be covered by existing Microsoft licensing. They will be removed from this project and shown separately on the dashboard.
          </p>
        </div>
        <Badge variant="secondary">{cyberTasks.length} Cyber item{cyberTasks.length === 1 ? "" : "s"}</Badge>
      </div>
      <div className="mt-3 divide-y rounded-md border bg-background/70">
        {cyberTasks.map((task) => (
          <div key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{task.title}</p>
              {task.description && <p className="line-clamp-1 text-xs text-muted-foreground">{task.description}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={savingTaskId === task.id}
                onClick={() => markTask(task, false)}
              >
                No
              </Button>
              <Button
                size="sm"
                disabled={savingTaskId === task.id}
                onClick={() => markTask(task, true)}
              >
                Yes - use MS licensing
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
