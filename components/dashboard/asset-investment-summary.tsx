import type { AssetCostTotals } from "@/lib/flagged-items";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

/**
 * Shows the current asset investment recorded directly against the audited
 * estate (hardware + software/support CapEx, plus monthly running cost),
 * independent of whether any of it has been pulled into a replacement
 * project yet.
 */
export function AssetInvestmentSummary({ totals }: { totals: AssetCostTotals }) {
  if (totals.assetsWithCostData === 0) return null;

  const capEx = totals.hardwareCost + totals.softwareCost;

  return (
    <div className="section-card space-y-4 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Current Asset Investment</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Original CapEx and monthly running cost recorded against the audited estate.
          </p>
        </div>
        <span className="rounded-full border border-border/70 bg-background/70 px-3 py-1 text-xs text-muted-foreground">
          {totals.assetsWithCostData} assets costed
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
          <p className="text-xs text-muted-foreground">Total asset investment</p>
          <p className="mt-1 text-lg font-semibold">{currencyFormatter.format(capEx)}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
          <p className="text-xs text-muted-foreground">Hardware CapEx</p>
          <p className="mt-1 text-lg font-semibold">{currencyFormatter.format(totals.hardwareCost)}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
          <p className="text-xs text-muted-foreground">Software/support CapEx</p>
          <p className="mt-1 text-lg font-semibold">{currencyFormatter.format(totals.softwareCost)}</p>
        </div>
        <div className="rounded-2xl border border-border/70 bg-background/70 p-3">
          <p className="text-xs text-muted-foreground">Monthly running cost</p>
          <p className="mt-1 text-lg font-semibold">{currencyFormatter.format(totals.monthlyCost)}</p>
        </div>
      </div>
    </div>
  );
}
