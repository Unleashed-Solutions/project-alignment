import Link from "next/link";
import { getCurrentClient } from "@/lib/current-client";
import {
  getDashboardSummary,
  getFlaggedItemsWithAllocation,
  getClientsOverview,
  getAssetCostTotals,
  getBrilliantBasics,
} from "@/lib/flagged-items";
import { prisma } from "@/lib/prisma";
import { CategorySummaryCard } from "@/components/dashboard/category-summary-card";
import { DashboardChart } from "@/components/dashboard/dashboard-chart";
import { ClientOverviewGrid } from "@/components/dashboard/client-overview-grid";
import { AssetInvestmentSummary } from "@/components/dashboard/asset-investment-summary";
import { BrilliantBasicsCard } from "@/components/dashboard/brilliant-basics-card";
import { AddToProjectDialog } from "@/components/assets/add-to-project-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { ASSET_CATEGORIES, ASSET_CATEGORY_SLUGS } from "@/lib/asset-config";

export default async function DashboardPage() {
  const client = await getCurrentClient();
  const clientsOverview = await getClientsOverview();

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">Welcome to Project Alignment</h1>
        <p className="text-muted-foreground max-w-md">
          Add a client or site to begin importing audit data and running assessments.
        </p>
        <Button render={<Link href="/clients" />}>Add your first client</Button>
      </div>
    );
  }

  const [summary, flaggedItems, projects, assetCostTotals, brilliantBasics] = await Promise.all([
    getDashboardSummary(client.id),
    getFlaggedItemsWithAllocation(client.id),
    prisma.project.findMany({
      where: { clientId: client.id },
      select: { id: true, name: true },
      orderBy: { createdAt: "desc" },
    }),
    getAssetCostTotals(client.id),
    getBrilliantBasics(client.id),
  ]);

  const totalFlagged = summary.reduce((sum, s) => sum + s.flagged, 0);
  const totalItems = summary.reduce((sum, s) => sum + s.total, 0);
  const unassigned = flaggedItems.filter((i) => !i.project);
  const assigned = flaggedItems.filter((i) => i.project);
  const unassignedByCategory = ASSET_CATEGORY_SLUGS.map((slug) => ({
    slug,
    label: ASSET_CATEGORIES[slug].label,
    items: unassigned.filter((i) => i.category === slug),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {clientsOverview.length} client{clientsOverview.length === 1 ? "" : "s"} &middot;{" "}
          {clientsOverview.reduce((sum, c) => sum + c.flaggedCount, 0)} flagged items across all audits
        </p>
      </div>

      <div>
        <h2 className="text-sm font-medium mb-2">All Clients</h2>
        <ClientOverviewGrid clients={clientsOverview} currentClientId={client.id} />
      </div>

      <div>
        <h2 className="text-lg font-semibold tracking-tight">{client.name}</h2>
        <p className="text-sm text-muted-foreground">
          {totalFlagged} of {totalItems} items flagged for attention
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {summary.map((s) => (
          <CategorySummaryCard key={s.slug} label={s.label} total={s.total} flagged={s.flagged} />
        ))}
      </div>

      <BrilliantBasicsCard basics={brilliantBasics} />

      <div className="rounded-lg border bg-card p-4">
        <h2 className="text-sm font-medium mb-2">Flagged items by category</h2>
        <DashboardChart data={summary.map((s) => ({ label: s.label, total: s.total, flagged: s.flagged }))} />
      </div>

      <AssetInvestmentSummary totals={assetCostTotals} />

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" /> Needs action — not yet in a project
          </h2>
          <Badge variant="secondary">{unassigned.length}</Badge>
        </div>
        {unassignedByCategory.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No outstanding flagged items are unassigned. 🎉
          </p>
        ) : (
          <div className="space-y-4">
            {unassignedByCategory.map((group) => (
              <div key={group.slug}>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {group.label}
                  </h3>
                  <Badge variant="secondary" className="text-[10px]">
                    {group.items.length}
                  </Badge>
                </div>
                <ul className="divide-y rounded-md border">
                  {group.items.map((item) => (
                    <li key={`${item.category}-${item.id}`} className="py-2 px-2 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/assets/${item.category}`} className="hover:underline">
                          <span className="font-medium truncate">{item.title}</span>
                        </Link>
                        <p className="text-xs text-muted-foreground truncate">{item.reasons.join(", ")}</p>
                      </div>
                      <AddToProjectDialog
                        itemTitle={item.title}
                        itemId={item.id}
                        sourceCategory={ASSET_CATEGORIES[item.category].assessCategory}
                        clientId={client.id}
                        projects={projects}
                      />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-500" /> Flagged items already in a project
          </h2>
          <Badge variant="secondary">{assigned.length}</Badge>
        </div>
        {assigned.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No flagged items have been added to a project yet.
          </p>
        ) : (
          <ul className="divide-y">
            {assigned.map((item) => (
              <li key={`${item.category}-${item.id}`} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{item.title}</span>
                    <Badge variant="secondary">{item.categoryLabel}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{item.reasons.join(", ")}</p>
                </div>
                {item.project && (
                  <Link
                    href={`/projects/${item.project.projectId}`}
                    className="text-xs shrink-0 rounded-md border px-2 py-1 hover:bg-accent"
                  >
                    {item.project.projectName}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
