"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KanbanBoard, type TaskItem } from "@/components/projects/kanban-board";
import { ProjectTimeline } from "@/components/projects/project-timeline";
import {
  PROJECT_PRIORITY_OPTIONS,
  PROJECT_STATUS_OPTIONS,
  PROJECT_PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
} from "@/lib/enums";

export interface ProjectDetailData {
  id: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  clientName: string | null;
  tasks: TaskItem[];
}

export function ProjectDetail({ project }: { project: ProjectDetailData }) {
  const router = useRouter();
  const [description, setDescription] = React.useState(project.description ?? "");
  const [priority, setPriority] = React.useState(project.priority);
  const [status, setStatus] = React.useState(project.status);

  async function patchProject(data: Record<string, unknown>) {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (res.ok) {
      router.refresh();
    } else {
      toast.error("Failed to update project");
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
            {project.clientName && (
              <p className="text-sm text-muted-foreground">Client: {project.clientName}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={priority}
              onValueChange={(v) => {
                if (!v) return;
                setPriority(v);
                patchProject({ priority: v });
              }}
            >
              <SelectTrigger size="sm" className="w-[130px]">
                <SelectValue>{PROJECT_PRIORITY_LABELS[priority]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PROJECT_PRIORITY_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={status}
              onValueChange={(v) => {
                if (!v) return;
                setStatus(v);
                patchProject({ status: v });
              }}
            >
              <SelectTrigger size="sm" className="w-[130px]">
                <SelectValue>{PROJECT_STATUS_LABELS[status]}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PROJECT_STATUS_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="secondary">{project.tasks.length} task(s)</Badge>
          <Badge variant="secondary">
            {project.tasks.filter((t) => t.status === "DONE").length} done
          </Badge>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium text-muted-foreground">Notes / Description</label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => patchProject({ description })}
          rows={2}
          placeholder="Add project notes or comments..."
        />
      </div>

      <Tabs defaultValue="kanban">
        <TabsList>
          <TabsTrigger value="kanban">Kanban Board</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>
        <TabsContent value="kanban" className="pt-4">
          <KanbanBoard projectId={project.id} initialTasks={project.tasks} />
        </TabsContent>
        <TabsContent value="timeline" className="pt-4">
          <ProjectTimeline
            tasks={project.tasks}
            projectStart={project.startDate}
            projectEnd={project.endDate}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
