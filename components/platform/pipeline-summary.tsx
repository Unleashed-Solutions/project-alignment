import { MetricCard } from "@/components/dashboard/focused-dashboard";
import { money } from "@/components/platform/ui";
import { OPEN_STAGES, PIPELINE_STAGE } from "@/lib/platform-constants";
import { dealValue, summarisePipeline, type PipelineRow } from "@/lib/pipeline";

const BAR: Record<string, string> = {
  FLAGGED: "bg-brand-pink",
  LIVE_PROJECT: "bg-brand-cyan",
  QUOTING: "bg-brand-purple",
  FORECAST: "bg-brand-blue",
};

export function PipelineSummary({ rows }: { rows: PipelineRow[] }) {
  const s = summarisePipeline(rows);
  const byStage = OPEN_STAGES.map((stage) => ({ stage, value: rows.filter((r) => r.stage === stage).reduce((t, r) => t + (dealValue(r) ?? 0), 0) }));
  const max = Math.max(1, ...byStage.map((b) => b.value));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Open pipeline (year one)" value={money.format(s.openValue)} detail={`${s.openCount} opportunities · ${s.unknownCount} unknown values excluded`} tone="info" />
        <MetricCard label="Weighted forecast" value={money.format(s.weighted)} detail="value × win chance" />
        <MetricCard label="Recurring in pipeline" value={`${money.format(s.openMonthly)}/mo`} detail={`${s.unknownMonthlyCount} unknown monthly values excluded`} tone="info" />
        <MetricCard label="Won (year one)" value={money.format(s.wonValue)} detail={`${s.wonCount} deals · ${s.wonUnknownCount} unknown excluded`} tone="good" />
        <MetricCard label="Win rate" value={s.winRate !== null ? `${s.winRate}%` : "—"} detail={`${s.wonCount} won · ${s.lostCount} closed lost`} tone="warning" />
      </div>
      <p className="text-xs text-muted-foreground">Year-one annualisation = upfront sell + 12 monthly sells, not an assumed contract term. Official quote figures override predictions; unquoted legacy records retain their previous pricing basis. Whole-contract cost, sell and GP use the explicit term in the quote builder.</p>
      <div className="rounded-2xl border bg-white p-4">
        <p className="mb-3 text-[11px] font-black uppercase tracking-[0.16em] text-brand-slate">Open pipeline by stage</p>
        <div className="space-y-2">
          {byStage.map((b) => (
            <div key={b.stage} className="grid grid-cols-[110px_1fr_110px] items-center gap-3 text-sm">
              <span className="font-bold">{PIPELINE_STAGE.label(b.stage)}</span>
              <div className="h-3 overflow-hidden rounded-full bg-ice">
                <div className={`h-full rounded-full ${BAR[b.stage]}`} style={{ width: `${(b.value / max) * 100}%` }} />
              </div>
              <span className="text-right font-black tabular-nums">{money.format(b.value)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
