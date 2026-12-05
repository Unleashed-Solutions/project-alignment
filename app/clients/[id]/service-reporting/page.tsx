import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { DemoBadge, EmptyState, Pill, Section, formatDate } from "@/components/platform/ui";
import { VisibilityTrend } from "@/components/platform/visibility-trend";
import { SelectClient } from "@/components/platform/select-client";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { getCurrentClient } from "@/lib/current-client";
import { getVisibilityHistory, getVisibilityOverview } from "@/lib/visibility";
import { CONNECTORS, VENDOR_ORDER } from "@/lib/integrations/registry";
import { HEALTH_STATUS } from "@/lib/platform-constants";

const METRIC_LABELS: Record<string, string> = {
  secureScorePct: "Secure Score %",
  activeIncidents: "Active incidents",
  highSeverityAlerts: "High-severity alerts",
  devicesOnboarded: "Devices onboarded",
  devicesTotal: "Devices total",
  criticalVulnerabilities: "Critical vulnerabilities",
  protectedWorkloads: "Protected workloads",
  totalWorkloads: "Total workloads",
  backupSuccessRatePct: "Backup success %",
  failedJobs24h: "Failed jobs (24h)",
  hoursSinceLastGoodBackup: "Hours since good backup",
  storageUsedTb: "Storage used (TB)",
  ceStatus: "Cyber Essentials",
  ceExpiry: "CE expiry",
  compliantDevices: "Compliant devices",
  totalDevices: "Total devices",
  policiesAcceptedPct: "Policies accepted %",
  outstandingActions: "Outstanding actions",
  openTickets: "Open tickets",
  slaBreaches30d: "SLA breaches (30d)",
  avgResolutionHours: "Avg resolution (hours)",
  csatPct: "Customer satisfaction %",
};

const HEAD: Record<string, string> = {
  DEFENDER: "bg-brand-blue",
  ACRONIS: "bg-brand-purple",
  CYBERSMART: "bg-brand-green",
  HALOPSA: "bg-brand-pink",
};

export default async function ClientServiceReportingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scope = await getPlatformScope();
  if (!scope.clientIds.includes(id)) notFound();
  const [client, [overview], history, current] = await Promise.all([
    prisma.client.findUnique({ where: { id }, select: { name: true } }),
    getVisibilityOverview([id]),
    getVisibilityHistory(id),
    getCurrentClient(),
  ]);
  if (!client || !overview) notFound();
  const vendors = VENDOR_ORDER.filter((v) => overview.readings[v]);

  return (
    <div className="space-y-6">
      <SelectClient clientId={id} isCurrent={current?.id === id} />
      <PageHeader
        eyebrow={`${client.name} · Service reporting`}
        title="Service health"
        accent="pink"
        description="Security, backup, compliance and service desk for this client, with 90-day trends. Ready to drop into a client review."
        actions={
          <div className="flex items-center gap-2">
            {overview.hasDemoData ? <DemoBadge /> : null}
            <Pill tone={HEALTH_STATUS.tone(overview.overall)} className="bg-white px-3 py-1 text-xs">{HEALTH_STATUS.label(overview.overall)}</Pill>
          </div>
        }
      />
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {VENDOR_ORDER.map((v) => {
          const r = overview.readings[v];
          return (
            <div key={v} className="flex flex-col overflow-hidden rounded-3xl border bg-white">
              <div className={`px-4 py-3 text-white ${HEAD[v]}`}>
                <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80">{v === "HALOPSA" ? "Service desk" : v === "ACRONIS" ? "Backup" : v === "CYBERSMART" ? "Compliance" : "Security"}</p>
                <div className="flex items-end justify-between">
                  <p className="text-lg font-black">{CONNECTORS[v].label}</p>
                  <p className="text-3xl font-black tabular-nums">{r?.score ?? "—"}</p>
                </div>
              </div>
              {r ? (
                <div className="flex-1 p-4">
                  <Pill tone={HEALTH_STATUS.tone(r.status)}>{HEALTH_STATUS.label(r.status)}</Pill>
                  <dl className="mt-3 space-y-1.5 text-xs">
                    {Object.entries(r.metrics).map(([k, val]) => (
                      <div key={k} className="flex justify-between gap-2">
                        <dt className="text-brand-slate">{METRIC_LABELS[k] ?? k}</dt>
                        <dd className="font-black tabular-nums">{k === "ceExpiry" ? formatDate(val as string | null) : String(val ?? "—").replace("_", " ")}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-3 text-[11px] text-brand-slate">Updated {formatDate(r.capturedAt, true)}</p>
                </div>
              ) : (
                <p className="p-4 text-xs text-brand-slate">{CONNECTORS[v].description} Link this client on the Connections page.</p>
              )}
            </div>
          );
        })}
      </div>
      <Section title="Health score trend" description="0–100 score per platform over the last 90 days.">
        {history.points.length > 1 ? <VisibilityTrend points={history.points} vendors={vendors} /> : <EmptyState>Not enough history yet.</EmptyState>}
      </Section>
    </div>
  );
}
