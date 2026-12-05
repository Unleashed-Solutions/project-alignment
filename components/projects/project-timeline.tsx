"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { TASK_STATUS_LABELS } from "@/lib/enums";
import { projectCalendarDay, projectDayLabel, projectTaskSchedule } from "@/lib/project-timeline";
import type { TaskItem } from "@/components/projects/kanban-board";

const STATUS_COLORS: Record<string, string> = { TODO: "bg-slate-500", IN_PROGRESS: "bg-cyan-600", DONE: "bg-emerald-600" };

export function ProjectTimeline({ tasks, projectStart, projectEnd }: {
  tasks: TaskItem[]; projectStart: string | null; projectEnd: string | null;
}) {
  const router = useRouter(), scroll = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<"DAY" | "WEEK">("WEEK");
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [dates, setDates] = useState({ startDate: "", dueDate: "" });
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false), [latestSchedule, setLatestSchedule] = useState("");
  const rows = tasks.map(task => ({ task, schedule: projectTaskSchedule(task) }));
  const bounds = [projectStart, projectEnd].map(projectCalendarDay);
  const recorded = [...bounds, ...rows.filter(row => row.schedule.kind !== "INVALID").flatMap(row => [row.schedule.start, row.schedule.end])].filter((day): day is number => day !== null);
  const first = recorded.length ? Math.min(...recorded) : null, last = recorded.length ? Math.max(...recorded) : null;
  const dayWidth = zoom === "DAY" ? 48 : 18, days = first !== null && last !== null ? last - first + 1 : 0;
  const width = Math.max(days * dayWidth + 240, 320);
  const step = Math.max(zoom === "DAY" ? 1 : 7, Math.ceil(days / 400));
  const ticks = first === null ? [] : Array.from({ length: Math.ceil(days / step) }, (_, index) => first + index * step);
  const today = projectCalendarDay(new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" }));
  const todayVisible = first !== null && last !== null && today !== null && today >= first && today <= last;

  function edit(task: TaskItem) {
    setEditing(task); setDates({ startDate: task.startDate?.slice(0, 10) ?? "", dueDate: task.dueDate?.slice(0, 10) ?? "" }); setError(""); setConflict(false); setLatestSchedule("");
  }

  async function reloadRevision() {
    if (!editing || busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/tasks/${editing.id}`);
      if (!response.ok) throw new Error("Current task could not be loaded. Your entered dates are retained.");
      const task = await response.json();
      if (task.id !== editing.id || typeof task.updatedAt !== "string" || !Number.isFinite(Date.parse(task.updatedAt))) throw new Error("Current task revision is invalid.");
      setLatestSchedule(projectTaskSchedule({ startDate: task.startDate, dueDate: task.dueDate }).label);
      setEditing(current => current ? { ...current, updatedAt: task.updatedAt } : null);
      setConflict(false);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Current task could not be loaded."); }
    finally { setBusy(false); }
  }

  async function save() {
    if (!editing || busy || conflict) return;
    const schedule = projectTaskSchedule({ startDate: dates.startDate || null, dueDate: dates.dueDate || null });
    if (schedule.kind === "INVALID") { setError(schedule.label); return; }
    if (!editing.updatedAt) { setError("Task revision is missing. Reload before saving."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/tasks/${editing.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...dates, expectedUpdatedAt: editing.updatedAt }) });
      if (!response.ok) { if (response.status === 409) setConflict(true); const body = await response.json(); throw new Error(body.error ?? "Schedule could not be saved."); }
      setEditing(null); router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Schedule could not be saved."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 className="font-semibold">Project Gantt</h3><p className="text-xs text-muted-foreground">Recorded task dates and planned allocation, not actual hours or inferred dependencies.</p></div>
      <div className="flex gap-2">
        <Button size="sm" variant={zoom === "DAY" ? "default" : "outline"} onClick={() => setZoom("DAY")} aria-pressed={zoom === "DAY"}>Day</Button>
        <Button size="sm" variant={zoom === "WEEK" ? "default" : "outline"} onClick={() => setZoom("WEEK")} aria-pressed={zoom === "WEEK"}>Week</Button>
        <Button size="sm" variant="outline" disabled={!todayVisible} onClick={() => { if (scroll.current && first !== null && today !== null) scroll.current.scrollLeft = Math.max(0, (today - first) * dayWidth - 160); }}>Today</Button>
      </div>
    </div>
    <p className="text-xs text-muted-foreground">
      Project start: {bounds[0] !== null ? projectDayLabel(bounds[0]) : projectStart ? "Invalid recorded date" : "Not recorded"}; end: {bounds[1] !== null ? projectDayLabel(bounds[1]) : projectEnd ? "Invalid recorded date" : "Not recorded"}.
      {" "}Bars need both dates; diamonds mark a single recorded start/due date. Select a task to edit and Save its dates.
    </p>
    {!tasks.length && <p className="py-6 text-sm text-muted-foreground">No tasks yet. Add tasks through the Kanban board.</p>}
    {!!tasks.length && <div ref={scroll} className="max-h-[600px] overflow-auto rounded-md border" aria-label="Scrollable project Gantt">
      <div style={{ width: width + 224 }}>
        <div className="sticky top-0 z-30 flex h-12 border-b bg-card">
          <div className="sticky left-0 z-40 w-56 shrink-0 border-r bg-card px-3 py-3 text-sm font-semibold">Task / planned allocation</div>
          <div className="relative" style={{ width }}>
            {ticks.map(day => <span key={day} title={projectDayLabel(day)} className="absolute top-3 whitespace-nowrap border-l px-1 text-[10px] text-muted-foreground" style={{ left: (day - (first ?? day)) * dayWidth }}>{zoom === "DAY" ? projectDayLabel(day).slice(0, 6) : projectDayLabel(day)}</span>)}
            {first === null && <span className="px-3 text-xs text-muted-foreground">No recorded schedule</span>}
          </div>
        </div>
        {rows.map(({ task, schedule }) => {
          const point = schedule.start ?? schedule.end;
          const drawable = first !== null && point !== null && schedule.kind !== "INVALID";
          const left = drawable ? (point - first) * dayWidth + dayWidth / 2 : 0;
          return <div key={task.id} className="flex min-h-24 border-b last:border-b-0">
            <div className="sticky left-0 z-20 w-56 shrink-0 space-y-1 border-r bg-card p-3">
              <button className="block w-full text-left text-sm font-medium underline-offset-2 hover:underline focus-visible:underline" onClick={() => edit(task)} aria-label={`Edit schedule: ${task.title}`}>{task.title}</button>
              <Badge variant="secondary" className="text-[10px]">{TASK_STATUS_LABELS[task.status] ?? task.status}</Badge>
              <p className="text-[10px] text-muted-foreground">{task.assignee || "Unassigned"}; {task.plannedHours == null ? "planned hours not recorded" : `${task.plannedHours} planned hours`}</p>
            </div>
            <div className="relative min-h-24" style={{ width, backgroundImage: "linear-gradient(to right, var(--border) 1px, transparent 1px)", backgroundSize: `${dayWidth * (zoom === "DAY" ? 1 : 7)}px 100%` }}>
              {todayVisible && first !== null && today !== null && <div className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-pink-600" style={{ left: (today - first) * dayWidth + dayWidth / 2 }} title={`Today: ${projectDayLabel(today)}`} />}
              {drawable && <button className={`absolute top-4 h-5 border border-white/60 ${STATUS_COLORS[task.status] ?? "bg-slate-500"} ${schedule.kind === "RANGE" ? "rounded" : "w-4 rotate-45"}`} style={{ left: schedule.kind === "RANGE" ? left - dayWidth / 2 : left - 8, width: schedule.kind === "RANGE" && schedule.start !== null && schedule.end !== null ? (schedule.end - schedule.start + 1) * dayWidth : 16 }} onClick={() => edit(task)} aria-label={`${task.title}: ${schedule.label}; ${TASK_STATUS_LABELS[task.status] ?? task.status}`} title={schedule.label} />}
              <p className={`absolute top-12 text-xs ${schedule.kind === "INVALID" ? "text-red-600" : "text-muted-foreground"}`} style={{ left: drawable ? Math.max(8, left - dayWidth / 2) : 12 }}>{schedule.label}</p>
            </div>
          </div>;
        })}
      </div>
    </div>}
    <Dialog open={!!editing} onOpenChange={open => { if (!open && !busy) setEditing(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Edit task schedule</DialogTitle></DialogHeader>
        <p className="text-sm">{editing?.title}</p>
        <label className="space-y-1 text-sm">Start date<Input type="date" value={dates.startDate} onChange={event => setDates(current => ({ ...current, startDate: event.target.value }))} disabled={busy} /></label>
        <label className="space-y-1 text-sm">Due date<Input type="date" value={dates.dueDate} onChange={event => setDates(current => ({ ...current, dueDate: event.target.value }))} disabled={busy} /></label>
        <p className="text-xs text-muted-foreground">Blank is unknown, not a guessed date. Only these two dates change; assignment, status, hours, scope and pricing are preserved.</p>
        {!!error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        {conflict && <Button variant="outline" disabled={busy} onClick={reloadRevision}>Load latest revision and keep my entered dates</Button>}
        {!!latestSchedule && <p className="text-xs text-muted-foreground">Latest saved schedule: {latestSchedule}. Save dates explicitly replaces those dates with your entries above.</p>}
        <DialogFooter><Button variant="outline" disabled={busy} onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy || conflict} onClick={save}>{busy ? "Saving..." : "Save dates"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
