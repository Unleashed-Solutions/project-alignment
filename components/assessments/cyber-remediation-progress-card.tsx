import { AlertTriangle, CheckCircle2, Clock3, FolderKanban, RotateCcw } from "lucide-react";
import type { CyberRemediationProgress, CyberRemediationProgressItem } from "@/lib/cyber-remediation-progress";
import { cn } from "@/lib/utils";

function count(progress: CyberRemediationProgress, key: Segment["key"]) {
  if (key === "notActioned") return progress.notActioned.length;
  if (key === "inProject") return progress.inProject.length;
  if (key === "pendingRescore") return progress.pendingRescore.length;
  return progress.resolved.length;
}

type Segment = {
  key: "notActioned" | "inProject" | "pendingRescore" | "resolved";
  label: string;
  detail: string;
  barClassName: string;
  toneClassName: string;
  icon: typeof AlertTriangle;
  items: (progress: CyberRemediationProgress) => CyberRemediationProgressItem[];
};

const SEGMENTS: Segment[] = [
  {
    key: "notActioned",
    label: "Not yet actioned",
    detail: "Scored 1-3 with no linked project task",
    barClassName: "bg-red-500",
    toneClassName: "text-red-700 dark:text-red-300",
    icon: AlertTriangle,
    items: (progress) => progress.notActioned,
  },
  {
    key: "inProject",
    label: "In project",
    detail: "Scored 1-3 and linked to an open task",
    barClassName: "bg-sky-500",
    toneClassName: "text-sky-700 dark:text-sky-300",
    icon: FolderKanban,
    items: (progress) => progress.inProject,
  },
  {
    key: "pendingRescore",
    label: "Remediated pending re-score",
    detail: "Task is done but score is still 1-3",
    barClassName: "bg-amber-500",
    toneClassName: "text-amber-700 dark:text-amber-300",
    icon: RotateCcw,
    items: (progress) => progress.pendingRescore,
  },
  {
    key: "resolved",
    label: "Resolved",
    detail: "Currently scored 4/5 or 5/5",
    barClassName: "bg-emerald-500",
    toneClassName: "text-emerald-700 dark:text-emerald-300",
    icon: CheckCircle2,
    items: (progress) => progress.resolved,
  },
];

function ItemPreview({ items }: { items: CyberRemediationProgressItem[] }) {
  const visible = items.slice(0, 3);
  if (visible.length === 0) return <p className="text-xs text-muted-foreground">No items in this state.</p>;
  return (
    <div className="space-y-2">
      {visible.map((item) => (
        <div key={item.key} className="rounded-lg border border-border/70 bg-background/70 p-2">
          <p className="line-clamp-1 text-xs font-medium">{item.question}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {item.section} · Score {item.score ?? "—"}/5{item.projectName ? ` · ${item.projectName}` : ""}
          </p>
        </div>
      ))}
      {items.length > visible.length ? (
        <p className="text-[11px] text-muted-foreground">
          + {(items.length - visible.length).toLocaleString("en-GB")} more
        </p>
      ) : null}
    </div>
  );
}

export function CyberRemediationProgressCard({ progress }: { progress: CyberRemediationProgress }) {
  const trackedTotal =
    progress.notActioned.length +
    progress.inProject.length +
    progress.pendingRescore.length +
    progress.resolved.length;
  const denominator = trackedTotal || 1;

  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Cyber remediation progress</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Tracks VCTO questionnaire items scored 1-3 through project action, task completion, re-score, and resolution.
          </p>
        </div>
        <div className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
          <Clock3 className="mr-1 inline size-3" />
          {progress.notScoredCount.toLocaleString("en-GB")} not scored
        </div>
      </div>

      <div className="flex h-3 overflow-hidden rounded-full bg-muted">
        {SEGMENTS.map((segment) => {
          const value = count(progress, segment.key);
          return (
            <div
              key={segment.key}
              className={cn("h-full", segment.barClassName)}
              style={{ width: `${(value / denominator) * 100}%` }}
              title={`${segment.label}: ${value}`}
            />
          );
        })}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-4">
        {SEGMENTS.map((segment) => {
          const Icon = segment.icon;
          const value = count(progress, segment.key);
          const items = segment.items(progress);
          return (
            <div key={segment.key} className="rounded-xl border bg-background/70 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className={cn("text-lg font-semibold tabular-nums", segment.toneClassName)}>
                    {value.toLocaleString("en-GB")}
                  </p>
                  <p className="text-xs font-medium">{segment.label}</p>
                </div>
                <Icon className={cn("size-4", segment.toneClassName)} />
              </div>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">{segment.detail}</p>
              <div className="mt-3">
                <ItemPreview items={items} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
