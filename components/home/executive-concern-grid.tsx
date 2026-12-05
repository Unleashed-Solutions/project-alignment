"use client";

import { useMemo, useState } from "react";
import {
  ShieldAlert,
  Server,
  Network,
  Laptop,
  ArrowRightLeft,
  ClipboardCheck,
  ChevronDown,
  type LucideIcon,
} from "lucide-react";
import type { ExecutiveConcernArea, ExecutiveConcernAreaKey } from "@/lib/home-overview";
import { ClientSiteLink } from "@/components/home/client-site-link";
import { cn } from "@/lib/utils";

const AREA_ICONS: Record<ExecutiveConcernAreaKey, LucideIcon> = {
  cyber: ShieldAlert,
  "data-infra": Server,
  network: Network,
  "client-compute": Laptop,
  migration: ArrowRightLeft,
  "cyber-questionnaire": ClipboardCheck,
};

const AREA_ACCENTS: Record<ExecutiveConcernAreaKey, string> = {
  cyber: "bg-red-500 text-red-700 dark:text-red-300",
  "data-infra": "bg-sky-500 text-sky-700 dark:text-sky-300",
  network: "bg-violet-500 text-violet-700 dark:text-violet-300",
  "client-compute": "bg-cyan-500 text-cyan-700 dark:text-cyan-300",
  migration: "bg-teal-500 text-teal-700 dark:text-teal-300",
  "cyber-questionnaire": "bg-amber-500 text-amber-700 dark:text-amber-300",
};

export function ExecutiveConcernGrid({ areas }: { areas: ExecutiveConcernArea[] }) {
  const defaultArea = useMemo(() => areas.find((area) => area.totalConcerns > 0)?.key ?? null, [areas]);
  const [openArea, setOpenArea] = useState<ExecutiveConcernAreaKey | null>(defaultArea);
  const [openClients, setOpenClients] = useState<Record<string, string | null>>({});
  const [expandedClientLists, setExpandedClientLists] = useState<Record<string, boolean>>({});

  return (
    <div className="section-card p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Client concern rankings</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Open a concern area to see affected clients, sample flagged items, and then drill into a scoped dashboard.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {areas.map((area) => {
          const Icon = AREA_ICONS[area.key];
          const accent = AREA_ACCENTS[area.key];
          const progressBarClass = accent.split(" ")[0];
          const isOpen = openArea === area.key;
          const leadClient = area.topClients[0] ?? null;
          const showClientList = expandedClientLists[area.key] ?? false;
          const visibleClients = showClientList ? area.topClients.slice(0, 8) : [];
          const maxCount = Math.max(1, ...area.topClients.map((client) => client.concernCount));

          return (
            <div
              key={area.key}
              className={cn(
                "rounded-2xl border border-border/70 bg-background/75 p-4 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)] transition-shadow",
                isOpen && "shadow-[0_22px_50px_-26px_rgba(15,63,99,0.45)]"
              )}
            >
              <button
                type="button"
                onClick={() => setOpenArea(isOpen ? null : area.key)}
                className="w-full text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex size-10 items-center justify-center rounded-xl border border-current/10 bg-primary/5">
                      <Icon className={cn("size-5", accent.split(" ").slice(1).join(" "))} />
                    </span>
                    <h3 className="mt-3 text-base font-semibold">{area.label}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{area.description}</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="rounded-full border border-border/70 bg-muted/60 px-3 py-1 text-right">
                      <p className="text-lg font-semibold tabular-nums">{area.totalConcerns}</p>
                      <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Concerns</p>
                    </div>
                    <ChevronDown
                      className={cn("mt-2 size-4 text-muted-foreground transition-transform", isOpen && "rotate-180")}
                    />
                  </div>
                </div>

                {leadClient ? (
                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{leadClient.clientName}</span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                        {leadClient.concernCount}
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full", progressBarClass)}
                        style={{ width: `${Math.max(8, (leadClient.concernCount / maxCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 rounded-2xl border border-dashed border-emerald-500/30 bg-emerald-500/5 px-3 py-4 text-sm text-emerald-700 dark:text-emerald-300">
                    No concerns currently flagged in this area.
                  </div>
                )}
              </button>

              {isOpen && leadClient && (
                <div className="mt-4 space-y-3 border-t border-border/70 pt-4">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedClientLists((prev) => ({
                        ...prev,
                        [area.key]: !prev[area.key],
                      }))
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card/60 px-3 py-3 text-left transition-colors hover:bg-card"
                  >
                    <div>
                      <p className="text-sm font-semibold">Affected clients</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {area.topClients.length > 8
                          ? `Showing the top 8 of ${area.topClients.length} clients when expanded.`
                          : `Expand to view ${area.topClients.length} client${area.topClients.length === 1 ? "" : "s"}.`}
                      </p>
                    </div>
                    <span className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      {area.topClients.length}
                      <ChevronDown
                        className={cn("size-4 transition-transform", showClientList && "rotate-180")}
                      />
                    </span>
                  </button>

                  {showClientList && (
                    <div className="space-y-3">
                      {visibleClients.map((client) => (
                        <div key={`${area.key}:${client.clientId}`} className="rounded-2xl border border-border/60 bg-card/70">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenClients((prev) => ({
                                ...prev,
                                [area.key]: prev[area.key] === client.clientId ? null : client.clientId,
                              }))
                            }
                            className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium">{client.clientName}</p>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                Click to view flagged items for this client
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
                                {client.concernCount} flagged
                              </span>
                              <ChevronDown
                                className={cn(
                                  "size-4 text-muted-foreground transition-transform",
                                  openClients[area.key] === client.clientId && "rotate-180"
                                )}
                              />
                            </div>
                          </button>

                          {openClients[area.key] === client.clientId && (
                            <div className="border-t border-border/60 px-3 py-3">
                              <div className="mb-3 flex items-center justify-between gap-3">
                                <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
                                  Flagged items
                                </p>
                                <ClientSiteLink clientId={client.clientId} className="text-xs font-medium hover:underline">
                                  Open scoped dashboard
                                </ClientSiteLink>
                              </div>

                              {client.items.length > 0 ? (
                                <div className="space-y-2">
                                  {client.items.map((item) => (
                                    <div
                                      key={`${client.clientId}:${item.id}`}
                                      className="rounded-xl border border-border/50 bg-background/70 px-3 py-2"
                                    >
                                      <p className="text-sm font-medium leading-5">{item.title}</p>
                                      {item.detail && <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>}
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground">No sample items available for this client.</p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
