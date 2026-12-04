import {
  DashboardLinkCard,
  EmptyFocusedDashboard,
  FocusedDashboardShell,
  InsightList,
  MetricCard,
} from "@/components/dashboard/focused-dashboard";
import { CategorySummaryCard } from "@/components/dashboard/category-summary-card";
import { DashboardChart } from "@/components/dashboard/dashboard-chart";
import { Badge } from "@/components/ui/badge";
import { getFocusedDashboardScope } from "@/lib/focused-dashboard-scope";
import { getDashboardSummary, getFlaggedItemsWithAllocation, type FlaggedItem } from "@/lib/flagged-items";
import {
  detectMigrationPlatform,
  getMigrationReadinessHeadlines,
  type MigrationHeadlineStatus,
  type MigrationPlatformFilter,
  type MigrationReadinessHeadline,
} from "@/lib/migration-readiness";
import { cn } from "@/lib/utils";
import { prisma } from "@/lib/prisma";

function label(value: string | null) {
  return value?.replace(/_/g, " ") || "Not recorded";
}

function headlineStatusLabel(status: MigrationHeadlineStatus) {
  if (status === "pass") return "Ready";
  if (status === "partial") return "Partial";
  if (status === "fail") return "Fail";
  return "Unknown";
}

function headlineStatusClass(status: MigrationHeadlineStatus) {
  if (status === "pass") return "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300";
  if (status === "fail") return "border-red-600/30 bg-red-600/10 text-red-700 dark:text-red-300";
  if (status === "partial") return "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-300";
  return "border-muted-foreground/25 bg-muted text-muted-foreground";
}

function migrationPlatformKey(row: {
  sourcePlatform?: unknown;
  title?: unknown;
  subtitle?: unknown;
  area?: unknown;
  checkName?: unknown;
  requiredEvidence?: unknown;
  issueFinding?: unknown;
  remediationRequired?: unknown;
}): MigrationPlatformFilter {
  return detectMigrationPlatform(row.sourcePlatform);
}

function headlineMatchesPlatform(headline: MigrationReadinessHeadline, platform: "microsoft" | "google") {
  return headline.platform === platform || headline.platform === "both";
}

export default async function BespokeEdgeCaseDashboardPage() {
  const scope = await getFocusedDashboardScope();
  if (!scope) {
    return <EmptyFocusedDashboard title="Bespoke / Edge Case" message="Select a client or site to review migration readiness and edge-case assessment items." />;
  }

  const [summary, flaggedItems, statusCounts, migrationHeadlines, migrationRows] = await Promise.all([
    getDashboardSummary(scope.client.id, scope.siteId),
    getFlaggedItemsWithAllocation(scope.client.id, scope.siteId),
    prisma.migrationReadinessItem.groupBy({
      by: ["status"],
      where: scope.where,
      _count: { _all: true },
    }),
    getMigrationReadinessHeadlines(scope.client.id, scope.siteId, scope.scopeId),
    prisma.migrationReadinessItem.findMany({
      where: scope.where,
      select: {
        id: true,
        sourcePlatform: true,
        area: true,
        checkName: true,
        requiredEvidence: true,
        issueFinding: true,
        remediationRequired: true,
      },
    }),
  ]);
  const migrationSummary = summary.find((item) => item.slug === "migration");
  const migrationFlagged = flaggedItems.filter((item) => item.category === "migration");
  const platformSections = ([
    { key: "microsoft", label: "Microsoft readiness", href: "/assets/migration?platform=microsoft" },
    { key: "google", label: "Google readiness", href: "/assets/migration?platform=google" },
  ] as const).map((platform) => {
    const rows = migrationRows.filter((item) => migrationPlatformKey(item) === platform.key);
    const flagged = migrationFlagged.filter((item: FlaggedItem) => migrationPlatformKey(item) === platform.key);
    return {
      ...platform,
      rows,
      flagged,
      headlines: migrationHeadlines.filter((headline) => headlineMatchesPlatform(headline, platform.key)),
    };
  });
  const otherRows = migrationRows.filter((item) => migrationPlatformKey(item) === "other");
  const otherFlagged = migrationFlagged.filter((item) => migrationPlatformKey(item) === "other");
  const issueFound = statusCounts
    .filter((item) => item.status === "ISSUE_FOUND" || item.status === "REMEDIATION_REQUIRED")
    .reduce((sum, item) => sum + item._count._all, 0);

  return (
    <FocusedDashboardShell
      title="Bespoke / Edge Case"
      scopeName={scope.scopeName}
      description="Focused dashboard for migration readiness and edge-case checks that do not sit naturally inside the core inventory, compliance, or strategic delivery dashboards."
    >
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard label="Migration rows" value={(migrationSummary?.total ?? 0).toLocaleString("en-GB")} detail="readiness checks recorded" tone="info" />
        <MetricCard label="Flagged migration" value={(migrationSummary?.flagged ?? 0).toLocaleString("en-GB")} detail="checks requiring action" tone={(migrationSummary?.flagged ?? 0) > 0 ? "danger" : "good"} />
        <MetricCard label="Issues/remediation" value={issueFound.toLocaleString("en-GB")} detail="explicit migration status blockers" tone={issueFound > 0 ? "warning" : "good"} />
        <MetricCard label="Readiness streams" value="2" detail="Microsoft and Google are shown separately" tone="info" />
      </div>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-4">
          <h2 className="text-sm font-semibold">Additional readiness checks</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Header checks pulled from cloud backup controls, redundant internet questionnaire evidence, previous Microsoft migration experience, and any manual migration findings.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {platformSections.map((platform) => (
            <div key={platform.key} className="rounded-2xl border bg-background/70 p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold">{platform.label}</h3>
                <Badge variant="secondary">{platform.headlines.length} checks</Badge>
              </div>
              <div className="space-y-3">
                {platform.headlines.length > 0 ? (
                  platform.headlines.map((headline) => (
                    <div key={headline.id} className="rounded-xl border bg-card p-3">
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold">{headline.title}</p>
                        <Badge variant="outline" className={cn("shrink-0", headlineStatusClass(headline.status))}>
                          {headlineStatusLabel(headline.status)}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{headline.detail}</p>
                      {headline.status !== "pass" ? <p className="mt-2 text-xs font-medium">{headline.action}</p> : null}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No {platform.label.toLowerCase()} header checks have been recorded.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {migrationSummary ? (
        <div className="grid gap-4 lg:grid-cols-4">
          {platformSections.map((platform) => (
            <CategorySummaryCard
              key={platform.key}
              label={platform.label}
              total={platform.rows.length}
              flagged={platform.flagged.length}
              href={platform.href}
              countLabel="checks"
              footerLabel={`${platform.flagged.length.toLocaleString("en-GB")} ${platform.label.toLowerCase()} checks require review`}
            />
          ))}
          <div className="rounded-lg border bg-card p-4 lg:col-span-2">
            <h2 className="mb-2 text-sm font-medium">Migration checks by platform</h2>
            <DashboardChart
              data={[
                ...platformSections.map((platform) => ({
                  label: platform.label,
                  total: platform.rows.length,
                  flagged: platform.flagged.length,
                })),
                ...(otherRows.length > 0
                  ? [{ label: "Other readiness", total: otherRows.length, flagged: otherFlagged.length }]
                  : []),
              ]}
            />
          </div>
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-2">
        {platformSections.map((platform) => (
          <DashboardLinkCard
            key={platform.key}
            href={platform.href}
            title={platform.label}
            description={`Review ${platform.label.toLowerCase()} checks, required evidence, blockers, target dates, and remediation notes.`}
            meta={`${platform.rows.length.toLocaleString("en-GB")} checks · ${platform.flagged.length.toLocaleString("en-GB")} flagged`}
          />
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        {platformSections.map((platform) => (
          <InsightList
            key={platform.key}
            title={`${platform.label} flagged findings`}
            empty={`No ${platform.label.toLowerCase()} items are currently flagged.`}
            items={platform.flagged.slice(0, 8).map((item) => ({
              id: item.id,
              title: item.title,
              detail: [item.subtitle, item.issueFinding, item.remediationRequired].filter(Boolean).join(" · "),
              badge: label(item.sourcePlatform),
            }))}
          />
        ))}
      </section>
    </FocusedDashboardShell>
  );
}
