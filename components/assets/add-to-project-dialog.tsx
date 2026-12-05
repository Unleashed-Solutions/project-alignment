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
import type { MicrosoftProjectKey } from "@/lib/microsoft-project";
import { buildProjectLineTitle } from "@/lib/project-line-title";

export interface ProjectOption {
  id: string;
  name: string;
  siteId?: string | null;
}

const MICROSOFT_PROJECT_OPTIONS: { key: MicrosoftProjectKey; title: string }[] = [
  { key: "email-security", title: "Email Security" },
  { key: "anti-virus", title: "Anti Virus" },
  { key: "basic-hardening", title: "Basic Hardening via P1" },
  { key: "advanced-hardening", title: "Advanced Hardening via P2" },
  { key: "byod", title: "BYOD Configuration" },
  { key: "dlp", title: "DLP / Purview" },
  { key: "app-protection", title: "365 Cloud Apps" },
];

function microsoftProjectTitle(key: MicrosoftProjectKey) {
  return MICROSOFT_PROJECT_OPTIONS.find((project) => project.key === key)?.title ?? "Microsoft Workstream";
}

type SolutionAssignmentSource =
  | "CYBER_CONTROL"
  | "VCTO_QUESTIONNAIRE"
  | "DATA_INFRA"
  | "NETWORK"
  | "CLIENT_COMPUTE"
  | "SOFTWARE"
  | "MIGRATION";

const ASSESS_CATEGORY_TO_ASSIGNMENT_SOURCE: Record<string, SolutionAssignmentSource> = {
  DATA_INFRA: "DATA_INFRA",
  NETWORK: "NETWORK",
  CLIENT_COMPUTE: "CLIENT_COMPUTE",
  SOFTWARE: "SOFTWARE",
  CYBER: "CYBER_CONTROL",
  MIGRATION: "MIGRATION",
};

export function AddToProjectDialog({
  itemTitle,
  itemSubtitle,
  itemId,
  sourceCategory,
  clientId,
  scopeId,
  siteId,
  projects,
  origin = "AUDIT",
  triggerLabel,
}: {
  itemTitle: string;
  itemSubtitle?: string | null;
  itemId: string;
  sourceCategory: string;
  clientId: string;
  scopeId?: string;
  siteId?: string | null;
  projects: ProjectOption[];
  origin?: "AUDIT" | "CYBER_QUESTIONNAIRE";
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [destination, setDestination] = React.useState<"standard" | "microsoft" | "acronis">("standard");
  const [mode, setMode] = React.useState<"existing" | "new">(
    projects.length > 0 ? "existing" : "new"
  );
  const [selectedProjectId, setSelectedProjectId] = React.useState<string | null>(
    projects[0]?.id ?? null
  );
  const [selectedMicrosoftKey, setSelectedMicrosoftKey] = React.useState<MicrosoftProjectKey>("basic-hardening");
  const [newProjectName, setNewProjectName] = React.useState(`${itemTitle} Remediation`);
  const [createStandaloneSolutionProject, setCreateStandaloneSolutionProject] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const taskTitle = buildProjectLineTitle(itemTitle, itemSubtitle);
  const assignmentSourceType = React.useMemo<SolutionAssignmentSource | null>(() => {
    if (origin === "CYBER_QUESTIONNAIRE") return "VCTO_QUESTIONNAIRE";
    return ASSESS_CATEGORY_TO_ASSIGNMENT_SOURCE[sourceCategory] ?? null;
  }, [origin, sourceCategory]);
  const assignmentScopeId = scopeId ?? siteId ?? clientId;
  const canUseSolutionProjects = Boolean(assignmentSourceType);

  function openDialog() {
    setDestination("standard");
    setMode(projects.length > 0 ? "existing" : "new");
    setSelectedProjectId(projects[0]?.id ?? null);
    setSelectedMicrosoftKey("basic-hardening");
    setNewProjectName(`${taskTitle} Remediation`);
    setCreateStandaloneSolutionProject(false);
    setOpen(true);
  }

  async function addTaskToStandaloneProject(projectName: string, description: string) {
    const existingProject = projects.find(
      (project) =>
        project.name.toLowerCase() === projectName.toLowerCase() &&
        ((siteId && project.siteId === siteId) || (!siteId && !project.siteId))
    );

    if (existingProject) {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: existingProject.id,
          title: taskTitle,
          description,
          sourceCategory,
          sourceItemId: itemId,
          origin,
        }),
      });
      if (!response.ok) throw new Error("Failed to add standalone project task");
      return existingProject.name;
    }

    const response = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: projectName,
        description,
        clientId,
        siteId: siteId ?? null,
        priority: "HIGH",
        status: "PLANNED",
        tasks: [{ title: taskTitle, description, sourceCategory, sourceItemId: itemId, origin }],
      }),
    });
    if (!response.ok) throw new Error("Failed to create standalone solution project");
    const project = await response.json();
    return String(project.name ?? projectName);
  }

  async function handleSubmit() {
    setSubmitting(true);
    try {
      if (destination === "microsoft") {
        if (!assignmentSourceType) {
          toast.error("This item cannot be assigned to Project Microsoft yet");
          return;
        }
        const res = await fetch("/api/project-microsoft-assignments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            scopeId: assignmentScopeId,
            siteId: siteId ?? undefined,
            sourceType: assignmentSourceType,
            sourceId: itemId,
            projectKey: selectedMicrosoftKey,
          }),
        });
        if (!res.ok) throw new Error();
        if (createStandaloneSolutionProject) {
          const title = `Project Microsoft - ${microsoftProjectTitle(selectedMicrosoftKey)}`;
          await addTaskToStandaloneProject(title, `Routed to Project Microsoft workstream: ${microsoftProjectTitle(selectedMicrosoftKey)}.`);
        }
        toast.success(`Added "${taskTitle}" to Project Microsoft`);
      } else if (destination === "acronis") {
        if (!assignmentSourceType) {
          toast.error("This item cannot be assigned to Project Acronis yet");
          return;
        }
        const res = await fetch("/api/project-acronis-assignments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId,
            scopeId: assignmentScopeId,
            sourceType: assignmentSourceType,
            sourceId: itemId,
            assign: true,
          }),
        });
        if (!res.ok) throw new Error();
        if (createStandaloneSolutionProject) {
          await addTaskToStandaloneProject("Project Acronis", "Routed to Project Acronis for Acronis pricing and scoping.");
        }
        toast.success(`Added "${taskTitle}" to Project Acronis`);
      } else if (mode === "existing") {
        if (!selectedProjectId) {
          toast.error("Select a project first");
          return;
        }
        const res = await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId: selectedProjectId,
            title: taskTitle,
            sourceCategory,
            sourceItemId: itemId,
            origin,
          }),
        });
        if (!res.ok) throw new Error();
        toast.success(`Added "${taskTitle}" to project`);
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
            siteId: siteId ?? null,
            tasks: [{ title: taskTitle, sourceCategory, sourceItemId: itemId, origin }],
          }),
        });
        if (!res.ok) throw new Error();
        const project = await res.json();
        toast.success(`Created project "${project.name}" with this item`);
      }
      setOpen(false);
      router.refresh();
    } catch {
      toast.error("Failed to add item to selected project");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant={triggerLabel ? "outline" : "ghost"}
            size={triggerLabel ? "sm" : "icon"}
            title="Add to project"
            onClick={openDialog}
          />
        }
      >
        <FolderPlus className="size-4" />
        {triggerLabel ? <span>{triggerLabel}</span> : null}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add to Project</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Item: <span className="font-medium text-foreground">{taskTitle}</span>
          </p>

          <div className="grid gap-2 sm:grid-cols-3">
            <Button
              type="button"
              variant={destination === "standard" ? "default" : "outline"}
              size="sm"
              onClick={() => setDestination("standard")}
            >
              Standard projects
            </Button>
            <Button
              type="button"
              variant={destination === "microsoft" ? "default" : "outline"}
              size="sm"
              disabled={!canUseSolutionProjects}
              onClick={() => setDestination("microsoft")}
            >
              Project Microsoft
            </Button>
            <Button
              type="button"
              variant={destination === "acronis" ? "default" : "outline"}
              size="sm"
              disabled={!canUseSolutionProjects}
              onClick={() => setDestination("acronis")}
            >
              Project Acronis
            </Button>
          </div>

          {destination === "standard" && (
            <>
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
                  items={Object.fromEntries(projects.map((p) => [p.id, p.name]))}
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
            </>
          )}

          {destination === "microsoft" && (
            <div className="space-y-1.5">
              <Label>Project Microsoft workstream</Label>
              <Select
                items={Object.fromEntries(MICROSOFT_PROJECT_OPTIONS.map((project) => [project.key, project.title]))}
                value={selectedMicrosoftKey}
                onValueChange={(value) => {
                  if (value) setSelectedMicrosoftKey(value as MicrosoftProjectKey);
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MICROSOFT_PROJECT_OPTIONS.map((project) => (
                    <SelectItem key={project.key} value={project.key}>
                      {project.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                This adds the row to the selected Project Microsoft report workstream.
              </p>
            </div>
          )}

          {destination === "acronis" && (
            <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              This adds the row to Project Acronis for review/scoping. Pricing will be applied automatically where the line matches the Acronis pricebook.
            </p>
          )}

          {(destination === "microsoft" || destination === "acronis") && (
            <label className="flex items-start gap-2 rounded-lg border bg-background p-3 text-sm">
              <input
                type="checkbox"
                checked={createStandaloneSolutionProject}
                onChange={(event) => setCreateStandaloneSolutionProject(event.target.checked)}
                className="mt-1"
              />
              <span>
                <span className="font-medium">Also create/use standalone project</span>
                <span className="block text-xs text-muted-foreground">
                  Adds this line item into {destination === "microsoft" ? `Project Microsoft - ${microsoftProjectTitle(selectedMicrosoftKey)}` : "Project Acronis"} in the normal Projects area.
                </span>
              </span>
            </label>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {destination === "standard" ? "Add Item" : destination === "microsoft" ? "Add to Project Microsoft" : "Add to Project Acronis"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
