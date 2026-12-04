import { IspmPriorityActions } from "@/components/assessments/ispm-priority-actions";
import type { IspmPriorityItem } from "@/lib/ispm-reporting";

interface IsmpDashboardProps {
  title: string;
  description: string;
  clientName: string;
  scoredLineItemCount: number;
  totalLineItemCount: number;
  averageScore: number | null;
  lowScoreCount: number;
  compliantCount: number;
  nonCompliantCount: number;
  manualCount: number;
  complianceRate: number | null;
  activeProjects: number;
  newLineItemCount: number;
  priorityItems: IspmPriorityItem[];
  projectOptions: { id: string; name: string }[];
}

export function IsmpDashboard({
  title,
  description,
  clientName,
  scoredLineItemCount,
  totalLineItemCount,
  averageScore,
  lowScoreCount,
  compliantCount,
  nonCompliantCount,
  manualCount,
  complianceRate,
  activeProjects,
  newLineItemCount,
  priorityItems,
  projectOptions,
}: IsmpDashboardProps) {
  const completion =
    totalLineItemCount > 0 ? Math.round((scoredLineItemCount / totalLineItemCount) * 100) : 0;

  const statCards = [
    { label: "Stored controls", value: totalLineItemCount.toLocaleString(), hint: "Existing control records retained in the app" },
    { label: "Scored controls", value: scoredLineItemCount.toLocaleString(), hint: "Controls mapped to a numerical score (1-5)" },
    { label: "Scoring coverage", value: `${completion}%`, hint: `${scoredLineItemCount}/${totalLineItemCount} controls include a score` },
    { label: "Compliant", value: compliantCount.toLocaleString(), hint: "Controls marked compliant in imported reports" },
    { label: "Non-compliant", value: nonCompliantCount.toLocaleString(), hint: "Controls currently failing compliance checks" },
    { label: "Manual review", value: manualCount.toLocaleString(), hint: "Controls requiring manual verification" },
    { label: "Average score", value: averageScore != null ? `${averageScore.toFixed(1)} / 5` : "—", hint: "Average across scored controls" },
    { label: "Low-scoring controls", value: lowScoreCount.toLocaleString(), hint: "Controls with score 1-2 needing attention" },
    { label: "Compliance rate", value: complianceRate != null ? `${Math.round(complianceRate * 100)}%` : "—", hint: "Compliant controls / all status-classified controls" },
    { label: "New controls detected", value: newLineItemCount.toLocaleString(), hint: "First seen in the most recent import run" },
    { label: "Active projects", value: activeProjects.toLocaleString(), hint: "Planned or active remediation projects" },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border bg-card p-6 space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
        <h1 className="text-2xl font-semibold">{clientName}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-lg border bg-card p-4 space-y-1.5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{s.label}</p>
            <p className="text-2xl font-semibold tabular-nums">{s.value}</p>
            <p className="text-xs text-muted-foreground">{s.hint}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border bg-card p-4 space-y-3">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">Priority line items</p>
        <div className="rounded-md border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1.5">
          <p className="font-medium text-foreground">How priority is calculated</p>
          <p>High priority: Non-Compliant status, or score 1-2 when no status is available.</p>
          <p>Medium priority: Manual Review status, or score 3 when no status is available.</p>
          <p>Not listed as priority: Compliant / Not Applicable, or score 4-5.</p>
          <p>Alignment badges are an overlay only — they do not change any ISPM, Unleashed or Cyber Control answers.</p>
        </div>
        {priorityItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No stored non-compliant or manual-review findings are available for this scope.
          </p>
        ) : (
          <IspmPriorityActions items={priorityItems} projectOptions={projectOptions} />
        )}
      </div>
    </div>
  );
}
