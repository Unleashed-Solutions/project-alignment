import { cn } from "@/lib/utils";

export interface EstateTotals {
  oldHardware: number;
  oldSoftware: number;
  oldSupport: number;
  oldMonthly: number;
  newHardware: number;
  newSoftware: number;
  newSupport: number;
  newMonthly: number;
  additionalCapEx: number;
  additionalMonthly: number;
}

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

export function EstateInvestmentSummary({ totals }: { totals: EstateTotals }) {
  const oldCapEx = totals.oldHardware + totals.oldSoftware + totals.oldSupport;
  const newCapEx = totals.newHardware + totals.newSoftware + totals.newSupport + totals.additionalCapEx;
  const newMonthly = totals.newMonthly + totals.additionalMonthly;
  const capExDelta = newCapEx - oldCapEx;
  const monthlyDelta = newMonthly - totals.oldMonthly;

  const hasAnyData =
    oldCapEx > 0 || newCapEx > 0 || totals.oldMonthly > 0 || newMonthly > 0;

  if (!hasAnyData) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h2 className="text-sm font-semibold">Estate Investment Summary</h2>
      <p className="text-xs text-muted-foreground">
        Original vs. replacement CapEx and recurring costs, rolled up across every project&apos;s asset line items.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Original CapEx</p>
          <p className="font-semibold">{currencyFormatter.format(oldCapEx)}</p>
          <p className="text-[11px] text-muted-foreground">
            HW {currencyFormatter.format(totals.oldHardware)} · SW {currencyFormatter.format(totals.oldSoftware)} · Supp {currencyFormatter.format(totals.oldSupport)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Replacement CapEx</p>
          <p className="font-semibold">{currencyFormatter.format(newCapEx)}</p>
          <p className="text-[11px] text-muted-foreground">
            HW {currencyFormatter.format(totals.newHardware)} · SW {currencyFormatter.format(totals.newSoftware)} · Supp {currencyFormatter.format(totals.newSupport)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">CapEx change</p>
          <p
            className={cn(
              "font-semibold",
              capExDelta > 0 ? "text-orange-600 dark:text-orange-400" : "text-green-600 dark:text-green-400"
            )}
          >
            {capExDelta >= 0 ? "+" : ""}
            {currencyFormatter.format(capExDelta)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Current monthly cost</p>
          <p className="font-semibold">{currencyFormatter.format(totals.oldMonthly)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">New monthly cost</p>
          <p className="font-semibold">{currencyFormatter.format(newMonthly)}</p>
          <p
            className={cn(
              "text-[11px]",
              monthlyDelta > 0 ? "text-orange-600 dark:text-orange-400" : "text-green-600 dark:text-green-400"
            )}
          >
            {monthlyDelta >= 0 ? "+" : ""}
            {currencyFormatter.format(monthlyDelta)}/mo
          </p>
        </div>
      </div>
    </div>
  );
}
