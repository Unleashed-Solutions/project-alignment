"use client";

import * as React from "react";
import { useDraggable } from "@dnd-kit/core";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, CalendarClock, PoundSterling, ChevronDown, CalendarRange } from "lucide-react";
import type { TaskItem, TaskCostFields } from "@/components/projects/kanban-board";

type NumericCostKey =
  | "oldHardwareCost"
  | "oldSoftwareCost"
  | "oldMonthlyCost"
  | "newHardwareCost"
  | "newSoftwareCost"
  | "newMonthlyCost";

const COST_FIELD_META: { key: NumericCostKey; label: string; title: string }[] = [
  { key: "oldHardwareCost", label: "HW", title: "Current hardware cost" },
  { key: "oldSoftwareCost", label: "SW", title: "Current support/software cost" },
  { key: "oldMonthlyCost", label: "/mo", title: "Current monthly recurring cost" },
  { key: "newHardwareCost", label: "HW", title: "New hardware replacement cost" },
  { key: "newSoftwareCost", label: "SW", title: "New support/software cost" },
  { key: "newMonthlyCost", label: "/mo", title: "New monthly recurring cost" },
];

function toStr(v: number | null) {
  return v != null ? String(v) : "";
}

/** ISO datetime -> yyyy-MM-dd for <input type="date">. */
function toDateInputStr(v: string | null) {
  if (!v) return "";
  return v.slice(0, 10);
}

export function TaskCard({
  task,
  onDelete,
  onUpdateCost,
}: {
  task: TaskItem;
  onDelete: (id: string) => void;
  onUpdateCost: (id: string, costs: Partial<TaskCostFields>) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: task,
  });

  const [open, setOpen] = React.useState(false);
  const [values, setValues] = React.useState<Record<NumericCostKey, string>>({
    oldHardwareCost: toStr(task.oldHardwareCost),
    oldSoftwareCost: toStr(task.oldSoftwareCost),
    oldMonthlyCost: toStr(task.oldMonthlyCost),
    newHardwareCost: toStr(task.newHardwareCost),
    newSoftwareCost: toStr(task.newSoftwareCost),
    newMonthlyCost: toStr(task.newMonthlyCost),
  });
  const [contractDates, setContractDates] = React.useState({
    contractStartDate: toDateInputStr(task.contractStartDate),
    contractEndDate: toDateInputStr(task.contractEndDate),
  });
  const [prevTask, setPrevTask] = React.useState(task);
  if (task !== prevTask) {
    setPrevTask(task);
    setValues({
      oldHardwareCost: toStr(task.oldHardwareCost),
      oldSoftwareCost: toStr(task.oldSoftwareCost),
      oldMonthlyCost: toStr(task.oldMonthlyCost),
      newHardwareCost: toStr(task.newHardwareCost),
      newSoftwareCost: toStr(task.newSoftwareCost),
      newMonthlyCost: toStr(task.newMonthlyCost),
    });
    setContractDates({
      contractStartDate: toDateInputStr(task.contractStartDate),
      contractEndDate: toDateInputStr(task.contractEndDate),
    });
  }

  function parseCost(value: string) {
    if (value.trim() === "") return null;
    const num = Number(value);
    return Number.isNaN(num) ? null : num;
  }

  const hasAnyCost = COST_FIELD_META.some((f) => task[f.key] != null);
  const contractEndPassed = task.contractEndDate ? new Date(task.contractEndDate) < new Date() : false;

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border bg-card p-3 space-y-1.5 group",
        isDragging && "opacity-50 z-50 shadow-lg"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          {...listeners}
          {...attributes}
          className="cursor-grab active:cursor-grabbing flex-1 min-w-0"
        >
          <p className="font-medium text-sm">{task.title}</p>
          {task.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{task.description}</p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="opacity-0 group-hover:opacity-100 shrink-0"
          onClick={() => onDelete(task.id)}
        >
          <Trash2 className="size-3.5 text-destructive" />
        </Button>
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        {task.sourceCategory && (
          <Badge variant="secondary" className="text-[10px]">
            {task.sourceCategory.replace(/_/g, " ")}
          </Badge>
        )}
        {task.dueDate && (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <CalendarClock className="size-3" /> {format(new Date(task.dueDate), "dd MMM")}
          </span>
        )}
        {task.contractEndDate && (
          <span
            className={cn(
              "flex items-center gap-1 text-[10px]",
              contractEndPassed ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
            )}
            title="Current contract/warranty end date"
          >
            <CalendarRange className="size-3" /> Renew by {format(new Date(task.contractEndDate), "dd MMM yy")}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground"
      >
        <PoundSterling className="size-3" />
        {hasAnyCost ? "Costs" : "Add costs"}
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="space-y-1 pt-0.5">
          <div className="grid grid-cols-[2.5rem_1fr_1fr_1fr] items-center gap-1">
            <span className="text-[9px] text-muted-foreground">Current</span>
            {COST_FIELD_META.slice(0, 3).map((f) => (
              <Input
                key={f.key}
                type="number"
                min={0}
                step="0.01"
                title={f.title}
                placeholder={f.label}
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                onBlur={() => onUpdateCost(task.id, { [f.key]: parseCost(values[f.key]) })}
                className="h-6 text-[10px] px-1"
              />
            ))}
          </div>
          <div className="grid grid-cols-[2.5rem_1fr_1fr_1fr] items-center gap-1">
            <span className="text-[9px] text-muted-foreground">New</span>
            {COST_FIELD_META.slice(3, 6).map((f) => (
              <Input
                key={f.key}
                type="number"
                min={0}
                step="0.01"
                title={f.title}
                placeholder={f.label}
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                onBlur={() => onUpdateCost(task.id, { [f.key]: parseCost(values[f.key]) })}
                className="h-6 text-[10px] px-1"
              />
            ))}
          </div>
          <div className="grid grid-cols-[2.5rem_1fr_1fr] items-center gap-1 pt-0.5">
            <span className="text-[9px] text-muted-foreground">Contract</span>
            <Input
              type="date"
              title="Current contract/warranty start date"
              value={contractDates.contractStartDate}
              onChange={(e) => setContractDates((v) => ({ ...v, contractStartDate: e.target.value }))}
              onBlur={() =>
                onUpdateCost(task.id, {
                  contractStartDate: contractDates.contractStartDate || null,
                })
              }
              className="h-6 text-[10px] px-1"
            />
            <Input
              type="date"
              title="Current contract/warranty end date - when replacement needs to happen"
              value={contractDates.contractEndDate}
              onChange={(e) => setContractDates((v) => ({ ...v, contractEndDate: e.target.value }))}
              onBlur={() =>
                onUpdateCost(task.id, {
                  contractEndDate: contractDates.contractEndDate || null,
                })
              }
              className="h-6 text-[10px] px-1"
            />
          </div>
        </div>
      )}
    </div>
  );
}
