"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface ProjectOption {
  id: string;
  name: string;
}

export function AddToProjectDialog({
  itemTitle,
  itemId,
  sourceCategory,
  clientId,
  projects,
}: {
  itemTitle: string;
  itemId: string;
  sourceCategory: string;
  clientId: string;
  projects: ProjectOption[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<"existing" | "new">(
    projects.length > 0 ? "existing" : "new"
  );
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(
    projects[0]?.id ?? null
  );
  const [newProjectName, setNewProjectName] = React.useState(`${itemTitle} Remediation`);
  const [submitting, setSubmitting] = React.useState(false);

  function openDialog() {
    setMode(projects.length > 0 ? "existing" : "new");
    setSelectedProjectId(projects[0]?.id ?? null);
    setNewProjectName(`${itemTitle} Remediation`);
    setOpen(true);
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      if (mode === "existing") {
        if (!selectedProjectId) {
          toast.error("Select a project first");
          return;
        }
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: selectedProjectId,
            title: itemTitle,
            sourceCategory,
            sourceItemId: itemId,
          }),
        });
        if (!res.ok) throw new Error();
        toast.success(`Added "${itemTitle}" to project`);
      } else {
        if (!newProjectName.trim()) {
          toast.error("Enter a project name");
          return;
        }
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: newProjectName,
            clientId,
            priority: "MEDIUM",
            status: "PLANNED",
            tasks: [{ title: itemTitle, sourceCategory, sourceItemId: itemId }],
          }),
        });
        if (!res.ok) throw new Error();
        const project = await res.json();
        toast.success(`Created project "${project.name}" with this item`);
      }
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to add item to project");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button variant="ghost" size="icon" title="Add to project" onClick={openDialog} />}
      >
        <FolderPlus className="size-4" />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add to Project</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Item: <span className="font-medium text-foreground">{itemTitle}</span>
          </p>

          <div className="flex gap-2">
            <Button
              type="button"
              variant={mode === "existing" ? "default" : "outline"}
              size="sm"
              disabled={projects.length === 0}
              onClick={() => setMode("existing")}
            >
              Existing project
            </Button>
            <Button
              type="button"
              variant={mode === "new" ? "default" : "outline"}
              size="sm"
              onClick={() => setMode("new")}
            >
              New project
            </Button>
          </div>

          {mode === "existing" ? (
            projects.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No projects yet — create one instead.
              </p>
            ) : (
              <div className="space-y-1.5">
                <Label>Project</Label>
                <Select
                  value={selectedProjectId ?? undefined}
                  onValueChange={(v) => setSelectedProjectId(v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select a project" />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="newProjectName">Project Name</Label>
              <Input
                id="newProjectName"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            Add Item
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
