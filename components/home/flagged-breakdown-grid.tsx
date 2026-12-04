"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Building2, ChevronDown, PieChart as PieChartIcon } from "lucide-react";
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
import type { CategoryFlaggedBreakdown } from "@/lib/home-overview";
import { ClientSiteLink } from "@/components/home/client-site-link";

const CATEGORY_ACCENT: Record<string, string> = {
  "data-infra": "#0F3F63",
  network: "#355C9A",
  "client-compute": "#0EA5E9",
  software: "#8B5CF6",
  cyber: "#E11D48",
  migration: "#0F766E",
};

/**
 * CEO home page widget: for every asset category, shows how many items are
 * flagged and - critically - *why* (warranty/support/service-life/cyber
 * control/risk rating/etc breakdown), instead of a raw list of assets. Gives
 * management a shape-of-the-risk view per category across all clients.
 */
export function FlaggedBreakdownGrid({ breakdown }: { breakdown: CategoryFlaggedBreakdown[] }) {
  const totalFlagged = breakdown.reduce((sum, b) => sum + b.flaggedCount, 0);
  const [expandedContributorLists, setExpandedContributorLists] = useState<Record<string, boolean>>({});

  const chartData = useMemo(
    () =>
      breakdown
        .filter((cat) => cat.flaggedCount > 0)
        .sort((a, b) => b.flaggedCount - a.flaggedCount)
        .map((cat) => ({
          category: cat.category,
          label: cat.categoryLabel,
          shortLabel: cat.categoryLabel.length > 18 ? `${cat.categoryLabel.slice(0, 18)}…` : cat.categoryLabel,
          flagged: cat.flaggedCount,
        })),
    [breakdown]
  );

  return (
    <div className="section-card overflow-hidden">
      <div className="border-b border-[#0F3F63]/15 bg-[linear-gradient(135deg,rgba(15,63,99,0.12),rgba(15,63,99,0.04)_48%,rgba(14,165,233,0.1))] px-4 py-4 dark:border-[#0EA5E9]/15 dark:bg-[linear-gradient(135deg,rgba(10,27,46,0.92),rgba(20,48,75,0.88)_52%,rgba(14,165,233,0.18))]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <AlertTriangle className="size-4 text-amber-500" /> Flagged items breakdown
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Visualise which audit categories are creating the most risk and what is driving those flags.
            </p>
          </div>
          <div className="rounded-2xl border border-[#0F3F63]/15 bg-white/70 px-3 py-2 text-right dark:border-white/10 dark:bg-white/6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Flagged portfolio</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F3F63] dark:text-sky-200">{totalFlagged}</p>
          </div>
        </div>
      </div>

      {totalFlagged === 0 ? (
        <div className="p-4">
          <p className="text-sm text-muted-foreground">No flagged items - every category is in good shape.</p>
        </div>
      ) : (
        <div className="space-y-4 p-4">
          <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
            <div className="rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <PieChartIcon className="size-4 text-primary" /> Category share
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Share of all flagged items by category across the visible client portfolio.
                  </p>
                </div>
              </div>

              <div className="relative mt-4 h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      dataKey="flagged"
                      nameKey="label"
                      innerRadius="58%"
                      outerRadius="85%"
                      paddingAngle={3}
                      strokeWidth={0}
                    >
                      {chartData.map((entry) => (
                        <Cell key={entry.category} fill={CATEGORY_ACCENT[entry.category] ?? "#64748B"} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => [`${value} flagged`, ""]} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold tabular-nums text-[#0F3F63] dark:text-sky-200">{totalFlagged}</span>
                  <span className="text-[11px] text-muted-foreground">total flagged</span>
                </div>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                {chartData.slice(0, 5).map((cat) => (
                  <div key={cat.category} className="flex items-center justify-between rounded-xl border border-border/60 bg-card/70 px-3 py-2">
                    <span className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: CATEGORY_ACCENT[cat.category] ?? "#64748B" }} />
                      {cat.label}
                    </span>
                    <span className="font-semibold tabular-nums">{cat.flagged}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)]">
              <div>
                <h3 className="text-sm font-semibold">Risk by category</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Horizontal bars make it easier to spot the categories driving the most remediation work.
                </p>
              </div>

              <div className="mt-4 h-[320px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
                    <CartesianGrid horizontal strokeDasharray="3 3" stroke="rgba(148,163,184,0.22)" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "currentColor" }} />
                    <YAxis type="category" dataKey="shortLabel" width={130} tick={{ fontSize: 12, fill: "currentColor" }} />
                    <Tooltip />
                    <Bar dataKey="flagged" radius={[0, 6, 6, 0]}>
                      {chartData.map((entry) => (
                        <Cell key={entry.category} fill={CATEGORY_ACCENT[entry.category] ?? "#64748B"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {breakdown.map((cat) => {
              const maxCount = Math.max(1, ...cat.reasons.map((r) => r.count));
              const showContributors = expandedContributorLists[cat.category] ?? false;
              const visibleContributors = showContributors ? cat.topContributors.slice(0, 8) : [];
              return (
                <div key={cat.category} className="rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.26)]">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: CATEGORY_ACCENT[cat.category] ?? "#64748B" }}
                      />
                      {cat.categoryLabel}
                    </span>
                    <span className="rounded-full border border-border/70 bg-muted/60 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
                      {cat.flaggedCount} flagged
                    </span>
                  </div>
                  {cat.reasons.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Nothing flagged.</p>
                  ) : (
                    <div className="space-y-2">
                      {cat.reasons.slice(0, 5).map((r) => (
                        <div key={r.label}>
                          <div className="mb-1 flex items-center justify-between text-[11px]">
                            <span className="truncate text-muted-foreground">{r.label}</span>
                            <span className="ml-2 shrink-0 font-medium tabular-nums">{r.count}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.max(6, (r.count / maxCount) * 100)}%`,
                                backgroundColor: CATEGORY_ACCENT[cat.category] ?? "#64748B",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                      {cat.reasons.length > 5 && (
                        <p className="pt-0.5 text-[10px] text-muted-foreground">
                          +{cat.reasons.length - 5} more reason{cat.reasons.length - 5 === 1 ? "" : "s"}
                        </p>
                      )}
                      {cat.topContributors.length > 0 && (
                        <div className="mt-2 space-y-1 border-t border-border/60 pt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedContributorLists((prev) => ({
                                ...prev,
                                [cat.category]: !prev[cat.category],
                              }))
                            }
                            className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-card/60 px-3 py-2 text-left transition-colors hover:bg-card"
                          >
                            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <Building2 className="size-3" /> Where
                            </span>
                            <span className="flex items-center gap-2 text-[11px] font-medium text-muted-foreground">
                              {cat.topContributors.length}
                              <ChevronDown className={`size-4 transition-transform ${showContributors ? "rotate-180" : ""}`} />
                            </span>
                          </button>

                          {showContributors && (
                            <div className="space-y-1 pt-1">
                              {visibleContributors.map((c) => (
                                <ClientSiteLink
                                  key={`${c.clientId}:${c.siteId ?? ""}`}
                                  clientId={c.clientId}
                                  siteId={c.siteId}
                                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted/50"
                                >
                                  <span className="truncate">
                                    {c.clientName}
                                    {c.siteName ? ` — ${c.siteName}` : ""}
                                  </span>
                                  <span className="shrink-0 font-medium tabular-nums">{c.count}</span>
                                </ClientSiteLink>
                              ))}
                              {cat.topContributors.length > visibleContributors.length && (
                                <p className="pt-1 text-[10px] text-muted-foreground">
                                  Showing the top {visibleContributors.length} contributing clients.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
