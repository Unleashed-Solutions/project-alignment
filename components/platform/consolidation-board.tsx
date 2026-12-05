"use client";

import * as React from "react";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Search } from "lucide-react";
import { placeCyberControl } from "@/app/actions/platform";
import { NativeSelect, TextInput, useAction } from "@/components/platform/form-controls";
import { Pill } from "@/components/platform/ui";
import type { BoardControl, Placement } from "@/lib/product-consolidation";
import { cn } from "@/lib/utils";

type Workstream = { key: string; title: string };

const COLUMNS: { id: Placement; title: string; subtitle: string; head: string }[] = [
  { id: "NONE", title: "Cyber controls", subtitle: "Not assigned to a product", head: "bg-navy text-white" },
  { id: "MICROSOFT", title: "Microsoft", subtitle: "Delivered with Microsoft licensing", head: "bg-brand-blue text-white" },
  { id: "ACRONIS", title: "Acronis", subtitle: "Delivered with Acronis Cyber Protect", head: "bg-brand-pink text-white" },
];

export function ConsolidationBoard({ controls, workstreams }: { controls: BoardControl[]; workstreams: Workstream[] }) {
  const { call } = useAction();
  const [moved, setMoved] = React.useState<Record<string, { placement: Placement; microsoftKey: string | null }>>({});
  const [q, setQ] = React.useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const items = controls.map((c) => (moved[c.id] ? { ...c, ...moved[c.id], suggested: false } : c));
  const visible = items.filter((c) => !q || `${c.name} ${c.supplier ?? ""} ${c.coverage ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const wsTitle = new Map(workstreams.map((w) => [w.key, w.title]));

  function move(id: string, placement: Placement, microsoftKey: string | null = null) {
    setMoved((prev) => ({ ...prev, [id]: { placement, microsoftKey } }));
    call(() => placeCyberControl(id, placement, microsoftKey));
  }

  function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    const target = e.over ? (String(e.over.id) as Placement) : null;
    const item = items.find((c) => c.id === id);
    if (!target || !item || (item.placement === target && !item.suggested)) return;
    move(id, target, target === "MICROSOFT" ? item.microsoftKey : null);
  }

  const suggestedCount = items.filter((c) => c.suggested).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-brand-slate" />
          <TextInput className="h-10 rounded-full bg-white pl-9" placeholder="Search cyber controls…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <p className="text-xs text-brand-slate">
          Drag each control into Microsoft or Acronis. {suggestedCount ? <><b>{suggestedCount}</b> are placed by automatic suggestion until you move them.</> : "Every control has been placed by hand."}
        </p>
      </div>
      <DndContext id="consolidation-board" sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid gap-4 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const cards = visible.filter((c) => c.placement === col.id);
            return (
              <Column key={col.id} col={col} count={cards.length}>
                {cards.map((c) => (
                  <Card key={c.id} c={c}>
                    {col.id === "MICROSOFT" ? (
                      <div onPointerDown={(e) => e.stopPropagation()} className="mt-2">
                        <NativeSelect
                          aria-label="Microsoft workstream"
                          className="h-8 bg-white text-xs"
                          value={c.microsoftKey ?? ""}
                          onChange={(e) => move(c.id, "MICROSOFT", e.target.value)}
                          options={workstreams.map((w) => ({ value: w.key, label: w.title }))}
                        />
                      </div>
                    ) : col.id === "ACRONIS" && c.acronisProduct ? (
                      <p className="mt-2 text-[11px] font-bold text-brand-pink">{c.acronisProduct}</p>
                    ) : col.id === "NONE" && c.microsoftKey ? (
                      <p className="mt-2 text-[11px] text-brand-slate">Microsoft fit: {wsTitle.get(c.microsoftKey)}</p>
                    ) : null}
                  </Card>
                ))}
              </Column>
            );
          })}
        </div>
      </DndContext>
    </div>
  );
}

function Column({ col, count, children }: { col: (typeof COLUMNS)[number]; count: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: col.id });
  return (
    <div ref={setNodeRef} className={cn("flex min-h-[520px] flex-col overflow-hidden rounded-3xl border bg-white transition", isOver && "ring-4 ring-brand-cyan/60")}>
      <div className={cn("px-5 py-4", col.head)}>
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-75">{col.subtitle}</p>
            <h2 className="text-xl font-black">{col.title}</h2>
          </div>
          <span className="text-3xl font-black tabular-nums">{count}</span>
        </div>
      </div>
      <div className="flex-1 space-y-2 bg-ice/60 p-3">{children}</div>
    </div>
  );
}

function Card({ c, children }: { c: Omit<BoardControl, "microsoftKey"> & { microsoftKey: string | null }; children?: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: c.id });
  const installed = c.installed === true ? "Installed" : c.installed === false ? "Not installed" : "Unknown";
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn("cursor-grab rounded-2xl border bg-white p-3 shadow-sm active:cursor-grabbing", isDragging && "z-10 rotate-1 shadow-xl", c.suggested && "border-dashed")}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm leading-snug font-black">{c.name}</p>
        {c.suggested ? <Pill tone="neutral">Suggested</Pill> : null}
      </div>
      <p className="mt-0.5 text-xs text-brand-slate">
        {[c.supplier, c.coverage, c.siteName].filter(Boolean).join(" · ") || "No supplier recorded"}
      </p>
      <div className="mt-2 flex flex-wrap gap-1">
        <Pill tone={c.installed === true ? "good" : c.installed === false ? "danger" : "neutral"}>{installed}</Pill>
        {c.riskRating !== "NA" ? <Pill tone={c.riskRating === "HIGH" || c.riskRating === "CRITICAL" ? "danger" : "warning"}>{c.riskRating.toLowerCase()} risk</Pill> : null}
        {c.flagged ? <Pill tone="danger">Flagged</Pill> : null}
      </div>
      {children}
    </div>
  );
}
