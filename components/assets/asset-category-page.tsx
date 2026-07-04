import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentClient } from "@/lib/current-client";
import { listAssets } from "@/lib/asset-db";
import { prisma } from "@/lib/prisma";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { AssetTable, type AssetRow } from "@/components/assets/asset-table";

function serializeRow(row: Record<string, unknown>): AssetRow {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    out[key] = value instanceof Date ? value.toISOString() : value;
  }
  return out as AssetRow;
}

export async function AssetCategoryPage({ slug }: { slug: AssetCategorySlug }) {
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

  const [rows, projects] = await Promise.all([
    listAssets(slug, client.id),
    prisma.project.findMany({
      where: { clientId: client.id },
      select: { id: true, name: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <AssetTable
      config={config}
      clientId={client.id}
      initialRows={rows.map(serializeRow)}
      projects={projects}
    />
  );
}
