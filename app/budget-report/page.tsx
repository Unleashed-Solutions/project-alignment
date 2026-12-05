import { Banknote } from "lucide-react";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { getBudgetReport, type BudgetArea, type BudgetLine } from "@/lib/budget-report";
import { Badge } from "@/components/ui/badge";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

const preciseCurrencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function money(value: number, precise = false) {
  return (precise ? preciseCurrencyFormatter : currencyFormatter).format(value);
}

function SummaryCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function BudgetLinesTable({ title, lines, recurring }: { title: string; lines: BudgetLine[]; recurring?: boolean }) {
  return (
    <section className="rounded-2xl border bg-card">
      <div className="border-b px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
      </div>
      {lines.length === 0 ? (
        <p className="px-4 py-8 text-sm text-muted-foreground">No calculated budget lines for this section yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium">Product</th>
                <th className="px-4 py-2 text-left font-medium">Specification / basis</th>
                <th className="px-4 py-2 text-right font-medium">Qty</th>
                <th className="px-4 py-2 text-right font-medium">Unit</th>
                <th className="px-4 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={`${line.product}-${line.basis}-${index}`} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3 font-medium">{line.product}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {line.specification && <span className="block text-foreground/80">{line.specification}</span>}
                    <span className="text-xs">{line.basis}</span>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{line.quantity.toLocaleString("en-GB")}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {money(line.unitPrice, line.unitPrice < 10)} <span className="text-muted-foreground">{line.unit.toLowerCase()}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {money(line.total, recurring)}
                    {recurring ? <span className="text-muted-foreground">/mo</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AreaBudgetSection({ area }: { area: BudgetArea }) {
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{area.label} budget</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {area.flaggedCount.toLocaleString("en-GB")} flagged item{area.flaggedCount === 1 ? "" : "s"} included.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-right text-xs">
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <span className="block text-muted-foreground">One-off</span>
            <strong className="tabular-nums">{money(area.totals.oneOff)}</strong>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <span className="block text-muted-foreground">Monthly</span>
            <strong className="tabular-nums">{money(area.totals.monthly, true)}/mo</strong>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <span className="block text-muted-foreground">Year 1</span>
            <strong className="tabular-nums">{money(area.totals.yearOne)}</strong>
          </div>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <BudgetLinesTable title="One-off budget" lines={area.oneOffLines} />
        <BudgetLinesTable title="Monthly services" lines={area.monthlyLines} recurring />
      </div>

      {area.unpricedFindings.length > 0 && (
        <div className="rounded-2xl border bg-background">
          <div className="border-b px-4 py-3">
            <h3 className="font-semibold">Flagged items not yet priced</h3>
            <p className="mt-1 text-xs text-muted-foreground">Included in scope, but not added to totals until a pricebook item exists.</p>
          </div>
          <div className="divide-y">
            {area.unpricedFindings.map((finding) => (
              <div key={`${finding.area}-${finding.label}`} className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[1fr_120px]">
                <span>
                  <strong>{finding.label}</strong>
                  <span className="block text-xs text-muted-foreground">{finding.reason}</span>
                </span>
                <span className="text-right font-semibold tabular-nums">{finding.quantity.toLocaleString("en-GB")}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default async function BudgetReportPage() {
  const currentClient = await getCurrentClient();
  if (!currentClient) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <h1 className="text-2xl font-semibold">Budget Report</h1>
        <p className="mt-2 text-sm text-muted-foreground">Select a client to calculate a budget report.</p>
      </div>
    );
  }

  const currentSite = await getCurrentSite(currentClient.id);
  const report = await getBudgetReport(currentClient.id, currentSite?.id ?? null);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Banknote className="size-6 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight">Budget Report</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {report.scopeName} pricing for flagged findings plus any projects or project tasks with assigned costs.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <SummaryCard label="Budget scope" value={report.flaggedItemCount.toLocaleString("en-GB")} hint="Flagged rows and costed project lines included" />
        <SummaryCard label="One-off budget" value={money(report.totals.oneOff)} hint="Priced flagged CapEx" />
        <SummaryCard label="Monthly services" value={`${money(report.totals.monthly, true)}/mo`} hint="Priced flagged cyber services" />
        <SummaryCard label="Year 1 total" value={money(report.totals.yearOne)} hint="One-off plus 12 months recurring" />
      </div>

      {report.brilliantBasicsPriorities.length > 0 && (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700/70 dark:bg-amber-950/30 dark:text-amber-100">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
             <h2 className="font-semibold">Brilliant Basics priority</h2>
             <p className="mt-1 text-sm">
               The following flagged cyber controls are part of Brilliant Basics and should be prioritised before lower-impact remediation.
             </p>
            </div>
            <Badge variant="secondary">{report.brilliantBasicsPriorities.length} priority item{report.brilliantBasicsPriorities.length === 1 ? "" : "s"}</Badge>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {report.brilliantBasicsPriorities.map((item) => (
             <div key={item.controlArea} className="rounded-xl bg-background/70 p-3 text-sm">
               <strong>{item.controlArea}</strong>
               <span className="mt-1 block text-xs">{item.priorityReason}</span>
             </div>
            ))}
          </div>
        </section>
      )}

      <div className="space-y-4">
        {report.areaBudgets.map((area) => (
          <AreaBudgetSection key={area.key} area={area} />
        ))}
      </div>

      {report.unpricedFindings.length > 0 && (
        <section className="rounded-2xl border bg-card">
          <div className="border-b px-4 py-3">
            <h2 className="font-semibold">All flagged items not yet priced</h2>
            <p className="mt-1 text-xs text-muted-foreground">These are included in the report scope but excluded from totals until a pricebook item exists.</p>
          </div>
          <div className="divide-y">
            {report.unpricedFindings.map((finding) => (
              <div key={`${finding.area}-${finding.label}`} className="grid gap-2 px-4 py-3 text-sm md:grid-cols-[160px_1fr_120px]">
                <span className="font-medium">{finding.area}</span>
                <span>
                  {finding.label}
                  <span className="block text-xs text-muted-foreground">{finding.reason}</span>
                </span>
                <span className="text-right font-semibold tabular-nums">{finding.quantity.toLocaleString("en-GB")}</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
