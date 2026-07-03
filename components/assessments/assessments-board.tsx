"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { DndContext, type DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { FlaggedItemCard } from "@/components/assessments/flagged-item-card";
import { ProjectDropZone, type ProjectOption } from "@/components/assessments/project-drop-zone";
import { NewProjectDropZone } from "@/components/assessments/new-project-drop-zone";
import { ASSET_CATEGORY_OPTIONS } from "@/lib/enums";
import type { FlaggedItem } from "@/lib/flagged-items";

export function AssessmentsBoard({
  initialItems,
  initialProjects,
  clientId,
}: {
  initialItems: FlaggedItem[];
  initialProjects: ProjectOption[];
  clientId: string;
}) {
  const router = useRouter();
  const [items, setItems] = React.useState(initialItems);
  const [projects, setProjects] = React.useState(initialProjects);
  const [categoryFilter, setCategoryFilter] = React.useState<string>("ALL");
  const [search, setSearch] = React.useState("");
  const [pendingItem, setPendingItem] = React.useState<FlaggedItem | null>(null);
  const [newProjectName, setNewProjectName] = React.useState("");
  const [prevInitialItems, setPrevInitialItems] = React.useState(initialItems);
  const [prevInitialProjects, setPrevInitialProjects] = React.useState(initialProjects);

  if (initialItems !== prevInitialItems) {
    setPrevInitialItems(initialItems);
    setItems(initialItems);
  }
  if (initialProjects !== prevInitialProjects) {
    setPrevInitialProjects(initialProjects);
    setProjects(initialProjects);
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const filtered = items.filter((item) => {
    if (categoryFilter !== "ALL" && item.category !== categoryFilter) return false;
    if (search && !item.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  async function addTaskToProject(projectId: string, item: FlaggedItem) {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId,
        title: item.title,
        description: item.reasons.join("; "),
        sourceCategory: item.category.toUpperCase().replace("-", "_"),
        sourceItemId: item.id,
      }),
    });
    if (res.ok) {
      toast.success(`Added "${item.title}" to project`);
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? { ...p, taskCount: p.taskCount + 1 } : p))
      );
      router.refresh();
    } else {
      toast.error("Failed to add item to project");
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const item = active.data.current as FlaggedItem;
    const overId = String(over.id);

    if (overId === "project:new") {
      setPendingItem(item);
      setNewProjectName(`${item.title} Remediation`);
      return;
    }

    if (overId.startsWith("project:")) {
      const projectId = overId.replace("project:", "");
      addTaskToProject(projectId, item);
    }
  }

  async function handleCreateProjectFromItem() {
    if (!pendingItem || !newProjectName.trim()) return;
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newProjectName,
        clientId,
        priority: "MEDIUM",
        status: "PLANNED",
        tasks: [
          {
            title: pendingItem.title,
            description: pendingItem.reasons.join("; "),
            sourceCategory: pendingItem.category.toUpperCase().replace("-", "_"),
            sourceItemId: pendingItem.id,
          },
        ],
      }),
    });
    if (res.ok) {
      const project = await res.json();
      toast.success(`Created project "${project.name}"`);
      setProjects((prev) => [
        ...prev,
        { id: project.id, name: project.name, priority: project.priority, status: project.status, taskCount: project.tasks.length },
      ]);
      setPendingItem(null);
      router.refresh();
    } else {
      toast.error("Failed to create project");
    }
  }

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Assessments</h1>
          <p className="text-sm text-muted-foreground">
            Drag flagged items onto a project to convert them into a task.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v ?? "ALL")}>
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Filter by category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Categories</SelectItem>
              {ASSET_CATEGORY_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value.toLowerCase().replace(/_/g, "-")}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            placeholder="Search flagged items..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-[240px]"
          />
          <span className="text-sm text-muted-foreground">{filtered.length} flagged item(s)</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Flagged Items
            </h2>
            <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
              {filtered.length === 0 && (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  No flagged items match your filters. 🎉
                </p>
              )}
              {filtered.map((item) => (
                <FlaggedItemCard key={`${item.category}-${item.id}`} item={item} />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
              Projects
            </h2>
            <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
              <NewProjectDropZone />
              {projects.map((project) => (
                <ProjectDropZone key={project.id} project={project} />
              ))}
              {projects.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No projects yet. Drag an item above to create your first one.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <Dialog open={!!pendingItem} onOpenChange={(o) => !o && setPendingItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Project from Flagged Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="newProjectName">Project Name</Label>
              <Input
                id="newProjectName"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
            </div>
            {pendingItem && (
              <p className="text-sm text-muted-foreground">
                First task: <span className="font-medium">{pendingItem.title}</span>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingItem(null)}>
              Cancel
            </Button>
            <Button onClick={handleCreateProjectFromItem}>Create Project</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DndContext>
  );
}
