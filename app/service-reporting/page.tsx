import Link from "next/link";
import { PlugZap } from "lucide-react";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { DemoBadge, EmptyState, Pill, Section } from "@/components/platform/ui";
import { getPlatformScope } from "@/lib/platform-scope";
import { getVisibilityOverview } from "@/lib/visibility";
import { VENDOR_ORDER, vendorLabel } from "@/lib/integrations/registry";
import { HEALTH_STATUS } from "@/lib/platform-constants";
import type { AcronisMetrics, CyberSmartMetrics, DefenderMetrics, HaloMetrics } from "@/lib/integrations/types";

export default async function ServiceReportingPage() {
  const scope = await getPlatformScope();
  const overview = await getVisibilityOverview(scope.clientIds);
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const m = <T,>(v: keyof (typeof overview)[number]["readings"]) => overview.flatMap((o) => (o.readings[v] ? [o.readings[v]!.metrics as T] : []));
  const defender = m<DefenderMetrics>("DEFENDER");
  const acronis = m<AcronisMetrics>("ACRONIS");
  const cs = m<CyberSmartMetrics>("CYBERSMART");
  const halo = m<HaloMetrics>("HALOPSA");
  const rank = { CRITICAL: 0, WARNING: 1, HEALTHY: 2, UNKNOWN: 3 } as const;
  const sorted = [...overview].sort((a, b) => rank[a.overall] - rank[b.overall] || a.clientName.localeCompare(b.clientName));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="All clients"
        title="Service reporting"
        accent="pink"
        description="Security, backup, compliance and service desk for every client in one place, pulled from Microsoft Defender, Acronis, CyberSmart and HaloPSA. Worst first."
        actions={
          <Link href="/service-reporting/connections" className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-cyan px-5 text-sm font-black text-navy hover:bg-white">
            <PlugZap className="size-4" /> Connections
          </Link>
        }
      />
      {overview.some((o) => o.hasDemoData) ? (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-400/50 bg-amber-50 px-4 py-3 text-sm">
          <DemoBadge />
          <span>These readings are demo data. Add each platform&apos;s API settings to replace them with live data.</span>
        </div>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Need attention" value={overview.filter((o) => o.overall === "CRITICAL" || o.overall === "WARNING").length} detail={`${overview.filter((o) => o.overall === "CRITICAL").length} critical`} tone="danger" />
        <MetricCard label="Avg Secure Score" value={defender.length ? `${avg(defender.map((d) => d.secureScorePct))}%` : "—"} detail={`${defender.reduce((s, d) => s + d.activeIncidents, 0)} active incidents`} tone="info" />
        <MetricCard label="Avg backup success" value={acronis.length ? `${avg(acronis.map((a) => a.backupSuccessRatePct))}%` : "—"} detail={`${acronis.reduce((s, a) => s + a.failedJobs24h, 0)} failed jobs (24h)`} tone="warning" />
        <MetricCard label="CE certified" value={`${cs.filter((c) => c.ceStatus === "CERTIFIED").length} / ${cs.length}`} detail={`${cs.filter((c) => c.ceStatus === "EXPIRED").length} expired`} tone="good" />
        <MetricCard label="Open tickets" value={halo.reduce((s, h) => s + h.openTickets, 0)} detail={`${halo.reduce((s, h) => s + h.slaBreaches30d, 0)} SLA breaches (30d)`} />
      </div>
      <Section title="Client health" description="Latest reading from each platform. Open a client for trends and detail.">
        {overview.length === 0 ? (
          <EmptyState>No clients.</EmptyState>
        ) : (
          <div className="-m-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-ice text-left text-[11px] font-black uppercase tracking-wider text-brand-slate">
                <tr>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Overall</th>
                  {VENDOR_ORDER.map((v) => <th key={v} className="px-4 py-2.5">{vendorLabel(v)}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y">
                {sorted.map((o) => (
                  <tr key={o.clientId} className="hover:bg-ice/50">
                    <td className="px-4 py-3"><Link href={`/clients/${o.clientId}/service-reporting`} className="font-black hover:text-brand-purple">{o.clientName}</Link></td>
                    <td className="px-4 py-3"><Pill tone={HEALTH_STATUS.tone(o.overall)}>{HEALTH_STATUS.label(o.overall)}</Pill></td>
                    {VENDOR_ORDER.map((v) => {
                      const r = o.readings[v];
                      return (
                        <td key={v} className="px-4 py-3 align-top">
                          {r ? (
                            <div>
                              <Pill tone={HEALTH_STATUS.tone(r.status)}>{r.score ?? "—"}</Pill>
                              <p className="mt-1 text-xs text-brand-slate">{r.headline[0]}</p>
                            </div>
                          ) : (
                            <span className="text-xs text-brand-slate">Not connected</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
    </div>
  );
}
