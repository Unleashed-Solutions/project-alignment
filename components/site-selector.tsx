"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SearchableSelect } from "@/components/ui/searchable-select";

export interface SiteOption {
  id: string;
  name: string;
}

/**
 * Site switcher shown alongside the Client selector for multi-site clients
 * only. "All sites" (the default) resolves to no siteId filter anywhere -
 * i.e. the parent company's master/aggregate dashboard across every site.
 * Picking a specific site scopes the dashboard/assets/assessments down to
 * just that site's data.
 */
export function SiteSelector({
  sites,
  currentSiteId,
}: {
  sites: SiteOption[];
  currentSiteId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  async function handleChange(value: string | null) {
    startTransition(async () => {
      await fetch("/api/current-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId: value }),
      });
      router.refresh();
    });
  }

  return (
    <SearchableSelect
      options={sites.map((site) => ({ value: site.id, label: site.name }))}
      value={currentSiteId ?? null}
      onChange={handleChange}
      disabled={pending}
      placeholder="Select a site"
      searchPlaceholder="Search sites..."
      clearLabel="All Sites (Master)"
      emptyLabel="No matching sites."
      className="w-[220px] border-border/70 bg-background/80 text-foreground shadow-sm hover:bg-accent/60"
      size="sm"
    />
  );
}
