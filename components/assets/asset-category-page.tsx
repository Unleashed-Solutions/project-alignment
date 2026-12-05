import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentClient, getCurrentSite, getSitesForClient } from "@/lib/current-client";
import { listAssets } from "@/lib/asset-db";
import { prisma } from "@/lib/prisma";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { AssetTable, type AssetRow } from "@/components/assets/asset-table";
import {
  getMigrationPreviousExperience,
  getMigrationReadinessHeadlines,
  type MigrationPlatformFilter,
} from "@/lib/migration-readiness";

function serializeRow(row: Record<string, unknown>): AssetRow {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = value instanceof Date ? value.toISOString() : value;
  }
  return out as AssetRow;
}

export async function AssetCategoryPage({
  slug,
  initialMigrationView = "all",
  initialClientComputeView = "all",
}: {
  slug: AssetCategorySlug;
  initialMigrationView?: "all" | MigrationPlatformFilter;
  initialClientComputeView?: "all" | "unmanaged";
}) {
  const client = await getCurrentClient();
  const config = ASSET_CATEGORIES[slug];

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">{config.label}</h1>
        <p className="text-muted-foreground max-w-md">
          Select or create a client to manage {config.label.toLowerCase()} assets.
        </p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  const sites = client.isMultiSite ? await getSitesForClient(client.id) : [];
  // Aggregate view only applies when there ARE sites to choose from; if no
  // sites have been configured yet the client should still be able to import.
  const isAggregateView = client.isMultiSite && !site && sites.length > 0;

  const migrationScopeId = site?.id ?? client.id;
  const [rows, projects, migrationHeadlines, migrationPreviousExperience] = await Promise.all([
    listAssets(slug, client.id, site?.id ?? null),
    prisma.project.findMany({
      where: site ? { clientId: client.id, siteId: site.id } : { clientId: client.id },
      select: { id: true, name: true, siteId: true },
      orderBy: { createdAt: "desc" },
    }),
    slug === "migration" ? getMigrationReadinessHeadlines(client.id, site?.id ?? null, migrationScopeId) : Promise.resolve([]),
    slug === "migration" ? getMigrationPreviousExperience(migrationScopeId) : Promise.resolve(null),
  ]);

  return (
    <AssetTable
      key={`${slug}:${client.id}:${site?.id ?? "all"}:${rows
        .map((row) => `${String(row.id)}:${row.updatedAt instanceof Date ? row.updatedAt.toISOString() : ""}`)
        .join("|")}`}
      config={config}
      clientId={client.id}
      siteId={site?.id ?? null}
      scopeName={site ? `${client.name} — ${site.name}` : client.name}
      initialRows={rows.map(serializeRow)}
      projects={projects}
      isAggregateView={isAggregateView}
      availableSites={sites.map((s) => ({ id: s.id, name: s.name }))}
      migrationHeadlines={migrationHeadlines}
      migrationPreviousExperience={migrationPreviousExperience}
      initialMigrationView={initialMigrationView}
      initialClientComputeView={initialClientComputeView}
    />
  );
}
