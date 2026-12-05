import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle, HelpCircle } from "lucide-react";
import type { BrilliantBasicStatus } from "@/lib/flagged-items";

interface SiteBrilliantBasicsStatus {
  siteId: string;
  siteName: string;
  brilliantBasics: Array<
    Pick<BrilliantBasicStatus, "key" | "label"> &
      Partial<Pick<BrilliantBasicStatus, "implementation" | "controlArea" | "solutionSupplier" | "coverage">>
  >;
}

function statusLabel(implementation: BrilliantBasicStatus["implementation"]): string {
  if (implementation === "not-audited") return "Not audited";
  if (implementation === "installed") return "Installed";
  if (implementation === "missing") return "Missing";
  if (implementation === "partial") return "Partial";
  return "Unknown";
}

function statusClasses(implementation: BrilliantBasicStatus["implementation"]): string {
  if (implementation === "installed") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300";
  }
  if (implementation === "missing" || implementation === "not-audited") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300";
  }
  return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300";
}

function StatusIcon({ implementation }: { implementation: BrilliantBasicStatus["implementation"] }) {
  if (implementation === "installed") return <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />;
  if (implementation === "missing" || implementation === "not-audited") {
    return <XCircle className="size-5 text-red-600 dark:text-red-400" />;
  }
  return <HelpCircle className="size-5 text-amber-600 dark:text-amber-400" />;
}

function statusTitle(
  b: Partial<Pick<BrilliantBasicStatus, "controlArea" | "solutionSupplier" | "coverage">>
): string {
  return b.controlArea
    ? [b.controlArea, b.solutionSupplier ? `Solution: ${b.solutionSupplier}` : null, b.coverage ? `Coverage: ${b.coverage}` : null]
        .filter(Boolean)
        .join(" | ")
    : "Not found in audit";
}

function evidenceSummary(
  b: Partial<Pick<BrilliantBasicStatus, "found" | "controlArea" | "solutionSupplier" | "coverage">>
): string {
  if (!b.found || !b.controlArea) return "No mapped Cyber Control found";
  return [b.controlArea, b.solutionSupplier ? `Solution: ${b.solutionSupplier}` : null, b.coverage ? `Coverage: ${b.coverage}` : null]
    .filter(Boolean)
    .join(" | ");
}

function implementationReason(
  b: Partial<Pick<BrilliantBasicStatus, "found" | "implementation" | "status">>
): string {
  if (b.implementation === "installed") return "Not flagged - mapped Cyber Control is installed.";
  if (!b.found || b.implementation === "not-audited") return "Reason flagged - no matching Cyber Control was found in the audit.";
  if (b.implementation === "missing") return "Reason flagged - mapped Cyber Control is not installed.";
  if (b.implementation === "partial") return "Reason flagged - mapped Cyber Control is partially implemented or in progress.";
  return "Reason flagged - mapped Cyber Control is unconfirmed.";
}

function StatusPill({ implementation }: { implementation: BrilliantBasicStatus["implementation"] }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold",
        implementation === "installed"
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
          : implementation === "missing" || implementation === "not-audited"
            ? "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300"
            : "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300"
      )}
    >
      {statusLabel(implementation)}
    </span>
  );
}

/** Traffic-light style summary of the "Brilliant Basics" every client should have covered. */
export function BrilliantBasicsCard({
  basics,
  siteBasics = [],
}: {
  basics: BrilliantBasicStatus[];
  siteBasics?: SiteBrilliantBasicsStatus[];
}) {
  const hasRecognisedBrilliantBasics = basics.some((basic) => basic.found);

  if (siteBasics.length > 0) {
    const controlLabels = basics.length > 0
      ? basics.map((basic) => ({ key: basic.key, label: basic.label }))
      : siteBasics[0]?.brilliantBasics.map((basic) => ({ key: basic.key, label: basic.label })) ?? [];

    return (
      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">Brilliant Basics by site</h2>
          <p className="text-xs text-muted-foreground">
            Each school is checked against the core controls mapped from its own Cyber Security Controls audit.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="sticky left-0 z-10 bg-card px-3 py-2 font-medium">School</th>
                {controlLabels.map((control) => (
                  <th key={control.key} className="px-3 py-2 text-center font-medium">
                    {control.label}
                  </th>
                ))}
                <th className="px-3 py-2 text-center font-medium">Needs attention</th>
              </tr>
            </thead>
            <tbody>
              {siteBasics.map((site) => {
                const basicsByKey = new Map(site.brilliantBasics.map((basic) => [basic.key, basic]));
                const attentionCount = site.brilliantBasics.filter((basic) => basic.implementation !== "installed").length;
                return (
                  <tr key={site.siteId} className="border-t border-border/70">
                    <td className="sticky left-0 z-10 bg-card px-3 py-2 text-xs font-semibold">{site.siteName}</td>
                    {controlLabels.map((control) => {
                      const basic = basicsByKey.get(control.key);
                      const implementation = basic?.implementation ?? "not-audited";
                      return (
                        <td key={control.key} className="px-2 py-2">
                          <div
                            className={cn(
                              "mx-auto flex min-h-16 max-w-36 flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-center",
                              statusClasses(implementation)
                            )}
                            title={basic ? statusTitle(basic) : "Not found in audit"}
                          >
                            <StatusIcon implementation={implementation} />
                            <span className="text-[11px] font-medium">{statusLabel(implementation)}</span>
                            <span className="line-clamp-2 text-[10px] opacity-80">
                              {implementationReason({ ...basic, implementation })}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-center">
                      <span
                        className={cn(
                          "inline-flex min-w-16 justify-center rounded-full px-2.5 py-1 text-xs font-semibold",
                          attentionCount === 0
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                            : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300"
                        )}
                      >
                        {attentionCount}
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
        <h2 className="text-sm font-semibold">Brilliant Basics</h2>
        <p className="text-xs text-muted-foreground">
          The core cyber controls every client should have in place, mapped from the Cyber Security Controls audit.
        </p>
        {!hasRecognisedBrilliantBasics ? (
          <p className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
            No Brilliant Basics recognised on Cyber Controls — please review.
          </p>
        ) : null}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {basics.map((b) => {
          return (
            <div
              key={b.key}
              className={cn(
                "rounded-md border p-3 flex flex-col items-center text-center gap-1",
                statusClasses(b.implementation)
              )}
              title={statusTitle(b)}
            >
              <StatusIcon implementation={b.implementation} />
              <p className="text-xs font-medium">{b.label}</p>
              <p className="text-[10px] opacity-80">{statusLabel(b.implementation)}</p>
            </div>
          );
        })}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-separate border-spacing-0 text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="px-3 py-2 font-medium">Brilliant Basic</th>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Mapped from Cyber Controls</th>
              <th className="px-3 py-2 font-medium">Reason</th>
            </tr>
          </thead>
          <tbody>
            {basics.map((b) => (
              <tr key={`${b.key}-detail`} className="border-t border-border/70">
                <td className="px-3 py-2 text-xs font-semibold">{b.label}</td>
                <td className="px-3 py-2"><StatusPill implementation={b.implementation} /></td>
                <td className="px-3 py-2 text-xs text-muted-foreground">{evidenceSummary(b)}</td>
                <td className="px-3 py-2 text-xs">{implementationReason(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
