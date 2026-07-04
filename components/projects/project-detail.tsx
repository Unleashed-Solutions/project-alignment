"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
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
  clientName: string | null;
  tasks: TaskItem[];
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
      acc.oldHardware += t.oldHardwareCost ?? 0;
      acc.oldSoftware += t.oldSoftwareCost ?? 0;
      acc.oldMonthly += t.oldMonthlyCost ?? 0;
      acc.newHardware += t.newHardwareCost ?? 0;
      acc.newSoftware += t.newSoftwareCost ?? 0;
      acc.newMonthly += t.newMonthlyCost ?? 0;
      return acc;
    },
    { oldHardware: 0, oldSoftware: 0, oldMonthly: 0, newHardware: 0, newSoftware: 0, newMonthly: 0 }
  );
  const oldCapEx = totals.oldHardware + totals.oldSoftware;
  const newCapEx = totals.newHardware + totals.newSoftware;
  const totalCapEx = newCapEx + (project.capExCost ?? 0);
  const totalMonthly = totals.newMonthly + (project.monthlyCost ?? 0);
  const monthlyDelta = totalMonthly - totals.oldMonthly;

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
            <label className="text-xs font-medium text-muted-foreground">Additional CapEx (£)</label>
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
            <label className="text-xs font-medium text-muted-foreground">Monthly cost (£)</label>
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
            <p className="text-xs text-muted-foreground">Current (old) CapEx</p>
            <p className="font-semibold">{currencyFormatter.format(oldCapEx)}</p>
            <p className="text-[11px] text-muted-foreground">
              HW {currencyFormatter.format(totals.oldHardware)} · SW {currencyFormatter.format(totals.oldSoftware)}
            </p>
          </div>
          <div className="pt-3">
            <p className="text-xs text-muted-foreground">New CapEx (assets + additional)</p>
            <p className="font-semibold">{currencyFormatter.format(totalCapEx)}</p>
            <p className="text-[11px] text-muted-foreground">
              HW {currencyFormatter.format(totals.newHardware)} · SW {currencyFormatter.format(totals.newSoftware)}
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
