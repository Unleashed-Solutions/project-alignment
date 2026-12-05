import {
  DashboardLinkCard,
  EmptyFocusedDashboard,
  FocusedDashboardShell,
  InsightList,
  MetricCard,
} from "@/components/dashboard/focused-dashboard";
import { Badge } from "@/components/ui/badge";
import { getAcronisProjectReport } from "@/lib/acronis-project";
import { getFocusedDashboardScope } from "@/lib/focused-dashboard-scope";
import { getMicrosoftProjectReport } from "@/lib/microsoft-project";

const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
const preciseMoney = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function UnleashedSpecificDashboardPage() {
  const scope = await getFocusedDashboardScope();
  if (!scope) {
    return <EmptyFocusedDashboard title="Product Consolidation" message="Select a client or site to review Unleashed-specific Acronis and Microsoft project dashboards." />;
  }

  const [acronis, microsoft] = await Promise.all([
    getAcronisProjectReport(scope.client.id, scope.siteId),
    getMicrosoftProjectReport(scope.client.id, scope.siteId),
  ]);
  const microsoftEvidence = microsoft.projects.flatMap((project) => project.evidence);
  const acronisMissing = acronis.lines.filter((line) => line.installed !== true);
  const acronisPricingCards = acronis.cyberPricebook.map((item) => {
    const mappedLines = acronis.lines.filter((line) => line.pricebookItem?.product === item.product);
    const monthlyTotal = mappedLines.reduce((sum, line) => sum + line.monthlyTotal, 0);
    const quantity = mappedLines.reduce((sum, line) => sum + line.quantity, 0);
    return { item, mappedLines, monthlyTotal, quantity };
  });

  return (
    <FocusedDashboardShell
      title="Product Consolidation"
      scopeName={scope.scopeName}
      description="Focused dashboard combining the Unleashed-specific Project Acronis and Project Microsoft views, including mapped evidence, budgets, and priority gaps."
    >
      <div className="grid gap-4 md:grid-cols-4">
        <MetricCard label="Acronis monthly" value={`${money.format(acronis.totals.monthly)}/mo`} detail={`${money.format(acronis.totals.yearOneRecurring)} year-one recurring`} tone="info" />
        <MetricCard label="Acronis controls" value={`${acronis.totals.mappedControls}/${acronis.lines.length}`} detail="controls mapped to Acronis pricing" tone={acronis.totals.unmappedControls > 0 ? "warning" : "good"} />
        <MetricCard label="Microsoft workstreams" value={microsoft.totals.projectsWithEvidence} detail={`${microsoft.totals.projectCount} fixed projects available`} tone="info" />
        <MetricCard label="Microsoft config" value={`${money.format(microsoft.totals.lowConfigurationTotal)}-${money.format(microsoft.totals.highConfigurationTotal)}`} detail={`${microsoft.totals.evidenceCount} mapped findings`} tone="warning" />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-2xl border bg-card p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Project Acronis pricing</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Acronis cyber-control services with matched audit controls, quantities, unit pricing, and monthly totals.
              </p>
            </div>
            <Badge variant="outline">{acronis.totals.mappedControls}/{acronis.lines.length} mapped</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {acronisPricingCards.map(({ item, mappedLines, monthlyTotal, quantity }) => (
              <div key={item.product} className="rounded-xl border bg-background/70 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{item.product}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{item.specification ?? item.unit}</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-[10px]">
                    {item.chargeType === "monthly" ? "Monthly" : item.chargeType === "reference" ? "Reference" : "One-off"}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    {mappedLines.length.toLocaleString("en-GB")} mapped item(s)
                    {quantity > 0 ? ` · Qty ${quantity.toLocaleString("en-GB")}` : ""}
                  </span>
                  <span className="font-medium text-foreground">
                    {preciseMoney.format(item.unitPrice)}
                    {item.chargeType === "monthly" ? "/mo" : ""} {item.unit.toLowerCase()}
                  </span>
                </div>
                {monthlyTotal > 0 ? (
                  <p className="mt-2 text-right text-xs font-semibold text-primary">
                    {preciseMoney.format(monthlyTotal)}/mo mapped total
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Project Microsoft workstreams</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Microsoft A3/A5-aligned projects with mapped Cyber Control and vCTO evidence.
              </p>
            </div>
            <Badge variant="outline">{microsoft.totals.projectsWithEvidence}/{microsoft.totals.projectCount} active</Badge>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {microsoft.projects.map((project) => (
              <div key={project.key} className="rounded-xl border bg-background/70 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{project.title}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{project.microsoftFeatures.slice(0, 3).join(" + ")}</p>
                  </div>
                  <Badge variant="secondary" className="shrink-0 text-[10px]">{project.licensing}</Badge>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span>{project.evidence.length.toLocaleString("en-GB")} mapped item(s)</span>
                  <span className="font-medium text-foreground">{money.format(project.priceLow)}-{money.format(project.priceHigh)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <DashboardLinkCard
          href="/project-acronis"
          title="Project Acronis"
          description="Acronis-focused pricing for cyber controls, backup, disaster recovery, awareness, MDR, and related service lines."
          meta={`${acronisMissing.length.toLocaleString("en-GB")} non-installed/partial controls · ${money.format(acronis.totals.monthly)}/mo`}
        />
        <DashboardLinkCard
          href="/project-microsoft"
          title="Project Microsoft"
          description="Microsoft A3/A5-aligned remediation workstreams for security, identity, endpoint, DLP, and application protection."
          meta={`${microsoftEvidence.length.toLocaleString("en-GB")} mapped evidence items · ${microsoft.otherItems.length.toLocaleString("en-GB")} other items`}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <InsightList
          title="Acronis priority controls"
          empty="No Acronis-relevant controls need attention."
          items={acronisMissing.slice(0, 6).map((line) => ({
            id: line.id,
            title: line.controlArea,
            detail: line.matchReason,
            badge: line.riskRating,
          }))}
        />
        <InsightList
          title="Microsoft mapped evidence"
          empty="No Microsoft-addressable evidence has been mapped yet."
          items={microsoftEvidence.slice(0, 6).map((item) => ({
            id: item.id,
            title: item.label,
            detail: item.recommendation,
            badge: item.source,
          }))}
        />
      </section>
    </FocusedDashboardShell>
  );
}
