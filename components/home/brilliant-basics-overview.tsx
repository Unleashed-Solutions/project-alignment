"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ShieldCheck, TriangleAlert } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { HomeBrilliantBasicsSummary } from "@/lib/home-overview";
import { ClientSiteLink } from "@/components/home/client-site-link";
import { SearchableSelect } from "@/components/ui/searchable-select";

const PIE_COLORS = ["#0F3F63", "#F59E0B"];
const CONTROL_STATUS_STYLES = {
  met: "bg-[#0F3F63] text-white border-[#0F3F63]",
  missing: "bg-amber-500/15 text-amber-700 border-amber-500/30 dark:text-amber-300",
  unknown: "bg-slate-500/15 text-slate-700 border-slate-500/30 dark:text-slate-300",
} as const;

function abbreviateControl(label: string) {
  if (label === "Anti-virus / EDR") return "AV";

  return label
    .split(/[\s/]+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

export function BrilliantBasicsOverview({ summary }: { summary: HomeBrilliantBasicsSummary }) {
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [coverageOpen, setCoverageOpen] = useState<"met" | "gaps" | null>(null);

  const pieData = [
    { name: "Meeting all basics", value: summary.fullyMeetingCount },
    { name: "Has gaps", value: summary.withGapsCount },
  ];

  const leaderboard = summary.leaderboard;
  const priorityClients = leaderboard.slice(0, 8);
  const remainingClients = leaderboard.slice(8);
  const selectedAdditionalClient =
    selectedClientId ? remainingClients.find((client) => client.clientId === selectedClientId) ?? null : null;
  const featuredClients = selectedAdditionalClient
    ? [...priorityClients.slice(0, 7), selectedAdditionalClient]
    : priorityClients;

  const leaderboardChartData = featuredClients.map((client) => ({
    clientId: client.clientId,
    clientName: client.clientName,
    shortName: client.clientName.length > 20 ? `${client.clientName.slice(0, 20)}…` : client.clientName,
    met: client.metCount,
    missing: client.missingCount,
    unknown: client.unknownCount,
  }));

  const coverageChartData = summary.coverage.map((item) => ({
    label: item.label.length > 18 ? `${item.label.slice(0, 18)}…` : item.label,
    fullLabel: item.label,
    met: item.metCount,
    missing: item.missingCount,
    unknown: item.unknownCount,
  }));

  const mostMissing = useMemo(
    () =>
      [...summary.coverage]
        .sort((a, b) => b.missingCount - a.missingCount || a.label.localeCompare(b.label))
        .slice(0, 3),
    [summary.coverage]
  );
  const fullyMeetingClients = useMemo(
    () => leaderboard.filter((client) => client.missingCount === 0 && client.unknownCount === 0),
    [leaderboard]
  );
  const gapClients = useMemo(
    () => leaderboard.filter((client) => client.missingCount > 0 || client.unknownCount > 0),
    [leaderboard]
  );

  if (summary.totalClients === 0 || summary.coverage.length === 0) return null;

  return (
    <div className="section-card overflow-hidden">
      <div className="border-b border-[#0F3F63]/15 bg-[linear-gradient(135deg,rgba(15,63,99,0.12),rgba(15,63,99,0.04)_48%,rgba(14,165,233,0.1))] px-4 py-4 dark:border-[#0EA5E9]/15 dark:bg-[linear-gradient(135deg,rgba(10,27,46,0.92),rgba(20,48,75,0.88)_52%,rgba(14,165,233,0.18))]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-primary" /> Brilliant Basics leaderboard
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              A chart-led view of which clients lead on baseline controls and where the portfolio still has common gaps.
            </p>
          </div>
          <div className="rounded-2xl border border-[#0F3F63]/15 bg-white/70 px-3 py-2 text-right dark:border-white/10 dark:bg-white/6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Portfolio score</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F3F63] dark:text-sky-200">
              {summary.fullyMeetingCount}/{summary.totalClients}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(360px,1fr)]">
        <div className="rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Priority basics review</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Clients with missing or unknown controls are shown first so the table highlights gaps instead of hiding them behind fully-met rows.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {remainingClients.length > 0 ? (
                <SearchableSelect
                  options={remainingClients.map((client) => ({
                    value: client.clientId,
                    label: client.clientName,
                    keywords: client.controls.map((control) => control.label),
                  }))}
                  value={selectedClientId}
                  onChange={setSelectedClientId}
                  placeholder="Swap in another client"
                  searchPlaceholder="Search remaining clients..."
                  emptyLabel="No matching clients."
                  clearLabel="Show priority clients"
                  className="w-[220px] border-border/70 bg-background/80 text-foreground shadow-sm hover:bg-accent/60"
                  contentClassName="w-[280px]"
                  size="sm"
                />
              ) : null}
              <span className="rounded-full border border-[#0F3F63]/15 bg-[#0F3F63]/8 px-2.5 py-1 text-[11px] font-semibold text-[#0F3F63] dark:border-[#0EA5E9]/20 dark:bg-[#0EA5E9]/12 dark:text-sky-200">
                5 controls
              </span>
            </div>
          </div>

          {selectedAdditionalClient ? (
            <div className="mt-3 rounded-xl border border-border/60 bg-card/60 px-3 py-2 text-xs text-muted-foreground">
              Showing <span className="font-medium text-foreground">{selectedAdditionalClient.clientName}</span> in place of the final priority row for quick review.
            </div>
          ) : null}

          <div className="mt-4 h-[420px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={leaderboardChartData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                <CartesianGrid horizontal strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                <XAxis type="number" allowDecimals={false} domain={[0, 5]} tick={{ fontSize: 12, fill: "currentColor" }} />
                <YAxis
                  type="category"
                  dataKey="shortName"
                  width={140}
                  tick={{ fontSize: 12, fill: "currentColor" }}
                />
                <Tooltip />
                <Bar dataKey="met" stackId="basics" radius={[0, 0, 0, 0]} fill="#0F3F63" name="Met" />
                <Bar dataKey="unknown" stackId="basics" radius={[0, 0, 0, 0]} fill="#38BDF8" name="Partial / unknown" />
                <Bar dataKey="missing" stackId="basics" radius={[0, 6, 6, 0]} fill="#F59E0B" name="Missing" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 overflow-x-auto">
            <div className="min-w-[720px]">
              <div className="grid grid-cols-[minmax(220px,1.2fr)_repeat(5,minmax(86px,1fr))_92px] gap-2 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                <div>Client</div>
                {summary.coverage.map((control) => (
                  <div key={control.key} className="text-center" title={control.label}>
                    {abbreviateControl(control.label)}
                  </div>
                ))}
                <div className="text-right">Score</div>
              </div>

              <div className="mt-2 space-y-2">
                {featuredClients.map((client) => (
                  <div
                    key={client.clientId}
                    className="grid grid-cols-[minmax(220px,1.2fr)_repeat(5,minmax(86px,1fr))_92px] items-center gap-2 rounded-2xl border border-border/60 bg-card/70 px-3 py-3"
                  >
                    <ClientSiteLink clientId={client.clientId} className="truncate font-medium hover:underline">
                      {client.clientName}
                    </ClientSiteLink>
                    {client.controls.map((control) => (
                      <div key={`${client.clientId}:${control.key}`} className="flex justify-center">
                        <span
                          className={`inline-flex min-w-[70px] justify-center rounded-full border px-2 py-1 text-[10px] font-semibold ${CONTROL_STATUS_STYLES[control.status]}`}
                          title={`${control.label}: ${control.status}`}
                        >
                          {control.status === "met" ? "Met" : control.status === "missing" ? "Gap" : "Partial"}
                        </span>
                      </div>
                    ))}
                    <div className="text-right text-sm font-semibold tabular-nums text-[#0F3F63] dark:text-sky-200">
                      {client.metCount}/5
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {remainingClients.length > 0 && (
            <div className="mt-4 rounded-2xl border border-border/60 bg-card/60 px-4 py-3">
              <p className="text-sm font-semibold">Other clients available</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Use the dropdown above to swap in any of the remaining {remainingClients.length} client{remainingClients.length === 1 ? "" : "s"} that currently have fewer Brilliant Basics gaps.
              </p>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">Client coverage split</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Quick pie view of which clients already meet every basics control versus those with at least one gap.
                </p>
              </div>
            </div>

            <div className="relative mt-4 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="86%"
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} clients`, ""]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-semibold tabular-nums text-[#0F3F63] dark:text-sky-200">
                  {summary.totalClients}
                </span>
                <span className="text-[11px] text-muted-foreground">clients assessed</span>
              </div>
            </div>

            <div className="mt-3 grid gap-2 text-xs">
              <div className="rounded-xl border border-border/60 bg-card/70">
                <button
                  type="button"
                  onClick={() => setCoverageOpen((current) => (current === "met" ? null : "met"))}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
                >
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-[#0F3F63]" />
                    Meeting all basics
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{summary.fullyMeetingCount}</span>
                    <ChevronDown className={`size-4 transition-transform ${coverageOpen === "met" ? "rotate-180" : ""}`} />
                  </span>
                </button>
                {coverageOpen === "met" && (
                  <div className="border-t border-border/60 px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      {fullyMeetingClients.map((client) => (
                        <ClientSiteLink
                          key={client.clientId}
                          clientId={client.clientId}
                          className="inline-flex rounded-full border border-border/60 bg-background px-2.5 py-1 text-[11px] font-medium hover:bg-accent"
                        >
                          {client.clientName}
                        </ClientSiteLink>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-border/60 bg-card/70">
                <button
                  type="button"
                  onClick={() => setCoverageOpen((current) => (current === "gaps" ? null : "gaps"))}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left"
                >
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full bg-amber-500" />
                    Needs attention
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{summary.withGapsCount}</span>
                    <ChevronDown className={`size-4 transition-transform ${coverageOpen === "gaps" ? "rotate-180" : ""}`} />
                  </span>
                </button>
                {coverageOpen === "gaps" && (
                  <div className="border-t border-border/60 px-3 py-2">
                    <div className="space-y-2">
                      {gapClients.map((client) => (
                        <div key={client.clientId} className="flex items-center justify-between gap-3 rounded-lg bg-background px-2.5 py-2">
                          <ClientSiteLink clientId={client.clientId} className="truncate font-medium hover:underline">
                            {client.clientName}
                          </ClientSiteLink>
                          <span className="rounded-full bg-amber-500/12 px-2 py-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            {client.missingCount} gap{client.missingCount === 1 ? "" : "s"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold">Control coverage</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Shows where the client portfolio is strongest and which controls are most commonly missing.
                </p>
              </div>
            </div>

            <div className="mt-4 h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={coverageChartData} margin={{ top: 8, right: 10, left: 0, bottom: 40 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                  <XAxis
                    dataKey="label"
                    angle={-22}
                    textAnchor="end"
                    interval={0}
                    height={68}
                    tick={{ fontSize: 11, fill: "currentColor" }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                  <Tooltip />
                  <Bar dataKey="met" stackId="controls" fill="#0F3F63" radius={[6, 6, 0, 0]} name="Met" />
                  <Bar dataKey="unknown" stackId="controls" fill="#38BDF8" name="Partial / unknown" />
                  <Bar dataKey="missing" stackId="controls" fill="#F59E0B" radius={[6, 6, 0, 0]} name="Missing" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 space-y-2">
              {mostMissing.map((control) => (
                <div key={control.key} className="flex items-center justify-between rounded-xl border border-border/60 bg-card/70 px-3 py-2 text-xs">
                  <span className="flex items-center gap-2">
                    <TriangleAlert className="size-3.5 text-amber-500" />
                    {control.label}
                  </span>
                  <span className="font-semibold tabular-nums">{control.missingCount} missing</span>
                </div>
              ))}
              {summary.topGapClients.length > 0 && (
                <div className="rounded-xl border border-border/60 bg-card/70 px-3 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Biggest gap client
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <ClientSiteLink
                      clientId={summary.topGapClients[0].clientId}
                      className="truncate font-medium hover:underline"
                    >
                      {summary.topGapClients[0].clientName}
                    </ClientSiteLink>
                    <span className="rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      {summary.topGapClients[0].missingCount} gap{summary.topGapClients[0].missingCount === 1 ? "" : "s"}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
