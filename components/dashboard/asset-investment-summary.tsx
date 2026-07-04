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
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h2 className="text-sm font-semibold">Current Asset Investment</h2>
      <p className="text-xs text-muted-foreground">
        Original CapEx and monthly running cost recorded against the audited estate.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Total asset investment</p>
          <p className="font-semibold">{currencyFormatter.format(capEx)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Hardware CapEx</p>
          <p className="font-semibold">{currencyFormatter.format(totals.hardwareCost)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Software/support CapEx</p>
          <p className="font-semibold">{currencyFormatter.format(totals.softwareCost)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Monthly running cost</p>
          <p className="font-semibold">{currencyFormatter.format(totals.monthlyCost)}</p>
        </div>
      </div>
    </div>
  );
}
