import { Badge } from "@/components/ui/badge";
import type { ClientComputeBreakdownRow, ClientComputeHealthBreakdownRow, ClientComputeSummary, ClientComputeSummaryAsset } from "@/lib/client-compute-summary";
import { cn } from "@/lib/utils";

function formatCount(value: number): string {
  return value.toLocaleString("en-GB");
}

function healthClass(status: ClientComputeHealthBreakdownRow["status"]): string {
  if (status === "good") return "text-emerald-700 dark:text-emerald-300";
  if (status === "bad") return "text-red-700 dark:text-red-300";
  return "text-amber-700 dark:text-amber-300";
}

function AssetList({ assets }: { assets: ClientComputeSummaryAsset[] }) {
  return (
    <div className="mt-2 space-y-1 rounded-lg border border-border/60 bg-card/70 p-2">
      {assets.slice(0, 20).map((asset, index) => (
        <div key={`${asset.name}-${index}`} className="text-[11px] leading-snug">
          <div className="flex items-start justify-between gap-2">
            <span className="font-medium">{asset.name}</span>
            {asset.quantity > 1 && <span className="shrink-0 tabular-nums text-muted-foreground">x{asset.quantity}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
            {asset.detail && <p>{asset.detail}</p>}
          </div>
        </div>
      ))}
      {assets.length > 20 && (
        <p className="text-[11px] text-muted-foreground">+ {assets.length - 20} more assets</p>
      )}
    </div>
  );
}

function BreakdownPanel({
  title,
  rows,
}: {
  title: string;
  rows: (ClientComputeBreakdownRow | ClientComputeHealthBreakdownRow)[];
}) {
  const visibleRows = rows.slice(0, 8);
  const visibleLabels = new Set(visibleRows.map((row) => row.label));
  const unknownRows = rows
    .slice(8)
    .filter((row) => row.label.toLowerCase().startsWith("unknown") && !visibleLabels.has(row.label));
  const displayedRows = [...visibleRows, ...unknownRows];
  const hiddenRowCount = Math.max(rows.length - displayedRows.length, 0);

  return (
    <div className="rounded-xl border border-border/70 bg-background/70 p-3">
      <p className="mb-2 text-xs font-semibold">{title}</p>
      <div className="space-y-2">
        {displayedRows.map((row) => {
          const status = "status" in row ? (row.status as ClientComputeHealthBreakdownRow["status"]) : null;
          return (
            <details key={row.label} className="group rounded-lg border border-transparent open:border-border/60 open:bg-card/70 open:p-2">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-xs">
                <span className={cn("min-w-0 truncate text-muted-foreground", status && healthClass(status))}>
                  {row.label}
                </span>
                <span className="flex shrink-0 items-center gap-2 font-semibold tabular-nums">
                  {formatCount(row.count)}
                  <span className="text-[10px] text-muted-foreground transition group-open:rotate-180">v</span>
                </span>
              </summary>
              <AssetList assets={row.assets} />
            </details>
          );
        })}
        {hiddenRowCount > 0 && (
          <p className="text-[11px] text-muted-foreground">+ {hiddenRowCount} more</p>
        )}
      </div>
    </div>
  );
}

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

export function ClientComputeSummaryCard({ summary }: { summary: ClientComputeSummary }) {
  if (summary.totalCount === 0) return null;
  const supportedPercent = percent(summary.supportedOsCount, summary.totalCount);

  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Client Compute deep dive</h2>
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">
            Manufacturer and operating-system update status across the endpoint estate.
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "w-fit rounded-full",
            supportedPercent >= 90
              ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300"
              : supportedPercent >= 75
                ? "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-300"
                : "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300"
          )}
        >
          {supportedPercent}% supported OS
        </Badge>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums">{formatCount(summary.totalCount)}</p>
          <p className="text-[11px] text-muted-foreground">Client devices</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCount(summary.supportedOsCount)}</p>
          <p className="text-[11px] text-muted-foreground">Supported operating systems</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-amber-600 dark:text-amber-400">{formatCount(summary.unknownOsCount)}</p>
          <p className="text-[11px] text-muted-foreground">Unknown operating systems</p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <BreakdownPanel title="Manufacturer" rows={summary.manufacturerRows} />
        <BreakdownPanel title="Operating system update status" rows={summary.operatingSystemRows} />
      </div>
    </section>
  );
}
