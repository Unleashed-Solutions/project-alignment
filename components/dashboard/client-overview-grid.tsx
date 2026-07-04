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
}: {
  clients: ClientOverviewItem[];
  currentClientId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function selectClient(id: string) {
    if (id === currentClientId) return;
    startTransition(async () => {
      await fetch("/api/current-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: id }),
      });
      router.refresh();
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
              "text-left rounded-lg border p-3 transition hover:border-primary/60 hover:bg-accent/50 disabled:opacity-60",
              active ? "border-primary bg-accent/40" : "bg-card"
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium truncate">{c.name}</span>
              {active && (
                <Badge variant="default" className="shrink-0">
                  Active
                </Badge>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Boxes className="size-3.5" /> {c.totalAssets} assets
              </span>
              <span className="flex items-center gap-1 text-amber-600 dark:text-amber-500">
                <AlertTriangle className="size-3.5" /> {c.flaggedCount} flagged
              </span>
              <span className="flex items-center gap-1">
                <FolderKanban className="size-3.5" /> {c.projectCount} project{c.projectCount === 1 ? "" : "s"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
