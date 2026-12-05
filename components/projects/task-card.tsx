"use client";

import * as React from "react";
import { useDraggable } from "@dnd-kit/core";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, CalendarClock, PoundSterling, ChevronDown, CalendarRange, User } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TaskItem, TaskCostFields } from "@/components/projects/kanban-board";
import { TASK_STATUS_OPTIONS } from "@/lib/enums";
import { workflowHours } from "@/lib/workflow-input";

type NumericCostKey =
  | "oldHardwareCost"
  | "oldSoftwareCost"
  | "oldSupportCost"
  | "oldMonthlyCost"
  | "oldQuantity"
  | "newHardwareCost"
  | "newSoftwareCost"
  | "newSupportCost"
  | "newMonthlyCost"
  | "newQuantity";

const COST_FIELD_META: { key: NumericCostKey; label: string; title: string }[] = [
  { key: "oldHardwareCost", label: "HW", title: "Current hardware cost (per unit)" },
  { key: "oldSoftwareCost", label: "SW", title: "Current software cost (per unit)" },
  { key: "oldSupportCost", label: "Sup", title: "Current support cost (per unit)" },
  { key: "oldMonthlyCost", label: "/mo", title: "Current monthly recurring cost (per unit)" },
  { key: "oldQuantity", label: "Qty", title: "Current quantity" },
  { key: "newHardwareCost", label: "HW", title: "New hardware replacement cost (per unit)" },
  { key: "newSoftwareCost", label: "SW", title: "New software cost (per unit)" },
  { key: "newSupportCost", label: "Sup", title: "New support cost (per unit)" },
  { key: "newMonthlyCost", label: "/mo", title: "New monthly recurring cost (per unit)" },
  { key: "newQuantity", label: "Qty", title: "New quantity (e.g. replacing 1 server with 2)" },
];

function toStr(v: number | null) {
  return v != null ? String(v) : "";
}

function costPlaceholder(field: NumericCostKey) {
  if (field === "newSoftwareCost" || field === "newSupportCost") return "UNK";
  return field === "oldQuantity" || field === "newQuantity" ? "Qty" : COST_FIELD_META.find((meta) => meta.key === field)?.label;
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
  overlay = false,
}: {
  task: TaskItem;
  onDelete: (id: string) => void;
  onUpdateCost: (id: string, costs: Partial<TaskCostFields>) => void;
  /** Render a static, non-interactive preview for use inside a DragOverlay (avoids double-registering the same draggable id). */
  overlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: overlay ? `${task.id}-overlay-preview` : task.id,
    data: task,
    disabled: overlay,
  });

  const [open, setOpen] = React.useState(false);
  const [values, setValues] = React.useState<Record<NumericCostKey, string>>({
    oldHardwareCost: toStr(task.oldHardwareCost),
    oldSoftwareCost: toStr(task.oldSoftwareCost),
    oldSupportCost: toStr(task.oldSupportCost),
    oldMonthlyCost: toStr(task.oldMonthlyCost),
    oldQuantity: toStr(task.oldQuantity),
    newHardwareCost: toStr(task.newHardwareCost),
    newSoftwareCost: toStr(task.newSoftwareCost),
    newSupportCost: toStr(task.newSupportCost),
    newMonthlyCost: toStr(task.newMonthlyCost),
    newQuantity: toStr(task.newQuantity),
  });
  const [contractDates, setContractDates] = React.useState({
    contractStartDate: toDateInputStr(task.contractStartDate),
    contractEndDate: toDateInputStr(task.contractEndDate),
  });
  const [taskDates, setTaskDates] = React.useState({
    startDate: toDateInputStr(task.startDate),
    dueDate: toDateInputStr(task.dueDate),
  });
  const [taskMeta, setTaskMeta] = React.useState({
    groupName: task.groupName ?? "",
    assignee: task.assignee ?? "",
  });
  const [editOpen, setEditOpen] = React.useState(false);
  const [editValues, setEditValues] = React.useState({
    title: task.title,
    description: task.description ?? "",
    notes: task.notes ?? "",
    groupName: task.groupName ?? "",
    assignee: task.assignee ?? "",
    criticality: task.criticality,
    plannedHours: toStr(task.plannedHours ?? null),
    status: task.status,
    startDate: toDateInputStr(task.startDate),
    dueDate: toDateInputStr(task.dueDate),
  });
  const [editError, setEditError] = React.useState("");

  function parseCost(value: string) {
    if (value.trim() === "") return null;
    const num = Number(value);
    return Number.isNaN(num) ? null : num;
  }

  const hasAnyCost = COST_FIELD_META.some((f) => task[f.key] != null);
  const contractEndPassed = task.contractEndDate ? new Date(task.contractEndDate) < new Date() : false;

  const oldQty = task.oldQuantity ?? 1;
  const newQty = task.newQuantity ?? 1;
  const oldTotalCapEx = ((task.oldHardwareCost ?? 0) + (task.oldSoftwareCost ?? 0) + (task.oldSupportCost ?? 0)) * oldQty;
  const newTotalCapEx = ((task.newHardwareCost ?? 0) + (task.newSoftwareCost ?? 0) + (task.newSupportCost ?? 0)) * newQty;

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  function saveTaskEdit() {
    let plannedHours: number | null;
    try { plannedHours = workflowHours(editValues.plannedHours === "" ? null : Number(editValues.plannedHours)); }
    catch (error) { setEditError(error instanceof Error ? error.message : "Invalid planned hours."); return; }
    setEditError("");
    onUpdateCost(task.id, {
      title: editValues.title.trim() || task.title,
      description: editValues.description || null,
      notes: editValues.notes || null,
      groupName: editValues.groupName || null,
      assignee: editValues.assignee || null,
      plannedHours,
      criticality: editValues.criticality,
      status: editValues.status,
      startDate: editValues.startDate || null,
      dueDate: editValues.dueDate || null,
    });
    setEditOpen(false);
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-lg border bg-card p-3 space-y-1.5 group",
        isDragging && "opacity-50 z-50 shadow-lg",
        overlay && "shadow-xl cursor-grabbing rotate-1"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div
          {...listeners}
          {...attributes}
          className="cursor-grab active:cursor-grabbing flex-1 min-w-0"
          onClick={() => setEditOpen(true)}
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
        {task.groupName && (
          <Badge variant="outline" className="text-[10px]">
            {task.groupName}
          </Badge>
        )}
        {task.criticality === "CRITICAL" && (
          <Badge className="text-[10px] bg-red-600 hover:bg-red-600 text-white border-red-700">
            Critical
          </Badge>
        )}
        {task.assignee && (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <User className="size-3" /> {task.assignee}
          </span>
        )}
        {task.plannedHours != null && <span className="text-[10px] text-muted-foreground">{task.plannedHours} planned hours</span>}
        {task.origin === "CYBER_QUESTIONNAIRE" ? (
          <Badge
            variant="outline"
            className="text-[10px] border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400"
          >
            Cyber Questionnaire
          </Badge>
        ) : (
          <Badge variant="outline" className="text-[10px]">
            {task.origin === "PRESALES" ? "Pre-sales Scope of Works" : "Audit"}
          </Badge>
        )}
        {task.dueDate && (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <CalendarClock className="size-3" /> {format(new Date(task.dueDate), "dd MMM")}
          </span>
        )}
        {task.startDate && (
          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
            Start {format(new Date(task.startDate), "dd MMM")}
          </span>
        )}
        {task.status === "DONE" && task.completedAt && task.dueDate && (
          <Badge
            className={cn(
              "text-[10px]",
              new Date(task.completedAt) <= new Date(task.dueDate)
                ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                : "bg-red-600 hover:bg-red-600 text-white"
            )}
          >
            {new Date(task.completedAt) <= new Date(task.dueDate) ? "On time" : "Late"}
          </Badge>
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
          <div className="grid grid-cols-[2.2rem_1fr_1fr_1fr_1fr_2rem] items-center gap-1">
            <span className="text-[9px] text-muted-foreground">Current</span>
            {COST_FIELD_META.slice(0, 5).map((f) => (
              <Input
                key={f.key}
                type="number"
                min={0}
                step={f.key === "oldQuantity" ? "1" : "0.01"}
                title={f.title}
                placeholder={f.label}
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                onBlur={() => onUpdateCost(task.id, { [f.key]: parseCost(values[f.key]) })}
                className="h-6 text-[10px] px-1"
              />
            ))}
          </div>
          <div className="grid grid-cols-[2.2rem_1fr_1fr_1fr_1fr_2rem] items-center gap-1">
            <span className="text-[9px] text-muted-foreground">New</span>
            {COST_FIELD_META.slice(5, 10).map((f) => (
              <Input
                key={f.key}
                type="number"
                min={0}
                step={f.key === "newQuantity" ? "1" : "0.01"}
                title={f.title}
                placeholder={costPlaceholder(f.key)}
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                onBlur={() => onUpdateCost(task.id, { [f.key]: parseCost(values[f.key]) })}
                className="h-6 text-[10px] px-1"
              />
            ))}
          </div>
          {(oldTotalCapEx > 0 || newTotalCapEx > 0) && (
            <p className="text-[9px] text-muted-foreground pl-[2.2rem]">
              Total CapEx: {oldTotalCapEx.toFixed(0)} → {newTotalCapEx.toFixed(0)} (HW+SW+Support × Qty)
            </p>
          )}
          <div className="grid grid-cols-[2.2rem_1fr_1fr] items-center gap-1 pt-0.5">
            <span className="text-[9px] text-muted-foreground">Task</span>
            <Input
              type="date"
              title="Task start date"
              value={taskDates.startDate}
              onChange={(e) => setTaskDates((v) => ({ ...v, startDate: e.target.value }))}
              onBlur={() =>
                onUpdateCost(task.id, {
                  startDate: taskDates.startDate || null,
                })
              }
              className="h-6 text-[10px] px-1"
            />
            <Input
              type="date"
              title="Task end date"
              value={taskDates.dueDate}
              onChange={(e) => setTaskDates((v) => ({ ...v, dueDate: e.target.value }))}
              onBlur={() =>
                onUpdateCost(task.id, {
                  dueDate: taskDates.dueDate || null,
                })
              }
              className="h-6 text-[10px] px-1"
            />
          </div>
          <div className="grid grid-cols-[2.2rem_1fr_1fr] items-center gap-1 pt-0.5">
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
          <div className="grid grid-cols-[2.2rem_1fr_1fr] items-center gap-1 pt-0.5">
            <span className="text-[9px] text-muted-foreground">Owner</span>
            <Input
              type="text"
              placeholder="Task group"
              value={taskMeta.groupName}
              onChange={(e) => setTaskMeta((v) => ({ ...v, groupName: e.target.value }))}
              onBlur={() => onUpdateCost(task.id, { groupName: taskMeta.groupName || null })}
              className="h-6 text-[10px] px-1"
            />
            <Input
              type="text"
              placeholder="Engineer"
              value={taskMeta.assignee}
              onChange={(e) => setTaskMeta((v) => ({ ...v, assignee: e.target.value }))}
              onBlur={() => onUpdateCost(task.id, { assignee: taskMeta.assignee || null })}
              className="h-6 text-[10px] px-1"
            />
          </div>
          <div className="flex items-center gap-2 pl-[2.2rem] pt-0.5">
            <Checkbox
              checked={task.criticality === "CRITICAL"}
              onCheckedChange={(v) =>
                onUpdateCost(task.id, { criticality: Boolean(v) ? "CRITICAL" : "STANDARD" })
              }
              id={`critical-${task.id}`}
            />
            <label htmlFor={`critical-${task.id}`} className="text-[10px] text-muted-foreground">
              Critical task
            </label>
          </div>
        </div>
      )}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit task</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              value={editValues.title}
              onChange={(e) => setEditValues((v) => ({ ...v, title: e.target.value }))}
              placeholder="Task title"
            />
            <Textarea
              rows={2}
              value={editValues.description}
              onChange={(e) => setEditValues((v) => ({ ...v, description: e.target.value }))}
              placeholder="Task description"
            />
            <Textarea
              rows={2}
              value={editValues.notes}
              onChange={(e) => setEditValues((v) => ({ ...v, notes: e.target.value }))}
              placeholder="Engineer notes"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                value={editValues.groupName}
                onChange={(e) => setEditValues((v) => ({ ...v, groupName: e.target.value }))}
                placeholder="Task group"
              />
              <Input
                value={editValues.assignee}
                onChange={(e) => setEditValues((v) => ({ ...v, assignee: e.target.value }))}
                placeholder="Engineer"
              />
            </div>
            <label className="block text-sm">Planned hours (blank = not allocated)<Input type="number" min={0} max={10000} step="any" value={editValues.plannedHours} onChange={(e) => setEditValues((v) => ({ ...v, plannedHours: e.target.value }))} /></label>
            {editError && <p role="alert" className="text-sm text-red-600">{editError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <Select
                value={editValues.status}
                onValueChange={(value) => {
                  if (!value) return;
                  setEditValues((v) => ({ ...v, status: value }));
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {TASK_STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={editValues.criticality}
                onValueChange={(value) =>
                  setEditValues((v) => ({ ...v, criticality: value as "STANDARD" | "CRITICAL" }))
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Criticality" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="STANDARD">Standard</SelectItem>
                  <SelectItem value="CRITICAL">Critical</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="date"
                value={editValues.startDate}
                onChange={(e) => setEditValues((v) => ({ ...v, startDate: e.target.value }))}
              />
              <Input
                type="date"
                value={editValues.dueDate}
                onChange={(e) => setEditValues((v) => ({ ...v, dueDate: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveTaskEdit}>Save task</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
