"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Boxes, FolderKanban } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ClientOverviewItem {
  id: string;
  name: string;
  totalAssets: number;
  flaggedCount: number;
  projectCount: number;
}

/**
 * Grid of all clients with quick stats. Clicking a card switches the
 * "active client" cookie (same mechanism as the header ClientSelector) and
 * refreshes the page so the rest of the dashboard scopes to it.
 */
export function ClientOverviewGrid({
  clients,
  currentClientId,
  navigateTo,
}: {
  clients: ClientOverviewItem[];
  currentClientId: string | null;
  /** If set, selecting a client navigates here afterwards (e.g. "/dashboard") instead of just refreshing the current page. */
  navigateTo?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function selectClient(id: string) {
    if (id === currentClientId && !navigateTo) return;
    startTransition(async () => {
      await fetch("/api/current-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: id }),
      });
      if (navigateTo) {
        router.push(navigateTo);
      } else {
        router.refresh();
      }
    });
  }

  if (clients.length === 0) return null;

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
      {clients.map((c) => {
        const active = c.id === currentClientId;
        return (
          <button
            key={c.id}
            type="button"
            disabled={pending}
            onClick={() => selectClient(c.id)}
            className={cn(
              "section-card text-left p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-[0_22px_45px_-30px_rgba(15,63,99,0.5)] disabled:opacity-60",
              active ? "border-primary/45 bg-primary/[0.06]" : ""
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="inline-flex size-10 items-center justify-center rounded-xl border border-primary/15 bg-primary/8 text-primary">
                  <Boxes className="size-4" />
                </span>
                <p className="mt-3 truncate font-semibold">{c.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">Switch the working context to this client</p>
              </div>
              {active && (
                <Badge variant="default" className="shrink-0 rounded-full">
                  Active
                </Badge>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                {c.totalAssets} assets
              </span>
              <span className="rounded-full bg-amber-500/12 px-2.5 py-1 text-amber-700 dark:text-amber-400">
                {c.flaggedCount} flagged
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-400">
                {c.projectCount} project{c.projectCount === 1 ? "" : "s"}
              </span>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <AlertTriangle className="size-3.5" />
                Estate risk
              </span>
              <span className="flex items-center gap-1">
                <FolderKanban className="size-3.5" />
                Delivery view
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
