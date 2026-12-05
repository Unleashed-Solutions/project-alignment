"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
import { PricingTable } from "@/components/projects/pricing-table";
import type { PricingAssetOption } from "@/components/projects/add-pricing-line-dialog";
import { AddFlaggedItemDialog, type AddableFlaggedItem } from "@/components/projects/add-flagged-item-dialog";
import { CyberMicrosoftLicensingPanel } from "@/components/projects/cyber-microsoft-licensing-panel";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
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
  capExCost: number | null;
  monthlyCost: number | null;
  contractLengthMonths: number | null;
  scopeName: string | null;
  scopeType: "parent" | "client";
  tasks: TaskItem[];
  addableFlaggedItems?: AddableFlaggedItem[];
  assetLineItems?: PricingAssetOption[];
}

function toDateInputValue(iso: string | null) {
  if (!iso) return "";
  return iso.slice(0, 10);
}

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

export function ProjectDetail({ project }: { project: ProjectDetailData }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const tab = requestedTab === "gantt" ? "timeline" : requestedTab && ["pricing", "kanban", "timeline"].includes(requestedTab) ? requestedTab : "pricing";
  const [description, setDescription] = React.useState(project.description ?? "");
  const [priority, setPriority] = React.useState(project.priority);
  const [status, setStatus] = React.useState(project.status);
  const [startDate, setStartDate] = React.useState(toDateInputValue(project.startDate));
  const [endDate, setEndDate] = React.useState(toDateInputValue(project.endDate));
  const [capExCost, setCapExCost] = React.useState(project.capExCost != null ? String(project.capExCost) : "");
  const [monthlyCost, setMonthlyCost] = React.useState(
    project.monthlyCost != null ? String(project.monthlyCost) : ""
  );
  const [contractLengthMonths, setContractLengthMonths] = React.useState(
    project.contractLengthMonths != null ? String(project.contractLengthMonths) : ""
  );

  const totals = project.tasks.reduce(
    (acc, t) => {
      const oldQty = t.oldQuantity ?? 1;
      const newQty = t.newQuantity ?? 1;
      acc.oldHardware += (t.oldHardwareCost ?? 0) * oldQty;
      acc.oldSoftware += (t.oldSoftwareCost ?? 0) * oldQty;
      acc.oldSupport += (t.oldSupportCost ?? 0) * oldQty;
      acc.oldMonthly += (t.oldMonthlyCost ?? 0) * oldQty;
      acc.newHardware += (t.newHardwareCost ?? 0) * newQty;
      acc.newSoftware += (t.newSoftwareCost ?? 0) * newQty;
      acc.newSupport += (t.newSupportCost ?? 0) * newQty;
      acc.newMonthly += (t.newMonthlyCost ?? 0) * newQty;
      return acc;
    },
    {
      oldHardware: 0,
      oldSoftware: 0,
      oldSupport: 0,
      oldMonthly: 0,
      newHardware: 0,
      newSoftware: 0,
      newSupport: 0,
      newMonthly: 0,
    }
  );
  const oldCapEx = totals.oldHardware + totals.oldSoftware + totals.oldSupport;
  const newCapEx = totals.newHardware + totals.newSoftware + totals.newSupport;
  const totalCapEx = newCapEx + (project.capExCost ?? 0);
  const totalMonthly = totals.newMonthly + (project.monthlyCost ?? 0);
  const monthlyDelta = totalMonthly - totals.oldMonthly;
  const completedTaskCount = project.tasks.filter((t) => t.status === "DONE").length;
  const overallProgressPct =
    project.tasks.length === 0 ? 0 : Math.round((completedTaskCount / project.tasks.length) * 100);
  const tasksVersion = project.tasks.map((t) => `${t.id}:${t.updatedAt ?? ""}`).join("|");
  const groupedProgress = Object.entries(
    project.tasks.reduce<Record<string, { done: number; total: number }>>((acc, task) => {
      const group = task.groupName?.trim() || "Ungrouped";
      if (!acc[group]) acc[group] = { done: 0, total: 0 };
      acc[group].total += 1;
      if (task.status === "DONE") acc[group].done += 1;
      return acc;
    }, {})
  );
  const isCyberControlProject = project.name.trim().toLowerCase() === "cyber control project";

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

  const [deleting, setDeleting] = React.useState(false);

  async function handleDeleteProject() {
    if (!confirm(`Delete "${project.name}"? This removes all its tasks too. This can't be undone.`)) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      toast.success("Project deleted");
      router.push("/projects");
      router.refresh();
    } catch {
      toast.error("Failed to delete project");
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
            {project.scopeName && (
              <p className="text-sm text-muted-foreground">
                {project.scopeType === "parent" ? "Parent account" : "Client account"}: {project.scopeName}
              </p>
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
            <Button
              variant="outline"
              size="sm"
              onClick={handleDeleteProject}
              disabled={deleting}
              className="text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="size-3.5" /> {deleting ? "Deleting..." : "Delete"}
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="secondary">{project.tasks.length} task(s)</Badge>
          <Badge variant="secondary">
            {completedTaskCount} done
          </Badge>
          <Badge variant="secondary">{overallProgressPct}% complete</Badge>
        </div>
        <div className="space-y-2 rounded-lg border bg-card p-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Overall project progress</span>
            <span className="text-muted-foreground tabular-nums">
              {completedTaskCount}/{project.tasks.length} ({overallProgressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${overallProgressPct}%` }} />
          </div>
          {groupedProgress.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
              {groupedProgress.map(([group, stats]) => {
                const pct = stats.total === 0 ? 0 : Math.round((stats.done / stats.total) * 100);
                return (
                  <div key={group} className="rounded-md border p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{group}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {stats.done}/{stats.total} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-sky-500 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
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

      <div className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="text-sm font-semibold">Budget, Timeline &amp; Contract</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Start date</label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              onBlur={() => patchProject({ startDate: startDate || null })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">End date</label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              onBlur={() => patchProject({ endDate: endDate || null })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Additional CapEx (£) - not itemised</label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={capExCost}
              onChange={(e) => setCapExCost(e.target.value)}
              onBlur={() => patchProject({ capExCost: capExCost === "" ? null : Number(capExCost) })}
              placeholder="0"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Monthly cost (£) - not itemised</label>
            <Input
              type="number"
              min={0}
              step="0.01"
              value={monthlyCost}
              onChange={(e) => setMonthlyCost(e.target.value)}
              onBlur={() => patchProject({ monthlyCost: monthlyCost === "" ? null : Number(monthlyCost) })}
              placeholder="0"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Contract length (months)</label>
            <Input
              type="number"
              min={0}
              step="1"
              value={contractLengthMonths}
              onChange={(e) => setContractLengthMonths(e.target.value)}
              onBlur={() =>
                patchProject({
                  contractLengthMonths: contractLengthMonths === "" ? null : Number(contractLengthMonths),
                })
              }
              placeholder="0"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1 border-t text-sm">
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">Current (old) CapEx <span className="opacity-70">(incl. support)</span></p>
            <p className="font-semibold">{currencyFormatter.format(oldCapEx)}</p>
            <p className="text-[11px] text-muted-foreground">
              HW {currencyFormatter.format(totals.oldHardware)} · SW {currencyFormatter.format(totals.oldSoftware)} · Supp {currencyFormatter.format(totals.oldSupport)}
            </p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">New CapEx <span className="opacity-70">(assets + additional, incl. support)</span></p>
            <p className="font-semibold">{currencyFormatter.format(totalCapEx)}</p>
            <p className="text-[11px] text-muted-foreground">
              HW {currencyFormatter.format(totals.newHardware)} · SW {currencyFormatter.format(totals.newSoftware)} · Supp {currencyFormatter.format(totals.newSupport)}
            </p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">CapEx change</p>
            <p className={cn("font-semibold", totalCapEx - oldCapEx > 0 ? "text-orange-600 dark:text-orange-400" : "text-green-600 dark:text-green-400")}>
              {totalCapEx - oldCapEx >= 0 ? "+" : ""}
              {currencyFormatter.format(totalCapEx - oldCapEx)}
            </p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">Current monthly running cost</p>
            <p className="font-semibold">{currencyFormatter.format(totals.oldMonthly)}</p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">New monthly running cost</p>
            <p className="font-semibold">{currencyFormatter.format(totalMonthly)}</p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">Monthly change</p>
            <p className={cn("font-semibold", monthlyDelta > 0 ? "text-orange-600 dark:text-orange-400" : "text-green-600 dark:text-green-400")}>
              {monthlyDelta >= 0 ? "+" : ""}
              {currencyFormatter.format(monthlyDelta)}
            </p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">Contract length</p>
            <p className="font-semibold">
              {project.contractLengthMonths != null ? `${project.contractLengthMonths} months` : "—"}
            </p>
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(value) => { const query = new URLSearchParams(searchParams.toString()); query.set("tab", value); router.replace(`${pathname}?${query}`, { scroll: false }); }}>
        <div className="flex items-center justify-between">
          <TabsList>
            <TabsTrigger value="pricing">Pricing</TabsTrigger>
            <TabsTrigger value="kanban">Kanban Board</TabsTrigger>
            <TabsTrigger value="timeline">Gantt / Timeline</TabsTrigger>
          </TabsList>
          <AddFlaggedItemDialog projectId={project.id} items={project.addableFlaggedItems ?? []} />
        </div>
        {isCyberControlProject && (
          <div className="pt-4">
            <CyberMicrosoftLicensingPanel tasks={project.tasks} />
          </div>
        )}
        <TabsContent value="pricing" className="pt-4">
          <PricingTable
            key={`pricing:${tasksVersion}`}
            projectId={project.id}
            initialTasks={project.tasks}
            assetOptions={project.assetLineItems ?? []}
          />
        </TabsContent>
        <TabsContent value="kanban" className="pt-4">
          <KanbanBoard key={`kanban:${tasksVersion}`} projectId={project.id} initialTasks={project.tasks} />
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
