import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BackupDrStatus } from "@/lib/backup-dr";

interface SiteBackupDrStatus {
  siteId: string;
  siteName: string;
  backupDr: BackupDrStatus[];
  totalDataToBackUpTb?: number | null;
}

function statusLabel(status: BackupDrStatus["implementation"]): string {
  if (status === "installed") return "Good";
  if (status === "missing") return "Needs remediation";
  if (status === "not-audited") return "Not audited";
  return "Needs review";
}

function statusClasses(status: BackupDrStatus["implementation"]): string {
  if (status === "installed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300";
  }
  if (status === "missing") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300";
  }
  return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300";
}

function StatusIcon({ status }: { status: BackupDrStatus["implementation"] }) {
  if (status === "installed") return <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />;
  if (status === "missing") return <XCircle className="size-5 text-red-600 dark:text-red-400" />;
  return <HelpCircle className="size-5 text-amber-600 dark:text-amber-400" />;
}

function scoreLabel(score: number | null): string {
  return score == null ? "Not scored" : `${score}/5`;
}

function displayScore(item: BackupDrStatus): string {
  return item.sourceType === "cyber-control" ? "Cyber Control" : scoreLabel(item.score);
}

function formatTerabytes(value: number | null | undefined): string {
  if (value == null) return "Unknown";
  return `${value.toLocaleString("en-GB", { maximumFractionDigits: 2 })} TB`;
}

function needsAttention(item: BackupDrStatus): boolean {
  return item.implementation !== "installed";
}

function statusCounts(items: BackupDrStatus[]) {
  return items.reduce(
    (counts, item) => {
      if (item.implementation === "installed") counts.installed += 1;
      else if (item.implementation === "missing") counts.missing += 1;
      else counts.notAudited += 1;
      if (item.sourceType === "vcto") counts.vcto += 1;
      else counts.cyberControl += 1;
      return counts;
    },
    { installed: 0, missing: 0, notAudited: 0, vcto: 0, cyberControl: 0 }
  );
}

function Tile({
  label,
  status,
  detail,
}: {
  label: string;
  status: BackupDrStatus["implementation"];
  detail: string;
}) {
  return (
    <div
      className={cn("rounded-md border p-3 flex flex-col items-center text-center gap-1", statusClasses(status))}
      title={detail}
    >
      <StatusIcon status={status} />
      <p className="text-xs font-medium">{label}</p>
      <p className="text-[10px] opacity-80">{statusLabel(status)}</p>
    </div>
  );
}

function statusReason(item: BackupDrStatus): string {
  return item.reason;
}

function StatusPill({ status }: { status: BackupDrStatus["implementation"] }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
        status === "installed"
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
          : status === "missing"
            ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300"
            : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
      )}
    >
      {statusLabel(status)}
    </span>
  );
}

export function BackupDrCard({
  statuses,
  siteStatuses = [],
  totalDataToBackUpTb = null,
}: {
  statuses: BackupDrStatus[];
  siteStatuses?: SiteBackupDrStatus[];
  totalDataToBackUpTb?: number | null;
}) {
  const counts = statusCounts(statuses);
  const remediation = statuses.filter(needsAttention);
  const good = statuses.filter((status) => status.implementation === "installed");
  const notScored = statuses.filter((status) => status.sourceType === "vcto" && status.score == null);
  const localBackup = statuses.find((status) => status.key === "local-backup");
  const cloudBackup = statuses.find((status) => status.key === "cloud-backup");
  const disasterRecovery = statuses.find((status) => status.key === "disaster-recovery");
  const backupTileStatus = localBackup?.implementation ?? "not-audited";
  const cloudBackupTileStatus = cloudBackup?.implementation ?? "not-audited";
  const drTileStatus = disasterRecovery?.implementation ?? "not-audited";
  const aggregateDataToBackUpTb = siteStatuses.some((site) => site.totalDataToBackUpTb != null)
    ? siteStatuses.reduce((sum, site) => sum + (site.totalDataToBackUpTb ?? 0), 0)
    : null;

  if (siteStatuses.length > 0) {
    const labels = statuses.length > 0
      ? statuses.map((status) => ({ key: status.key, label: status.label }))
      : siteStatuses[0]?.backupDr.map((status) => ({ key: status.key, label: status.label })) ?? [];

    return (
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Backup & DR by site</h2>
          <p className="text-xs text-muted-foreground">
            Local backup, cloud/SaaS backup, and disaster recovery evidence mapped per school from VCTO questionnaire answers and Cyber Controls audit rows.
          </p>
        </div>
        <div className="rounded-xl border border-border/70 bg-background/70 p-3">
          <p className="text-lg font-semibold tabular-nums">
            {formatTerabytes(aggregateDataToBackUpTb)}
          </p>
          <p className="text-[11px] text-muted-foreground">Total data to be backed up from imported Used TB</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="sticky left-0 z-10 bg-card px-3 py-2 font-medium">School</th>
                {labels.map((label) => (
                  <th key={label.key} className="px-3 py-2 text-center font-medium">{label.label}</th>
                ))}
                <th className="px-3 py-2 text-center font-medium">Data to back up</th>
                <th className="px-3 py-2 text-center font-medium">Needs attention</th>
              </tr>
            </thead>
            <tbody>
              {siteStatuses.map((site) => {
                const byKey = new Map(site.backupDr.map((item) => [item.key, item]));
                const attention = site.backupDr.filter(needsAttention).length;
                return (
                  <tr key={site.siteId} className="border-t border-border/70">
                    <td className="sticky left-0 z-10 bg-card px-3 py-2 text-xs font-semibold">{site.siteName}</td>
                    {labels.map((label) => {
                      const item = byKey.get(label.key);
                      const implementation = item?.implementation ?? "not-audited";
                      return (
                        <td key={label.key} className="px-2 py-2">
                          <div
                            className={cn("mx-auto flex min-h-16 max-w-36 flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-center", statusClasses(implementation))}
                            title={item ? [item.source, item.detail].filter(Boolean).join(" | ") : "Not found in audit"}
                          >
                            <StatusIcon status={implementation} />
                            <span className="text-[11px] font-medium">{statusLabel(implementation)}</span>
                            {item && (
                              <>
                                <span className="text-[10px] opacity-80">{displayScore(item)}</span>
                                <span className="line-clamp-2 text-[10px] opacity-80">{statusReason(item)}</span>
                              </>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-center text-xs font-semibold tabular-nums">
                      {formatTerabytes(site.totalDataToBackUpTb)}
                    </td>
                    <td className="px-3 py-2 text-center">
                      <span className={cn("inline-flex min-w-16 justify-center rounded-full px-2.5 py-1 text-xs font-semibold", attention === 0 ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300" : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300")}>
                        {attention}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div>
        <h2 className="text-sm font-semibold">Backup & DR</h2>
        <p className="text-xs text-muted-foreground">
          Business continuity, backup, disaster recovery, RTO/RPO, and secondary internet evidence mapped from VCTO questionnaire answers and Cyber Controls audit rows.
        </p>
      </div>
      <div className="rounded-xl border border-border/70 bg-background/70 p-3">
        <p className="text-lg font-semibold tabular-nums">{formatTerabytes(totalDataToBackUpTb)}</p>
        <p className="text-[11px] text-muted-foreground">Total data to be backed up from imported Used TB</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Tile
          label="Local backup"
          status={backupTileStatus}
          detail={localBackup?.reason ?? "No Local backup Cyber Control was found."}
        />
        <Tile
          label="Cloud backup"
          status={cloudBackupTileStatus}
          detail={cloudBackup?.reason ?? "No Cloud backup Cyber Control was found."}
        />
        <Tile
          label="Disaster recovery"
          status={drTileStatus}
          detail={disasterRecovery?.reason ?? "No Disaster Recovery Cyber Control was found."}
        />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Item / VCTO question</th>
              <th className="px-3 py-2 font-medium">Score / source</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Mapped from</th>
              <th className="px-3 py-2 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody>
            {statuses.map((status) => (
              <tr key={`${status.key}-detail`} className="border-t border-border/70">
                <td className="px-3 py-2 text-xs font-semibold">{status.question}</td>
                <td className="px-3 py-2 text-xs">{displayScore(status)}</td>
                <td className="px-3 py-2"><StatusPill status={status.implementation} /></td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{status.source ?? "No mapped evidence found"}</td>
                <td className="px-3 py-2 text-xs">{statusReason(status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-lg border border-red-200 bg-red-50/70 p-3 text-xs dark:border-red-900 dark:bg-red-950/20">
          <p className="font-semibold text-red-700 dark:text-red-300">Needs remediation</p>
          <p className="mt-1 text-muted-foreground">{remediation.length} mapped item(s) are missing, not audited, or scored below 4/5.</p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-900 dark:bg-emerald-950/20">
          <p className="font-semibold text-emerald-700 dark:text-emerald-300">Good</p>
          <p className="mt-1 text-muted-foreground">{good.length} mapped item(s) are in place or scored 4/5 or 5/5.</p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/20">
          <p className="font-semibold text-amber-700 dark:text-amber-300">Evidence mapping</p>
          <p className="mt-1 text-muted-foreground">
            {counts.vcto} VCTO item(s), {counts.cyberControl} Cyber Control item(s), {notScored.length} VCTO item(s) not scored.
          </p>
        </div>
      </div>
    </div>
  );
}
