"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, FolderKanban, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SiteOverviewItem {
  id: string;
  name: string;
  totalAssets: number;
  flaggedCount: number;
  projectCount: number;
}

/**
 * Rollup grid shown on the Dashboard when a multi-site client has "All
 * sites" selected. Gives an at-a-glance view of every site (works fine for
 * dozens of sites since it's a simple scrolling grid) and lets you drill
 * into one by switching the "active site" cookie, same mechanism as the
 * header SiteSelector.
 */
export function SiteOverviewGrid({
  sites,
  currentSiteId,
}: {
  sites: SiteOverviewItem[];
  currentSiteId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [pendingId, setPendingId] = React.useState<string | null>(null);

  function selectSite(id: string) {
    if (id === currentSiteId) return;
    setPendingId(id);
    startTransition(async () => {
      await fetch("/api/current-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: id }),
      });
      router.refresh();
    });
  }

  if (sites.length === 0) return null;

  return (
    <div className="max-h-[28rem] overflow-y-auto pr-1">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {sites.map((s) => {
          const active = s.id === currentSiteId;
          return (
            <button
              key={s.id}
              type="button"
              disabled={pending}
              onClick={() => selectSite(s.id)}
              className={cn(
                "section-card text-left p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-[0_22px_45px_-30px_rgba(15,63,99,0.5)] disabled:opacity-60",
                active ? "border-primary/45 bg-primary/[0.06]" : "",
                pending && pendingId === s.id && "animate-pulse"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl border border-primary/15 bg-primary/8 text-primary">
                    <Building2 className="size-4 shrink-0" />
                  </span>
                  <p className="mt-3 truncate font-semibold">{s.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Open this site&apos;s delivery and assessment view</p>
                </div>
                {active && (
                  <Badge variant="default" className="shrink-0 rounded-full">
                    Active
                  </Badge>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                  {s.totalAssets} assets
                </span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1",
                    s.flaggedCount > 0
                      ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                      : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  )}
                >
                  {s.flaggedCount} flagged
                </span>
                <span className="rounded-full bg-sky-500/10 px-2.5 py-1 text-sky-700 dark:text-sky-400">
                  {s.projectCount} project{s.projectCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1">
                  <AlertTriangle className="size-3.5" />
                  Risk visibility
                </span>
                <span className="flex items-center gap-1">
                  <FolderKanban className="size-3.5" />
                  Project flow
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
