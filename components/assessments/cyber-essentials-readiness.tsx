"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  CyberEssentialsReadinessItem,
  CyberEssentialsReadinessSummary,
  ReadinessRequirement,
} from "@/lib/cyber-essentials-readiness";

function appliesToRequirement(item: CyberEssentialsReadinessItem, requirement: Exclude<ReadinessRequirement, "both">) {
  return item.requirement === requirement || item.requirement === "both";
}

function groupItems(items: CyberEssentialsReadinessItem[]) {
  return items.map((item) => ({ key: item.id, item, children: [] }));
}

function ReadinessList({
  items,
  empty,
  variant,
}: {
  items: CyberEssentialsReadinessItem[];
  empty: string;
  variant: "passing" | "blocking";
}) {
  const groups = groupItems(items);
  if (groups.length === 0) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }

  return (
    <div className="space-y-3">
      {groups.map(({ key, item, children }) => {
        const detailItems = children.length > 0 ? children : [item];

        return (
          <details key={key} className="group rounded-lg border bg-background">
            <summary className="cursor-pointer list-none rounded-lg p-3 marker:hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[10px]">{item.source}</Badge>
                    {variant === "blocking" && (
                      <Badge variant={item.severity === "critical" ? "destructive" : "secondary"} className="text-[10px]">
                        {item.severity}
                      </Badge>
                    )}
                    {item.isConflict && (
                      <Badge variant="destructive" className="text-[10px]">
                        Audit conflict
                      </Badge>
                    )}
                    {detailItems.length > 1 && (
                      <Badge variant="secondary" className="text-[10px]">
                        {detailItems.length} items
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="line-clamp-1 text-xs text-muted-foreground">{item.detail}</p>
                </div>
                <span className="mt-1 shrink-0 rounded-full border px-2 py-1 text-[10px] text-muted-foreground group-open:hidden">
                  Show
                </span>
                <span className="mt-1 hidden shrink-0 rounded-full border px-2 py-1 text-[10px] text-muted-foreground group-open:inline">
                  Hide
                </span>
              </div>
            </summary>
            <div className="max-h-80 space-y-2 overflow-y-auto border-t p-3">
              {detailItems.map((child) => (
                <div key={child.id} className="rounded-md border bg-muted/30 p-2">
                  <p className="text-xs font-medium">{child.title}</p>
                  <p className="text-[11px] text-muted-foreground">{child.detail}</p>
                  {variant === "blocking" && <p className="mt-1 text-[11px] font-medium">{child.action}</p>}
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}

function ReadinessDropdown({
  title,
  count,
  icon,
  badgeVariant,
  children,
}: {
  title: string;
  count: number;
  icon: React.ReactNode;
  badgeVariant: "destructive" | "secondary";
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-xl border bg-background/60">
      <summary className="cursor-pointer list-none rounded-xl p-3 marker:hidden">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {icon} {title}
          </h3>
          <div className="flex items-center gap-2">
            <Badge variant={badgeVariant}>{count}</Badge>
            <span className="rounded-full border px-2 py-1 text-[10px] text-muted-foreground group-open:hidden">Show</span>
            <span className="hidden rounded-full border px-2 py-1 text-[10px] text-muted-foreground group-open:inline">Hide</span>
          </div>
        </div>
      </summary>
      <div className="border-t p-3">
        {children}
      </div>
    </details>
  );
}

export function CyberEssentialsReadiness({ readiness }: { readiness: CyberEssentialsReadinessSummary }) {
  const ceBlockers = readiness.blockers.filter((item) => appliesToRequirement(item, "cyber-essentials"));
  const cePlusBlockers = readiness.blockers.filter((item) => appliesToRequirement(item, "cyber-essentials-plus"));
  const cePassing = readiness.passingItems.filter((item) => appliesToRequirement(item, "cyber-essentials"));
  const cePlusPassing = readiness.passingItems.filter((item) => appliesToRequirement(item, "cyber-essentials-plus"));
  const conflictCount = readiness.blockers.filter((item) => item.isConflict).length;
  const passCount = readiness.passingItems.length;

  return (
    <div className="space-y-6">
      <div className="section-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <h1 className="flex items-center gap-2 text-2xl font-semibold">
              <ShieldCheck className="size-6 text-primary" /> Cyber Essentials Readiness
            </h1>
            <p className="max-w-3xl text-sm text-muted-foreground">
              A site-level view of what is passing and failing Cyber Essentials based only on VCTO questionnaire
              requirements scored against Cyber Essentials and Cyber Essentials Plus mappings.
            </p>
            <p className="text-xs text-muted-foreground">{readiness.scopeName}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Cyber Essentials</p>
          <p className="mt-2 text-2xl font-bold">{readiness.ceGreenCount}/{readiness.ceQuestionCount}</p>
          <p className="text-xs text-muted-foreground">{ceBlockers.length} failing / unknown requirements</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Cyber Essentials Plus</p>
          <p className="mt-2 text-2xl font-bold">{readiness.cePlusGreenCount}/{readiness.cePlusQuestionCount}</p>
          <p className="text-xs text-muted-foreground">{cePlusBlockers.length} failing / unknown requirements</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Passing</p>
          <p className="mt-2 text-2xl font-bold text-emerald-600">{passCount}</p>
          <p className="text-xs text-muted-foreground">questionnaire items scored 4/5 or 5/5</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Audit conflicts</p>
          <p className="mt-2 text-2xl font-bold text-red-600">{conflictCount}</p>
          <p className="text-xs text-muted-foreground">4/5+ answers contradicted by OS evidence</p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-primary" /> Cyber Essentials readiness
            </h2>
            <Badge variant={ceBlockers.length > 0 ? "destructive" : "secondary"}>{ceBlockers.length} failing / unknown</Badge>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ReadinessDropdown
              title="Failing / unknown"
              count={ceBlockers.length}
              icon={<AlertTriangle className="size-3.5 text-red-500" />}
              badgeVariant="destructive"
            >
              <ReadinessList
                items={ceBlockers}
                empty="No Cyber Essentials blockers found for this scope."
                variant="blocking"
              />
            </ReadinessDropdown>
            <ReadinessDropdown
              title="Passing"
              count={cePassing.length}
              icon={<CheckCircle2 className="size-3.5 text-emerald-500" />}
              badgeVariant="secondary"
            >
              <ReadinessList
                items={cePassing}
                empty="No passing Cyber Essentials evidence has been recorded yet."
                variant="passing"
              />
            </ReadinessDropdown>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-primary" /> Cyber Essentials Plus readiness
            </h2>
            <Badge variant={cePlusBlockers.length > 0 ? "destructive" : "secondary"}>{cePlusBlockers.length} failing / unknown</Badge>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <ReadinessDropdown
              title="Failing / unknown"
              count={cePlusBlockers.length}
              icon={<AlertTriangle className="size-3.5 text-red-500" />}
              badgeVariant="destructive"
            >
              <ReadinessList
                items={cePlusBlockers}
                empty="No Cyber Essentials Plus blockers found for this scope."
                variant="blocking"
              />
            </ReadinessDropdown>
            <ReadinessDropdown
              title="Passing"
              count={cePlusPassing.length}
              icon={<CheckCircle2 className="size-3.5 text-emerald-500" />}
              badgeVariant="secondary"
            >
              <ReadinessList
                items={cePlusPassing}
                empty="No passing Cyber Essentials Plus evidence has been recorded yet."
                variant="passing"
              />
            </ReadinessDropdown>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
        Need to update questionnaire scores? <Link href="/assessments/cyber" className="font-medium underline">Open the VCTO Baseline Questionnaire</Link>.
      </div>
    </div>
  );
}
