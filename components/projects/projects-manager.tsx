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
import { SearchableSelect } from "@/components/ui/searchable-select";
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
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PROJECT_PRIORITY_OPTIONS, PROJECT_STATUS_LABELS, PROJECT_PRIORITY_LABELS } from "@/lib/enums";

export interface ProjectSummary {
  id: string;
  name: string;
  description: string | null;
  priority: string;
  status: string;
  clientId: string | null;
  parentAccountId: string | null;
  siteId?: string | null;
  startDate: string | null;
  endDate: string | null;
  scopeType: "parent" | "client";
  scopeName: string;
  taskCount: number;
  doneCount: number;
  oneOffTotal: number;
  monthlyTotal: number;
  tasks: {
    title: string;
    description: string | null;
    status: string;
    sourceCategory: string | null;
  }[];
}

interface ClientOption {
  id: string;
  name: string;
  parentAccountId: string | null;
}

interface ParentOption {
  id: string;
  name: string;
}

const PRIORITY_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-500/15 text-red-600 dark:text-red-400",
  HIGH: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  MEDIUM: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  LOW: "bg-green-500/15 text-green-700 dark:text-green-400",
};

const PRIORITY_BORDER: Record<string, string> = {
  CRITICAL: "border-l-red-500",
  HIGH: "border-l-orange-500",
  MEDIUM: "border-l-yellow-500",
  LOW: "border-l-green-500",
};

const PRIORITY_RANK: Record<string, number> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

type SortMode = "priority" | "due" | "newest";
type ProjectStatusFilter = "all" | "PLANNED" | "ACTIVE" | "ON_HOLD" | "COMPLETE";

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "priority", label: "Criticality (highest first)" },
  { value: "due", label: "Due date (soonest first)" },
  { value: "newest", label: "Newest first" },
];

export function ProjectsManager({
  projects,
  clients,
  parents,
  defaultClientId,
  defaultParentAccountId,
  defaultSiteId,
}: {
  projects: ProjectSummary[];
  clients: ClientOption[];
  parents: ParentOption[];
  defaultClientId: string | null;
  defaultParentAccountId: string | null;
  defaultSiteId?: string | null;
}) {
  const router = useRouter();
  const canCreateProject = clients.length > 0 || parents.length > 0;
  const [open, setOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [sortMode, setSortMode] = React.useState<SortMode>("priority");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [scopeFilter, setScopeFilter] = React.useState<string | null>(null);
  const [statusFilter, setStatusFilter] = React.useState<ProjectStatusFilter>("all");
  const [form, setForm] = React.useState({
    name: "",
    description: "",
    priority: "MEDIUM",
    alignmentTarget: defaultClientId
      ? `client:${defaultClientId}`
      : defaultParentAccountId
        ? `parent:${defaultParentAccountId}`
        : "",
  });

  const filteredProjects = React.useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return projects.filter((project) => {
      if (scopeFilter === `parent:${project.parentAccountId}`) {
        // exact Parent match
      } else if (scopeFilter === `client:${project.clientId}`) {
        // exact Client match
      } else if (scopeFilter) {
        return false;
      }
      if (statusFilter !== "all" && project.status !== statusFilter) return false;
      if (!normalizedQuery) return true;

      return [project.name, project.description, project.scopeName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [projects, scopeFilter, searchQuery, statusFilter]);

  const sortedProjects = React.useMemo(() => {
    const list = [...filteredProjects];
    if (sortMode === "priority") {
      list.sort((a, b) => {
        const rankDiff = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
        if (rankDiff !== 0) return rankDiff;
        const aDue = a.endDate ? new Date(a.endDate).getTime() : Infinity;
        const bDue = b.endDate ? new Date(b.endDate).getTime() : Infinity;
        return aDue - bDue;
      });
    } else if (sortMode === "due") {
      list.sort((a, b) => {
        const aDue = a.endDate ? new Date(a.endDate).getTime() : Infinity;
        const bDue = b.endDate ? new Date(b.endDate).getTime() : Infinity;
        if (aDue !== bDue) return aDue - bDue;
        return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
      });
    }
    // "newest" keeps the server-provided createdAt desc order as-is.
    return list;
  }, [filteredProjects, sortMode]);

  const groupedProjects = React.useMemo(() => {
    const groups = new Map<string, ProjectSummary[]>();
    for (const project of sortedProjects) {
      const label = `${project.scopeType === "parent" ? "Parent" : "Client"} · ${project.scopeName}`;
      groups.set(label, [...(groups.get(label) ?? []), project]);
    }
    return [...groups.entries()].map(([label, groupProjects]) => ({ label, projects: groupProjects }));
  }, [sortedProjects]);
  const showGroupHeadings = groupedProjects.length > 1 || sortedProjects.some((project) => !!project.siteId);

  async function handleCreate() {
    if (!canCreateProject) {
      toast.error("Add a Parent or Client first before creating a project");
      return;
    }
    if (!form.name.trim()) {
      toast.error("Project name is required");
      return;
    }
    const [targetType, targetId] = form.alignmentTarget.split(":");
    if (!targetId || !["parent", "client"].includes(targetType)) {
      toast.error("Choose a Parent or Client account");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          priority: form.priority,
          clientId: targetType === "client" ? targetId : null,
          parentAccountId: targetType === "parent" ? targetId : null,
          siteId: targetType === "client" && targetId === defaultClientId ? defaultSiteId ?? null : null,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success("Project created");
      setOpen(false);
      setForm({
        name: "",
        description: "",
        priority: "MEDIUM",
        alignmentTarget: defaultClientId
          ? `client:${defaultClientId}`
          : defaultParentAccountId
            ? `parent:${defaultParentAccountId}`
            : "",
      });
      router.refresh();
    } catch {
      toast.error("Failed to create project");
    } finally {
      setSaving(false);
    }
  }

  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  async function handleDelete(project: ProjectSummary) {
    if (!confirm(`Delete "${project.name}"? This removes all its tasks too. This can't be undone.`)) return;
    setDeletingId(project.id);
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Project deleted");
      router.refresh();
    } catch {
      toast.error("Failed to delete project");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Remediation projects across every visible client, with filtering for portfolio-scale review.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            items={Object.fromEntries(SORT_OPTIONS.map((o) => [o.value, o.label]))}
            value={sortMode}
            onValueChange={(v) => v && setSortMode(v as SortMode)}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button disabled={!canCreateProject} />}>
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
                  <Label>Priority (Criticality)</Label>
                  <Select
                    items={Object.fromEntries(PROJECT_PRIORITY_OPTIONS.map((o) => [o.value, o.label]))}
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
                  <Label>Project alignment</Label>
                  <SearchableSelect
                  options={[
                    ...parents.map((parent) => ({ value: `parent:${parent.id}`, label: `Parent · ${parent.name}` })),
                    ...clients.map((client) => ({ value: `client:${client.id}`, label: `Client · ${client.name}` })),
                  ]}
                  value={form.alignmentTarget || null}
                  onChange={(value) => setForm((current) => ({ ...current, alignmentTarget: value ?? "" }))}
                  placeholder="Choose a Parent or Client"
                  searchPlaceholder="Search Parent and Client accounts..."
                  emptyLabel="No matching accounts."
                  className="w-full justify-between"
                  />
                  {!canCreateProject && (
                    <p className="text-xs text-muted-foreground">Create a Parent or Client first on the Clients page.</p>
                  )}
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
      </div>

      <div className="rounded-2xl border border-border/70 bg-card p-4">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.35fr)_minmax(240px,0.8fr)_190px_220px]">
          <div className="space-y-1.5">
            <Label htmlFor="project-search">Search projects</Label>
            <Input
              id="project-search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search by project, client, or description"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Project alignment</Label>
            <SearchableSelect
              options={[
                ...parents.map((parent) => ({ value: `parent:${parent.id}`, label: `Parent · ${parent.name}` })),
                ...clients.map((client) => ({ value: `client:${client.id}`, label: `Client · ${client.name}` })),
              ]}
              value={scopeFilter}
              onChange={setScopeFilter}
              placeholder="Filter by Parent or Client"
              searchPlaceholder="Search accounts..."
              clearLabel="All visible projects"
              emptyLabel="No matching accounts."
              className="w-full justify-between"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={statusFilter} onValueChange={(value) => setStatusFilter((value as ProjectStatusFilter) ?? "all")}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="PLANNED">Planned</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="ON_HOLD">On hold</SelectItem>
                <SelectItem value="COMPLETE">Complete</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Showing</Label>
            <div className="rounded-xl border border-border/70 bg-muted/35 px-3 py-2 text-sm text-muted-foreground">
              {sortedProjects.length} of {projects.length} projects
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sortedProjects.length === 0 && (
          <p className="text-sm text-muted-foreground col-span-full text-center py-12">
            {projects.length === 0
              ? "No projects yet. Create one here, then add asset items to it from any Assets tab."
              : "No projects match the current filters."}
          </p>
        )}
        {groupedProjects.map((group) => (
          <React.Fragment key={group.label}>
            {showGroupHeadings && (
              <div className="col-span-full mt-2 flex items-center justify-between rounded-xl border border-border/70 bg-muted/40 px-4 py-2">
                <h2 className="text-sm font-semibold">{group.label}</h2>
                <span className="text-xs text-muted-foreground">
                  {group.projects.length} project{group.projects.length === 1 ? "" : "s"}
                </span>
              </div>
            )}
            {group.projects.map((project) => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className={`relative rounded-lg border border-l-4 bg-card p-4 space-y-2 hover:border-primary/50 transition-colors ${
                  PRIORITY_BORDER[project.priority] ?? "border-l-muted"
                }`}
              >
                <button
                  type="button"
                  title="Delete project"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleDelete(project);
                  }}
                  disabled={deletingId === project.id}
                  className="absolute top-3 right-3 text-muted-foreground hover:text-destructive disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" />
                </button>
                <div className="flex items-center justify-between gap-2 pr-5">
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
                  <Badge variant="outline">
                    {project.scopeType === "parent" ? "Parent" : "Client"} · {project.scopeName}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground flex items-center justify-between">
                  <span>
                    {project.doneCount}/{project.taskCount} tasks done
                  </span>
                  {project.endDate && <span>Due {format(new Date(project.endDate), "dd MMM yyyy")}</span>}
                </div>
              </Link>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
