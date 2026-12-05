import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CyberEssentialsReadinessItem, CyberEssentialsReadinessSummary, ReadinessRequirement } from "@/lib/cyber-essentials-readiness";

function appliesToRequirement(item: CyberEssentialsReadinessItem, requirement: Exclude<ReadinessRequirement, "both">) {
  return item.requirement === requirement || item.requirement === "both";
}

function stateLabel(count: number) {
  return count === 0 ? "Ready" : "Needs work";
}

function stateClass(count: number) {
  return count === 0
    ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300"
    : "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300";
}

export function CyberEssentialsReadinessCard({
  readiness,
  aggregateView,
}: {
  readiness: CyberEssentialsReadinessSummary | null;
  aggregateView: boolean;
}) {
  if (aggregateView) {
    return (
      <div className="section-card p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldAlert className="size-4 text-primary" /> Cyber Essentials readiness
          </h2>
          <Badge variant="outline">Site scoped</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Select a site to view Cyber Essentials and Cyber Essentials Plus readiness from mapped VCTO questionnaire answers.
        </p>
        <Button className="mt-4" variant="outline" render={<Link href="/cyber-essentials-readiness" />}>
          Open readiness tab
        </Button>
      </div>
    );
  }

  if (!readiness) return null;

  const ceBlockers = readiness.blockers.filter((item) => appliesToRequirement(item, "cyber-essentials"));
  const cePlusBlockers = readiness.blockers.filter((item) => appliesToRequirement(item, "cyber-essentials-plus"));
  const conflictCount = readiness.blockers.filter((item) => item.isConflict).length;

  return (
    <Link href="/cyber-essentials-readiness" className="block rounded-3xl transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
      <div className="section-card p-4">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldAlert className="size-4 text-primary" /> Cyber Essentials readiness
          </h2>
          <Badge variant="outline" className={stateClass(ceBlockers.length + cePlusBlockers.length)}>
            {stateLabel(ceBlockers.length + cePlusBlockers.length)}
          </Badge>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border bg-background/70 p-3">
            <p className="text-lg font-semibold tabular-nums">{ceBlockers.length}</p>
            <p className="text-[11px] text-muted-foreground">CE failing / unknown</p>
          </div>
          <div className="rounded-2xl border bg-background/70 p-3">
            <p className="text-lg font-semibold tabular-nums">{cePlusBlockers.length}</p>
            <p className="text-[11px] text-muted-foreground">CE Plus failing / unknown</p>
          </div>
          <div className="rounded-2xl border bg-background/70 p-3">
            <p className="text-lg font-semibold tabular-nums">{conflictCount}</p>
            <p className="text-[11px] text-muted-foreground">Audit conflicts</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Opens the dedicated readiness tab with separate CE / CE Plus questionnaire requirements.
        </p>
      </div>
    </Link>
  );
}
