"use client";

import * as React from "react";
import Link from "next/link";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { moveProjectStage, savePipelineProject } from "@/app/actions/platform";
import { Field, FormDialog, NativeSelect, TextInput, useAction } from "@/components/platform/form-controls";
import { Pill, formatDate, money } from "@/components/platform/ui";
import { PIPELINE_STAGE, PROJECT_SOURCE } from "@/lib/platform-constants";
import type { PipelineRow } from "@/lib/pipeline";
import { cn } from "@/lib/utils";
import { CommercialTotals } from "@/components/workspace/commercial-fields";

const STAGE_HEAD: Record<string, string> = {
  FLAGGED: "bg-brand-pink text-white",
  LIVE_PROJECT: "bg-brand-cyan text-navy",
  QUOTING: "bg-brand-purple text-white",
  FORECAST: "bg-brand-blue text-white",
  WON: "bg-brand-green text-white",
  CLOSED_LOST: "bg-brand-slate text-white",
};

const annual = (r: Pick<PipelineRow, "oneOff" | "monthly">) => r.oneOff === null || r.monthly === null ? null : r.oneOff + r.monthly * 12;

export function PipelineDialog({
  trigger,
  row,
  clients,
  fixedClientId,
}: {
  trigger: React.ReactElement;
  row?: PipelineRow;
  clients?: { id: string; name: string }[];
  fixedClientId?: string;
}) {
  return (
    <FormDialog trigger={trigger} title={row ? "Edit opportunity" : "New opportunity"} action={savePipelineProject} success={row ? "Updated" : "Opportunity created"}>
      {row ? <input type="hidden" name="id" value={row.id} /> : null}
      {row ? null : fixedClientId ? (
        <input type="hidden" name="clientId" value={fixedClientId} />
      ) : (
        <Field label="Client">
          <NativeSelect name="clientId" required defaultValue="" placeholder="Choose a client" options={(clients ?? []).map((c) => ({ value: c.id, label: c.name }))} />
        </Field>
      )}
      <Field label="Name">
        <TextInput name="name" required defaultValue={row?.name ?? ""} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Stage">
          <NativeSelect name="pipelineStage" defaultValue={row?.stage ?? "LIVE_PROJECT"} options={PIPELINE_STAGE.list} />
        </Field>
        {row ? (
          <Field label="Win chance %">
            <TextInput name="probability" type="number" min={0} max={100} defaultValue={row.probability} />
          </Field>
        ) : (
          <Field label="Source">
            <NativeSelect name="source" defaultValue="MANUAL" options={PROJECT_SOURCE.list} />
          </Field>
        )}
      </div>
      {!row || row.commercialSource === "LEGACY" ? <div className="grid grid-cols-2 gap-3">
        <Field label="One-off value £ (if not priced by tasks)">
          <TextInput name="capExCost" inputMode="decimal" defaultValue={row?.legacyCapExCost ?? ""} />
        </Field>
        <Field label="Monthly £">
          <TextInput name="monthlyCost" inputMode="decimal" defaultValue={row?.legacyMonthlyCost ?? ""} />
        </Field>
      </div> : <><CommercialTotals amounts={row.commercialAmounts} label={row.commercialSource === "OFFICIAL" ? "Official figures" : "Retained predictions"} /><Link className="text-sm underline" href={`/opportunities/quotes/${row.id}`}>Build / revise official quote</Link></>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Expected close">
          <TextInput name="expectedClose" type="date" defaultValue={row?.expectedClose?.slice(0, 10) ?? ""} />
        </Field>
        <Field label="Owner">
          <TextInput name="owner" defaultValue={row?.owner ?? ""} placeholder="you" />
        </Field>
      </div>
      {row && row.taskCount > 0 ? <p className="text-xs text-brand-slate">Value comes from this project&apos;s {row.taskCount} priced tasks; edit them on the project page.</p> : null}
    </FormDialog>
  );
}

export function PipelineBoard({ rows, showClient, clients, stageFilter = "" }: { rows: PipelineRow[]; showClient: boolean; clients?: { id: string; name: string }[]; stageFilter?: string }) {
  const { call } = useAction();
  const items = rows;
  const [clientFilter, setClientFilter] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const owners = [...new Set(rows.map((r) => r.owner).filter(Boolean))] as string[];

  async function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    const stage = e.over ? String(e.over.id) : null;
    const item = items.find((o) => o.id === id);
    if (!stage || !item || item.stage === stage) return;
    await call(() => moveProjectStage(id, stage), `Moved to ${PIPELINE_STAGE.label(stage)}`);
  }

  const visible = items.filter((o) => (!clientFilter || o.clientId === clientFilter) && (!owner || o.owner === owner) && (!stageFilter || o.stage === stageFilter));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {showClient && clients ? (
          <NativeSelect className="w-56 bg-white" value={clientFilter} onChange={(e) => setClientFilter(e.target.value)} placeholder="All clients" options={clients.map((c) => ({ value: c.id, label: c.name }))} />
        ) : null}
        {owners.length ? <NativeSelect className="w-48 bg-white" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="All owners" options={owners.map((o) => ({ value: o, label: o }))} /> : null}
        <p className="text-xs text-brand-slate">Year-one sell = upfront + 12 monthly sells; not contract term. Unknown values excluded. Apply an official quote before Quoting.</p>
      </div>
      <DndContext id="pipeline-board" sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid auto-cols-[minmax(230px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-3">
          {PIPELINE_STAGE.list.filter((stage) => !stageFilter || stage.value === stageFilter).map((stage) => {
            const cards = visible.filter((o) => o.stage === stage.value);
            return (
              <Column key={stage.value} id={stage.value} label={stage.label} count={cards.length} total={cards.reduce((s, o) => s + (annual(o) ?? 0), 0)}>
                {cards.map((o) => <Card key={o.id} o={o} showClient={showClient} />)}
              </Column>
            );
          })}
        </div>
      </DndContext>
    </div>
  );
}

function Column({ id, label, count, total, children }: { id: string; label: string; count: number; total: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={cn("flex min-h-[420px] flex-col overflow-hidden rounded-2xl border bg-white transition", isOver && "ring-2 ring-brand-purple")}>
      <div className={cn("px-3 py-2.5", STAGE_HEAD[id])}>
        <p className="text-xs font-black uppercase tracking-wider">{label} <span className="opacity-75">({count})</span></p>
        <p className="text-lg font-black tabular-nums">{money.format(total)}</p>
      </div>
      <div className="flex-1 space-y-2 bg-ice/60 p-2">{children}</div>
    </div>
  );
}

function Card({ o, showClient }: { o: PipelineRow; showClient: boolean }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: o.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn("cursor-grab rounded-xl border bg-white p-3 shadow-sm active:cursor-grabbing", isDragging && "z-10 rotate-1 shadow-xl")}
    >
      <div onPointerDown={(e) => e.stopPropagation()}>
        <Link href={`/projects/${o.id}`} className="text-sm leading-snug font-black hover:text-brand-purple">{o.name}</Link>
        {showClient ? (
          <Link href={`/clients/${o.clientId}`} className="mt-0.5 block truncate text-xs font-bold text-brand-purple hover:underline">{o.clientName}</Link>
        ) : null}
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-1">
        <span className="text-base font-black tabular-nums">{annual(o) === null ? "Unknown" : money.format(annual(o)!)}</span>
        <span className="text-[11px] font-bold text-brand-slate">{o.probability}%</span>
      </div>
      <p className="text-[11px] text-brand-slate">
        {o.oneOff === null ? "Unknown" : money.format(o.oneOff)} upfront + {o.monthly === null ? "Unknown" : money.format(o.monthly)}/mo · {o.commercialSource === "OFFICIAL" ? "official quote" : o.commercialSource === "PREDICTION" ? "prediction" : "legacy"}
      </p>
      <div className="mt-2 flex items-center justify-between gap-1">
        <Pill tone={PROJECT_SOURCE.tone(o.source)}>{PROJECT_SOURCE.label(o.source)}</Pill>
        <span className="text-[11px] text-brand-slate">{o.expectedClose ? formatDate(o.expectedClose) : ""}</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between" onPointerDown={(e) => e.stopPropagation()}>
        <span className="truncate text-[11px] text-brand-slate">{o.owner ?? "Unassigned"}</span>
        <Link className="text-xs underline" href={`/opportunities/quotes/${o.id}`}>Quote builder</Link>
        <PipelineDialog row={o} trigger={<Button variant="ghost" size="icon-xs" aria-label="Edit"><Pencil /></Button>} />
      </div>
    </div>
  );
}
