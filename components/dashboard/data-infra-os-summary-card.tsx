import { Badge } from "@/components/ui/badge";
import type { DataInfraBreakdownRow, DataInfraHealthBreakdownRow, DataInfraOsSummary, DataInfraSummaryAsset } from "@/lib/data-infra-os-summary";
import { cn } from "@/lib/utils";

function formatCount(value: number): string {
  return value.toLocaleString("en-GB");
}

function healthClass(status: DataInfraHealthBreakdownRow["status"]): string {
  if (status === "good") return "text-emerald-700 dark:text-emerald-300";
  if (status === "bad") return "text-red-700 dark:text-red-300";
  return "text-amber-700 dark:text-amber-300";
}

function unknownWarrantyExpiredOverlapCount(summary: DataInfraOsSummary): number {
  const unknownSupport = summary.supportLifeRows.find((row) => row.label === "Unknown")?.warrantyExpiredCount ?? 0;
  const unknownServiceLife = summary.serviceLifeRows.find((row) => row.label === "Unknown")?.warrantyExpiredCount ?? 0;
  return unknownSupport + unknownServiceLife;
}

function AssetList({ assets }: { assets: DataInfraSummaryAsset[] }) {
  return (
    <div className="mt-2 space-y-1 rounded-lg border border-border/60 bg-card/70 p-2">
      {assets.slice(0, 20).map((asset, index) => (
        <div key={`${asset.name}-${index}`} className="text-[11px] leading-snug">
          <div className="flex items-start justify-between gap-2">
            <span className="font-medium">{asset.name}</span>
            {asset.quantity > 1 && <span className="shrink-0 tabular-nums text-muted-foreground">x{asset.quantity}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <span>{asset.physicalVirtual ?? "Unknown"}</span>
            <span>{asset.osHypervisor ?? "Version not supplied"}</span>
            {asset.detail && <p>{asset.detail}</p>}
            {asset.sourceSection && <span>{asset.sourceSection}</span>}
            {asset.warrantyExpired && <span className="font-medium text-red-700 dark:text-red-300">Warranty expired</span>}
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
  showWarrantyExpiredOverlap = false,
}: {
  title: string;
  rows: (DataInfraBreakdownRow | DataInfraHealthBreakdownRow)[];
  showWarrantyExpiredOverlap?: boolean;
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
          const status = "status" in row ? (row.status as DataInfraHealthBreakdownRow["status"]) : null;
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
              {showWarrantyExpiredOverlap && "warrantyExpiredCount" in row && typeof row.warrantyExpiredCount === "number" && (
                <p className="mt-1 text-[11px] font-medium text-red-700 dark:text-red-300">
                  {formatCount(row.warrantyExpiredCount)} also warranty expired
                </p>
              )}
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

export function DataInfraOsSummaryCard({ summary }: { summary: DataInfraOsSummary }) {
  if (summary.totalCount === 0) return null;
  const unknownOutOfWarrantyOverlap = unknownWarrantyExpiredOverlapCount(summary);

  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Data Infrastructure deep dive</h2>
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">
            Operating-system detail plus separate client warranty and vendor support/service lifecycle breakdowns across the current physical and virtual estate.
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "w-fit rounded-full",
            summary.currentPercent >= 90
              ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300"
              : summary.currentPercent >= 75
                ? "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-300"
                : "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300"
          )}
        >
          {summary.currentPercent}% up to date
        </Badge>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums">{formatCount(summary.totalCount)}</p>
          <p className="text-[11px] text-muted-foreground">OS / hypervisor instances</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCount(summary.currentCount)}</p>
          <p className="text-[11px] text-muted-foreground">Up to date</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-red-600 dark:text-red-400">{formatCount(summary.physicalOutdatedCount)}</p>
          <p className="text-[11px] text-muted-foreground">Physical host OS outdated</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-red-600 dark:text-red-400">{formatCount(summary.virtualOutdatedCount)}</p>
          <p className="text-[11px] text-muted-foreground">Virtual machine OS outdated</p>
        </div>
      </div>

      {unknownOutOfWarrantyOverlap > 0 && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          There may be correlation between the fact that we have Unknown/NA end of service life/end of support life and the fact that these devices are also showing out of warranty. This needs to be reviewed.
          <span className="ml-1 font-semibold">
            {formatCount(unknownOutOfWarrantyOverlap)} matching item(s) are currently visible in the unknown lifecycle buckets.
          </span>
        </div>
      )}

      {(summary.notAnnouncedSupportLifeCount > 0 || summary.notAnnouncedServiceLifeCount > 0) && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
          <span className="font-semibold">Not announced is treated as healthy, not flagged.</span>
          <span className="ml-1">
            End of Support not announced: {formatCount(summary.notAnnouncedSupportLifeCount)} item(s). End of Service Life not announced: {formatCount(summary.notAnnouncedServiceLifeCount)} item(s).
          </span>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-border/70">
        <table className="w-full min-w-[680px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">OS / Hypervisor</th>
              <th className="px-3 py-2 text-right font-medium">Physical</th>
              <th className="px-3 py-2 text-right font-medium">Virtual</th>
              <th className="px-3 py-2 text-right font-medium">Total</th>
              <th className="px-3 py-2 font-medium">Estate status</th>
            </tr>
          </thead>
          <tbody>
            {summary.rows.map((row) => (
              <tr
                key={row.osName}
                className={cn(
                  "border-t border-border/70",
                  row.status === "outdated" && "bg-red-50/70 text-red-950 dark:bg-red-950/20 dark:text-red-100",
                  row.status === "unknown" && "bg-amber-50/70 text-amber-950 dark:bg-amber-950/20 dark:text-amber-100"
                )}
              >
                <td className="px-3 py-2 text-xs font-semibold">{row.osName}</td>
                <td className="px-3 py-2 text-right text-xs tabular-nums">{formatCount(row.physicalCount)}</td>
                <td className="px-3 py-2 text-right text-xs tabular-nums">{formatCount(row.virtualCount)}</td>
                <td className="px-3 py-2 text-right text-xs font-semibold tabular-nums">{formatCount(row.totalCount)}</td>
                <td className="px-3 py-2 text-xs">
                  <details>
                    <summary className="cursor-pointer list-none">
                      {row.status === "outdated" ? (
                        <span className="font-medium text-red-700 dark:text-red-300">{row.reason ?? "Outdated operating system"} - show assets</span>
                      ) : row.status === "unknown" ? (
                        <span className="font-medium text-amber-700 dark:text-amber-300">Version not supplied / verify support - show assets</span>
                      ) : (
                        <span className="font-medium text-emerald-700 dark:text-emerald-300">Current / supported - show assets</span>
                      )}
                    </summary>
                    <AssetList assets={row.assets} />
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <BreakdownPanel title="Manufacturer" rows={summary.manufacturerRows} />
        <BreakdownPanel title="Warranty breakdown (status + expiry)" rows={summary.warrantyRows} />
        <BreakdownPanel title="Vendor support breakdown (end of support)" rows={summary.supportLifeRows} showWarrantyExpiredOverlap />
        <BreakdownPanel title="Vendor support breakdown (end of service life)" rows={summary.serviceLifeRows} showWarrantyExpiredOverlap />
      </div>
    </section>
  );
}
