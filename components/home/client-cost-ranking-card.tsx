import { Banknote } from "lucide-react";
import type { ClientCostRanking } from "@/lib/home-overview";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

/** Home page widget: which clients carry the biggest hardware/software/monthly cost footprint. */
export function ClientCostRankingCard({ rankings }: { rankings: ClientCostRanking[] }) {
  const top = rankings.filter((r) => r.totalCapEx > 0 || r.monthlyCost > 0).slice(0, 6);
  const maxCapEx = Math.max(1, ...top.map((r) => r.totalCapEx));

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium flex items-center gap-1.5">
          <Banknote className="size-4 text-emerald-600" /> Client asset cost ranking
        </h2>
      </div>
      {top.length === 0 ? (
        <p className="text-sm text-muted-foreground">No asset cost data recorded yet.</p>
      ) : (
        <div className="space-y-2.5">
          {top.map((r) => (
            <div key={r.clientId}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="font-medium truncate">
                  {r.clientName}
                </span>
                <span className="text-muted-foreground shrink-0">
                  {currencyFormatter.format(r.totalCapEx)} CapEx · {currencyFormatter.format(r.monthlyCost)}/mo
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-emerald-500"
                  style={{ width: `${Math.max(4, (r.totalCapEx / maxCapEx) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
