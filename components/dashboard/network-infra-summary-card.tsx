import { Badge } from "@/components/ui/badge";
import {
  NETWORK_SUPPORT_RENEWAL_NOTE,
  UBIQUITI_UNIFI_SUPPORT_NOTE,
  type NetworkInfraBreakdownRow,
  type NetworkInfraHealthBreakdownRow,
  type NetworkInfraSummary,
  type NetworkInfraSummaryAsset,
} from "@/lib/network-infra-summary";
import { cn } from "@/lib/utils";

function formatCount(value: number): string {
  return value.toLocaleString("en-GB");
}

function healthClass(status: NetworkInfraHealthBreakdownRow["status"]): string {
  if (status === "good") return "text-emerald-700 dark:text-emerald-300";
  if (status === "bad") return "text-red-700 dark:text-red-300";
  return "text-amber-700 dark:text-amber-300";
}

function unknownWarrantyExpiredOverlapCount(summary: NetworkInfraSummary): number {
  const unknownSupport = summary.supportLifeRows.find((row) => row.label === "Unknown")?.warrantyExpiredCount ?? 0;
  const unknownServiceLife = summary.serviceLifeRows.find((row) => row.label === "Unknown")?.warrantyExpiredCount ?? 0;
  return unknownSupport + unknownServiceLife;
}

function AssetList({ assets }: { assets: NetworkInfraSummaryAsset[] }) {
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
            {asset.warrantyExpired && <span className="font-medium text-red-700 dark:text-red-300">Warranty expired</span>}
            {asset.ubiquitiUnifi && <span className="font-medium text-sky-700 dark:text-sky-300">Ubiquiti/UniFi</span>}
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
  rows: (NetworkInfraBreakdownRow | NetworkInfraHealthBreakdownRow)[];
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
          const status = "status" in row ? (row.status as NetworkInfraHealthBreakdownRow["status"]) : null;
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

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

export function NetworkInfraSummaryCard({ summary }: { summary: NetworkInfraSummary }) {
  if (summary.totalCount === 0) return null;

  const supportPercent = percent(summary.inSupportLifeCount, summary.totalCount);
  const unknownOutOfWarrantyOverlap = unknownWarrantyExpiredOverlapCount(summary);
  const hasSingleFirewall = summary.firewallLineItemCount === 1;

  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Network Infrastructure deep dive</h2>
          <p className="mt-1 max-w-3xl text-xs text-muted-foreground">
            Manufacturer/model detail plus separate client warranty and vendor support/service lifecycle breakdowns across switches, firewalls, and wireless access points.
          </p>
        </div>
        <Badge
          variant="outline"
          className={cn(
            "w-fit rounded-full",
            supportPercent >= 90
              ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300"
              : supportPercent >= 75
                ? "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-300"
                : "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300"
          )}
        >
          {supportPercent}% in support life
        </Badge>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums">{formatCount(summary.totalCount)}</p>
          <p className="text-[11px] text-muted-foreground">Network assets</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCount(summary.inWarrantyCount)}</p>
          <p className="text-[11px] text-muted-foreground">Active / limited warranty</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCount(summary.inSupportLifeCount)}</p>
          <p className="text-[11px] text-muted-foreground">In support life</p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">{formatCount(summary.inServiceLifeCount)}</p>
          <p className="text-[11px] text-muted-foreground">In service life</p>
        </div>
        <div className={cn(
          "rounded-xl border p-3",
          hasSingleFirewall
            ? "border-red-600/30 bg-red-600/10"
            : "border-border/70 bg-background/70"
        )}>
          <p className={cn(
            "text-lg font-semibold tabular-nums",
            hasSingleFirewall ? "text-red-700 dark:text-red-300" : "text-emerald-600 dark:text-emerald-400"
          )}>
            {formatCount(summary.firewallLineItemCount)}
          </p>
          <p className="text-[11px] text-muted-foreground">Firewall line items</p>
        </div>
      </div>

      {summary.firewallAssets.length > 0 && (
        <div className={cn(
          "mb-4 rounded-xl border px-3 py-2 text-xs",
          hasSingleFirewall
            ? "border-red-200 bg-red-50 text-red-950 dark:border-red-900 dark:bg-red-950/30 dark:text-red-100"
            : "border-emerald-200 bg-emerald-50 text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100"
        )}>
          <p className="font-semibold">Firewall position</p>
          {hasSingleFirewall && (
            <p className="mt-1">Only one firewall is listed, so high availability redundancy should be reviewed.</p>
          )}
          <div className="mt-2 grid gap-2 md:grid-cols-2">
            {summary.firewallAssets.slice(0, 2).map((asset, index) => (
              <div key={`${asset.name}-${index}`} className="rounded-lg border border-current/20 bg-background/50 p-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium">{asset.name}</span>
                  {asset.quantity > 1 && <span className="shrink-0 tabular-nums">x{asset.quantity}</span>}
                </div>
                {asset.detail && <p className="mt-1 text-muted-foreground">{asset.detail}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        There may be correlation between the fact that we have Unknown/NA end of service life/end of support life and the fact that these devices are also showing out of warranty. This needs to be reviewed.
        {unknownOutOfWarrantyOverlap > 0 && (
          <span className="ml-1 font-semibold">
            {formatCount(unknownOutOfWarrantyOverlap)} matching item(s) are currently visible in the unknown lifecycle buckets.
          </span>
        )}
      </div>

      {(summary.notAnnouncedSupportLifeCount > 0 || summary.notAnnouncedServiceLifeCount > 0) && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-100">
          <span className="font-semibold">Not announced is treated as healthy, not flagged.</span>
          <span className="ml-1">
            End of Support not announced: {formatCount(summary.notAnnouncedSupportLifeCount)} item(s). End of Service Life not announced: {formatCount(summary.notAnnouncedServiceLifeCount)} item(s).
          </span>
        </div>
      )}

      <div className="mb-4 space-y-2">
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
          {NETWORK_SUPPORT_RENEWAL_NOTE}
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-950 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
          {UBIQUITI_UNIFI_SUPPORT_NOTE}
          {summary.ubiquitiUnifiCounts.total > 0 && (
            <span className="ml-1 font-semibold">
              Detected Ubiquiti/UniFi assets: {formatCount(summary.ubiquitiUnifiCounts.total)} total, including {formatCount(summary.ubiquitiUnifiCounts.wifiAccessPoints)} Wi-Fi AP(s), {formatCount(summary.ubiquitiUnifiCounts.coreSwitches)} core switch(es), and {formatCount(summary.ubiquitiUnifiCounts.edgeSwitches)} edge switch(es).
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <BreakdownPanel title="Model" rows={summary.modelRows} />
        <BreakdownPanel title="Manufacturer" rows={summary.manufacturerRows} />
        <BreakdownPanel title="Warranty breakdown (status + expiry)" rows={summary.warrantyRows} />
        <BreakdownPanel title="Vendor support breakdown (end of support)" rows={summary.supportLifeRows} showWarrantyExpiredOverlap />
        <BreakdownPanel title="Vendor support breakdown (end of service life)" rows={summary.serviceLifeRows} showWarrantyExpiredOverlap />
      </div>
    </section>
  );
}
