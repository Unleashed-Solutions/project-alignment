"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import type { TaskItem } from "@/components/projects/kanban-board";
import { AddPricingLineDialog, type PricingAssetOption } from "@/components/projects/add-pricing-line-dialog";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

type EditableField =
  | "title"
  | "newQuantity"
  | "newHardwareCost"
  | "newSoftwareCost"
  | "newSupportCost"
  | "newMonthlyCost";

function toStr(v: number | string | null) {
  return v != null ? String(v) : "";
}

function fieldPlaceholder(field: EditableField) {
  if (field === "newSoftwareCost" || field === "newSupportCost") return "UNK";
  return field === "newQuantity" ? "1" : "0";
}

function sourceLabel(task: TaskItem) {
  const category = task.sourceCategory?.replace(/_/g, " ") ?? "Manual";
  return task.origin === "CYBER_QUESTIONNAIRE" ? `${category} / questionnaire` : category;
}

function rowOneOffTotal(t: TaskItem) {
  const qty = t.newQuantity ?? 1;
  return ((t.newHardwareCost ?? 0) + (t.newSoftwareCost ?? 0) + (t.newSupportCost ?? 0)) * qty;
}

function rowMonthlyTotal(t: TaskItem) {
  const qty = t.newQuantity ?? 1;
  return (t.newMonthlyCost ?? 0) * qty;
}

function oldSummary(t: TaskItem): string | null {
  const qty = t.oldQuantity ?? 1;
  const oneOff = ((t.oldHardwareCost ?? 0) + (t.oldSoftwareCost ?? 0) + (t.oldSupportCost ?? 0)) * qty;
  const monthly = (t.oldMonthlyCost ?? 0) * qty;
  if (oneOff === 0 && monthly === 0) return null;
  const parts = [`Qty ${qty}`];
  if (oneOff > 0) parts.push(`${currencyFormatter.format(oneOff)} one-off`);
  if (monthly > 0) parts.push(`${currencyFormatter.format(monthly)}/mo`);
  return `Was: ${parts.join(" · ")}`;
}

/**
 * Line-item pricing sheet for a project - one row per task, each with an
 * editable quantity and unit HW/SW/Support/Monthly cost so a project can be
 * priced up line by line (rather than just a single lump CapEx/Monthly
 * figure). Line items can be pulled straight from the client's real asset
 * inventory (auto-filling qty + current cost, still fully editable
 * afterwards) or added as a free-standing custom CapEx/OpEx line for costs
 * that aren't tied to an audited asset (labour, cabling, contingency, etc).
 */
export function PricingTable({
  projectId,
  initialTasks,
  assetOptions,
}: {
  projectId: string;
  initialTasks: TaskItem[];
  assetOptions: PricingAssetOption[];
}) {
  const router = useRouter();
  const [tasks, setTasks] = React.useState(initialTasks);
  const [values, setValues] = React.useState<Record<string, Partial<Record<EditableField, string>>>>({});

  function fieldValue(task: TaskItem, field: EditableField): string {
    const override = values[task.id]?.[field];
    if (override !== undefined) return override;
    if (field === "title") return task.title;
    return toStr(task[field]);
  }

  function setFieldValue(taskId: string, field: EditableField, value: string) {
    setValues((prev) => ({ ...prev, [taskId]: { ...prev[taskId], [field]: value } }));
  }

  async function commitField(task: TaskItem, field: EditableField) {
    const raw = fieldValue(task, field);
    let patch: Record<string, unknown>;
    if (field === "title") {
      if (!raw.trim() || raw === task.title) return;
      patch = { title: raw };
    } else {
      const num = raw.trim() === "" ? null : Number(raw);
      const parsed = num !== null && Number.isNaN(num) ? null : num;
      if (parsed === (task[field] ?? null)) return;
      patch = { [field]: parsed };
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...patch } : t)));
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      toast.error("Failed to update line item");
      router.refresh();
    } else {
      router.refresh();
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remove this line item from the project?")) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to remove line item");
    }
    router.refresh();
  }

  const totals = tasks.reduce(
    (acc, t) => {
      const qty = t.newQuantity ?? 1;
      acc.hardware += (t.newHardwareCost ?? 0) * qty;
      acc.software += (t.newSoftwareCost ?? 0) * qty;
      acc.support += (t.newSupportCost ?? 0) * qty;
      acc.oneOff += rowOneOffTotal(t);
      acc.monthly += rowMonthlyTotal(t);
      return acc;
    },
    { hardware: 0, software: 0, support: 0, oneOff: 0, monthly: 0 }
  );
  const twelveMonthTotal = totals.oneOff + totals.monthly * 12;
  const breakdownTotal = totals.hardware + totals.software + totals.support || 1;

  return (
    <div className="space-y-3">
      {tasks.length > 0 && (
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-xl font-bold tabular-nums">{currencyFormatter.format(totals.oneOff)}</p>
              <p className="text-[11px] text-muted-foreground">One-off (CapEx)</p>
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums">{currencyFormatter.format(totals.monthly)}</p>
              <p className="text-[11px] text-muted-foreground">Monthly (OpEx)</p>
            </div>
            <div>
              <p className="text-xl font-bold tabular-nums">{currencyFormatter.format(twelveMonthTotal)}</p>
              <p className="text-[11px] text-muted-foreground">Total year 1 cost</p>
            </div>
          </div>
          <div className="space-y-1">
            <div className="h-3 rounded-full bg-muted overflow-hidden flex">
              <div className="h-full bg-[color:var(--chart-1)]" style={{ width: `${(totals.hardware / breakdownTotal) * 100}%` }} title="Hardware" />
              <div className="h-full bg-[color:var(--chart-2)]" style={{ width: `${(totals.software / breakdownTotal) * 100}%` }} title="Software" />
              <div className="h-full bg-[color:var(--chart-4)]" style={{ width: `${(totals.support / breakdownTotal) * 100}%` }} title="Support" />
            </div>
            <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-[color:var(--chart-1)]" /> Hardware {currencyFormatter.format(totals.hardware)}</span>
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-[color:var(--chart-2)]" /> Software {currencyFormatter.format(totals.software)}</span>
              <span className="flex items-center gap-1"><span className="size-2 rounded-full bg-[color:var(--chart-4)]" /> Support {currencyFormatter.format(totals.support)}</span>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <AddPricingLineDialog projectId={projectId} assetOptions={assetOptions} onAdded={() => router.refresh()} />
      </div>

      {tasks.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center rounded-lg border border-dashed">
          No pricing line items yet. Add one from the client&apos;s asset inventory or a custom CapEx/OpEx line.
        </p>
      ) : (
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm min-w-[1180px]">
            <thead>
              <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="text-left font-medium px-3 py-2 min-w-[220px]">Line item</th>
                <th className="text-left font-medium px-2 py-2 min-w-[140px]">Source</th>
                <th className="text-left font-medium px-2 py-2 min-w-[260px]">Why included</th>
                <th className="text-left font-medium px-2 py-2 w-24">Priority</th>
                <th className="text-right font-medium px-2 py-2 w-16">Qty</th>
                <th className="text-right font-medium px-2 py-2 w-24">HW</th>
                <th className="text-right font-medium px-2 py-2 w-24">SW</th>
                <th className="text-right font-medium px-2 py-2 w-24">Support</th>
                <th className="text-right font-medium px-2 py-2 w-24">£/mo</th>
                <th className="text-right font-medium px-3 py-2 w-28">One-off</th>
                <th className="text-right font-medium px-3 py-2 w-24">Monthly</th>
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => {
                const summary = oldSummary(task);
                return (
                  <tr key={task.id} className="border-b last:border-0 hover:bg-muted/20 align-top">
                    <td className="px-3 py-2">
                      <Input
                        value={fieldValue(task, "title")}
                        onChange={(e) => setFieldValue(task.id, "title", e.target.value)}
                        onBlur={() => commitField(task, "title")}
                        className="h-7 text-sm font-medium border-transparent bg-transparent px-1 -ml-1 hover:border-input focus-visible:border-input"
                      />
                      <div className="flex items-center gap-1.5 flex-wrap px-1">
                        {task.sourceCategory && (
                          <Badge variant="secondary" className="text-[10px]">
                            {task.sourceCategory.replace(/_/g, " ")}
                          </Badge>
                        )}
                        {task.origin === "CYBER_QUESTIONNAIRE" && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400"
                          >
                            Cyber Questionnaire
                          </Badge>
                        )}
                      </div>
                      {summary && (
                        <p className="text-[10px] text-muted-foreground px-1 pt-0.5">{summary}</p>
                      )}
                    </td>
                    <td className="px-2 py-2 text-xs text-muted-foreground">
                      {sourceLabel(task)}
                    </td>
                    <td className="px-2 py-2 text-xs text-muted-foreground">
                      <p className="line-clamp-3" title={task.description ?? undefined}>
                        {task.description ?? "Manually added budget line."}
                      </p>
                    </td>
                    <td className="px-2 py-2">
                      <Badge
                        variant={task.criticality === "CRITICAL" ? "destructive" : "secondary"}
                        className="text-[10px]"
                      >
                        {task.criticality === "CRITICAL" ? "Critical" : "Standard"}
                      </Badge>
                    </td>
                    {(["newQuantity", "newHardwareCost", "newSoftwareCost", "newSupportCost", "newMonthlyCost"] as const).map(
                      (field) => (
                        <td key={field} className="px-2 py-2">
                          <Input
                            type="number"
                            min={0}
                            step={field === "newQuantity" ? "1" : "0.01"}
                            value={fieldValue(task, field)}
                            onChange={(e) => setFieldValue(task.id, field, e.target.value)}
                            onBlur={() => commitField(task, field)}
                            placeholder={fieldPlaceholder(field)}
                            className="h-7 text-xs text-right px-1.5"
                          />
                        </td>
                      )
                    )}
                    <td className="px-3 py-2 text-right font-medium whitespace-nowrap">
                      {currencyFormatter.format(rowOneOffTotal(task))}
                    </td>
                    <td className="px-3 py-2 text-right font-medium whitespace-nowrap">
                      {currencyFormatter.format(rowMonthlyTotal(task))}
                    </td>
                    <td className="px-1 py-2">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleDelete(task.id)}
                        title="Remove line item"
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/40 font-semibold">
                <td className="px-3 py-2" colSpan={9}>
                  Total ({tasks.length} line item{tasks.length === 1 ? "" : "s"})
                </td>
                <td className={cn("px-3 py-2 text-right whitespace-nowrap")}>
                  {currencyFormatter.format(totals.oneOff)}
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">{currencyFormatter.format(totals.monthly)}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
