"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PROJECT_PRIORITY_OPTIONS, PROJECT_STATUS_LABELS, PROJECT_PRIORITY_LABELS } from "@/lib/enums";

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  clientName: string | null;
  taskCount: number;
  doneCount: number;
}

interface ClientOption {
  id: string;
  name: string;
}

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-500/15 text-red-600 dark:text-red-400",
  HIGH: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  MEDIUM: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  LOW: "bg-green-500/15 text-green-700 dark:text-green-400",
};

export function ProjectsManager({
  projects,
  clients,
  defaultClientId,
}: {
  projects: ProjectSummary[];
  clients: ClientOption[];
  defaultClientId: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    priority: "MEDIUM",
    clientId: defaultClientId ?? "",
  });

  async function handleCreate() {
    if (!form.name.trim()) {
      toast.error("Project name is required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, clientId: form.clientId || null }),
      });
      if (!res.ok) throw new Error();
      toast.success("Project created");
      setOpen(false);
      setForm({ name: "", description: "", priority: "MEDIUM", clientId: defaultClientId ?? "" });
      router.refresh();
    } catch {
      toast.error("Failed to create project");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Remediation projects converted from flagged assessment items.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button />}>
            <Plus className="size-4" /> New Project
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>New Project</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="pname">Name</Label>
                <Input
                  id="pname"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pdesc">Description</Label>
                <Textarea
                  id="pdesc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Priority</Label>
                  <Select
                    value={form.priority}
                    onValueChange={(v) => v && setForm((f) => ({ ...f, priority: v }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROJECT_PRIORITY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Client</Label>
                  <Select
                    value={form.clientId}
                    onValueChange={(v) => setForm((f) => ({ ...f, clientId: v ?? "" }))}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Unassigned" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreate} disabled={saving}>
                {saving ? "Creating..." : "Create"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.length === 0 && (
          <p className="text-sm text-muted-foreground col-span-full text-center py-12">
            No projects yet. Convert flagged items from the Assessments view, or create one here.
          </p>
        )}
        {projects.map((project) => (
          <Link
            key={project.id}
            href={`/projects/${project.id}`}
            className="rounded-lg border bg-card p-4 space-y-2 hover:border-primary/50 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium truncate">{project.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0 ${
                  PRIORITY_COLORS[project.priority] ?? "bg-muted"
                }`}
              >
                {PROJECT_PRIORITY_LABELS[project.priority] ?? project.priority}
              </span>
            </div>
            {project.description && (
              <p className="text-xs text-muted-foreground line-clamp-2">{project.description}</p>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="secondary">{PROJECT_STATUS_LABELS[project.status] ?? project.status}</Badge>
              {project.clientName && <Badge variant="outline">{project.clientName}</Badge>}
            </div>
            <div className="text-xs text-muted-foreground flex items-center justify-between">
              <span>
                {project.doneCount}/{project.taskCount} tasks done
              </span>
              {project.endDate && <span>Due {format(new Date(project.endDate), "dd MMM yyyy")}</span>}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
