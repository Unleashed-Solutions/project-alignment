import {
  DashboardLinkCard,
  EmptyFocusedDashboard,
  FocusedDashboardShell,
  InsightList,
  MetricCard,
} from "@/components/dashboard/focused-dashboard";
import { AssetCompositionChart } from "@/components/dashboard/asset-composition-chart";
import { AssetInvestmentSummary } from "@/components/dashboard/asset-investment-summary";
import { AssetOverviewCard } from "@/components/dashboard/asset-overview-card";
import { CategorySummaryCard } from "@/components/dashboard/category-summary-card";
import { DashboardChart } from "@/components/dashboard/dashboard-chart";
import { InventoryBreakdownCard } from "@/components/dashboard/inventory-breakdown-card";
import { DataInfraOsSummaryCard } from "@/components/dashboard/data-infra-os-summary-card";
import { NetworkInfraSummaryCard } from "@/components/dashboard/network-infra-summary-card";
import { ClientComputeSummaryCard } from "@/components/dashboard/client-compute-summary-card";
import { getFocusedDashboardScope } from "@/lib/focused-dashboard-scope";
import { getAssetCostTotals, getDashboardSummary, getFlaggedItemsWithAllocation } from "@/lib/flagged-items";
import type { AssetCategorySlug } from "@/lib/asset-config";
import { buildInventoryBreakdownGroups } from "@/lib/inventory-breakdown";
import { buildDataInfraOsSummary } from "@/lib/data-infra-os-summary";
import { buildNetworkInfraSummary } from "@/lib/network-infra-summary";
import { buildClientComputeSummary } from "@/lib/client-compute-summary";
import { prisma } from "@/lib/prisma";

const CORE_CATEGORIES: AssetCategorySlug[] = ["data-infra", "network", "client-compute", "software", "cyber"];

const CORE_AUDIT_RULES = [
  {
    area: "Physical servers",
    rule: "Warranty status, warranty expiry, End of Support, and End of Service Life.",
  },
  {
    area: "Virtual machines / VMs",
    rule: "Operating system only.",
  },
  {
    area: "SAN switches and SAN storage",
    rule: "Warranty status, warranty expiry, End of Support, and End of Service Life.",
  },
  {
    area: "Network: core, edge, firewall, Wi-Fi",
    rule: "Warranty status, warranty expiry, End of Support, and End of Service Life. Core switch and firewall also flag when only one is listed.",
  },
  {
    area: "Client compute",
    rule: "Operating system only.",
  },
  {
    area: "Software",
    rule: "Audit coverage only; all software remains visible without automatic flagging.",
  },
  {
    area: "Cyber controls",
    rule: "All controls remain visible; only Installed = No is flagged.",
  },
];

const CORE_LINKS: Record<AssetCategorySlug, { href: string; label: string; description: string }> = {
  "data-infra": {
    href: "/assets/data-infra",
    label: "Data Infrastructure",
    description: "Servers, virtualisation, storage, lifecycle, operating systems, support, and service-life risk.",
  },
  network: {
    href: "/assets/network",
    label: "Network Infrastructure",
    description: "Core, edge, firewall, and Wi-Fi lifecycle using warranty status, warranty expiry, support, service-life, and single-device resilience checks.",
  },
  "client-compute": {
    href: "/assets/client-compute",
    label: "Client Compute",
    description: "Endpoint estate, device volumes, and operating-system lifecycle only.",
  },
  software: {
    href: "/assets/software",
    label: "Software",
    description: "Applications, suppliers, purpose, data held, and integrations for audit coverage.",
  },
  cyber: {
    href: "/assets/cyber",
    label: "Cyber Controls",
    description: "Control coverage, installed yes/no position, owners, evidence, and required actions.",
  },
  migration: {
    href: "/assets/migration",
    label: "Migration Readiness",
    description: "Migration evidence and readiness checks.",
  },
};

export default async function CoreAssetInventoryDashboardPage() {
  const scope = await getFocusedDashboardScope();
  if (!scope) {
    return <EmptyFocusedDashboard title="Core Asset Inventory" message="Select a client or site to review the combined asset inventory dashboard." />;
  }

  const [summary, flaggedItems, assetCostTotals, dataInfraAssets, networkAssets, clientComputeAssets] = await Promise.all([
    getDashboardSummary(scope.client.id, scope.siteId),
    getFlaggedItemsWithAllocation(scope.client.id, scope.siteId),
    getAssetCostTotals(scope.client.id, scope.siteId),
    prisma.dataInfraAsset.findMany({
      where: scope.where,
      select: { serverName: true, physicalVirtual: true, manufacturer: true, model: true, roleWorkload: true, sourceSection: true, osHypervisor: true, warrantyStatus: true, warrantyExpiry: true, endOfSupport: true, endOfServiceLife: true, currentQuantity: true },
    }),
    prisma.networkAsset.findMany({
      where: scope.where,
      select: { assetType: true, name: true, manufacturer: true, model: true, firmwareVersion: true, wifiStandard: true, warrantyStatus: true, warrantyExpiry: true, endOfSupport: true, endOfServiceLife: true, currentQuantity: true },
    }),
    prisma.clientComputeAsset.findMany({
      where: scope.where,
      select: { deviceCategory: true, operatingSystem: true, warrantyStatus: true, quantity: true },
    }),
  ]);
  const coreSummary = summary.filter((item) => CORE_CATEGORIES.includes(item.slug));
  const totalItems = coreSummary.reduce((sum, item) => sum + item.total, 0);
  const flaggedCount = coreSummary.reduce((sum, item) => sum + item.flagged, 0);
  const healthyCount = Math.max(totalItems - flaggedCount, 0);
  const coreFlagged = flaggedItems.filter((item) => CORE_CATEGORIES.includes(item.category)).slice(0, 8);
  const inventoryBreakdownGroups = buildInventoryBreakdownGroups(dataInfraAssets, networkAssets, clientComputeAssets);
  const dataInfraOsSummary = buildDataInfraOsSummary(dataInfraAssets);
  const networkInfraSummary = buildNetworkInfraSummary(networkAssets);
  const clientComputeSummary = buildClientComputeSummary(clientComputeAssets);

  return (
    <FocusedDashboardShell
      title="Core Asset Inventory"
      scopeName={scope.scopeName}
      description="Combined dashboard for the five core inventory areas using the standard audit rule set: lifecycle for physical/SAN/network assets, OS-only for VMs and client compute, audit coverage for software, and installed yes/no for cyber controls."
    >
      <div className="grid gap-4 md:grid-cols-3">
        <MetricCard label="Inventory rows" value={totalItems.toLocaleString("en-GB")} detail="across the five core asset areas" tone="info" />
        <MetricCard label="Flagged items" value={flaggedCount.toLocaleString("en-GB")} detail="based on the standard audit rules for each asset type" tone={flaggedCount > 0 ? "danger" : "good"} />
        <MetricCard label="Items not flagged" value={healthyCount.toLocaleString("en-GB")} detail="currently not raising an automatic flag" tone="good" />
      </div>

      <section className="rounded-2xl border bg-card p-4">
        <div className="mb-3">
          <h2 className="text-sm font-semibold">Standard audit rules now applied</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            These rules keep the report aligned with the workbook: the explicit Physical / Virtual column is authoritative, and each asset type is assessed only against the fields that matter for audit.
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {CORE_AUDIT_RULES.map((item) => (
            <div key={item.area} className="rounded-xl border bg-background/70 p-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{item.area}</p>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.rule}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AssetOverviewCard categories={coreSummary.map((item) => ({ slug: item.slug, label: item.label, total: item.total }))} />
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h2 className="mb-1 text-sm font-medium">Core estate composition</h2>
          <AssetCompositionChart categories={coreSummary.map((item) => ({ slug: item.slug, label: item.label, total: item.total }))} />
        </div>
      </div>

      <InventoryBreakdownCard groups={inventoryBreakdownGroups} />

      <DataInfraOsSummaryCard summary={dataInfraOsSummary} />
      <NetworkInfraSummaryCard summary={networkInfraSummary} />
      <ClientComputeSummaryCard summary={clientComputeSummary} />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {coreSummary.map((item) => (
          <CategorySummaryCard
            key={item.slug}
            label={item.slug === "network" ? "Network Infrastructure" : item.slug === "cyber" ? "Cyber Controls" : item.label}
            total={item.total}
            flagged={item.flagged}
            href={`/assets/${item.slug}`}
          />
        ))}
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="mb-2 text-sm font-medium">Flagged core assets by category</h2>
        <DashboardChart data={coreSummary.map((item) => ({ label: item.label, total: item.total, flagged: item.flagged }))} />
      </div>

      <AssetInvestmentSummary totals={assetCostTotals} />

      <section className="grid gap-4 xl:grid-cols-5">
        {coreSummary.map((item) => {
          const link = CORE_LINKS[item.slug];
          return (
            <DashboardLinkCard
              key={item.slug}
              href={link.href}
              title={link.label}
              description={link.description}
              meta={`${item.total.toLocaleString("en-GB")} rows · ${item.flagged.toLocaleString("en-GB")} flagged`}
            />
          );
        })}
      </section>

      <InsightList
        title="Recent core inventory findings"
        empty="No core inventory items are currently flagged."
        items={coreFlagged.map((item) => ({
          id: `${item.category}-${item.id}`,
          title: item.title,
          detail: item.reasons.join(", ") || item.subtitle,
          badge: item.categoryLabel,
        }))}
      />
    </FocusedDashboardShell>
  );
}
