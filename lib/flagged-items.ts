import { prisma } from "@/lib/prisma";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";

export interface FlaggedItem {
  id: string;
  category: AssetCategorySlug;
  categoryLabel: string;
  clientId: string;
  title: string;
  subtitle: string | null;
  riskRating: string | null;
  status: string | null;
  reasons: string[];
  updatedAt: string;
}

function safeReasons(flagReasons: string | null): string[] {
  return flagReasons ? flagReasons.split(";").map((r) => r.trim()).filter(Boolean) : [];
}

export interface CategorySummary {
  slug: AssetCategorySlug;
  label: string;
  total: number;
  flagged: number;
}

export async function getDashboardSummary(clientId: string): Promise<CategorySummary[]> {
  const where = { clientId };
  const [
    dataInfraTotal,
    dataInfraFlagged,
    networkTotal,
    networkFlagged,
    computeTotal,
    computeFlagged,
    softwareTotal,
    softwareFlagged,
    cyberTotal,
    cyberFlagged,
    migrationTotal,
    migrationFlagged,
  ] = await Promise.all([
    prisma.dataInfraAsset.count({ where }),
    prisma.dataInfraAsset.count({ where: { ...where, flagged: true } }),
    prisma.networkAsset.count({ where }),
    prisma.networkAsset.count({ where: { ...where, flagged: true } }),
    prisma.clientComputeAsset.count({ where }),
    prisma.clientComputeAsset.count({ where: { ...where, flagged: true } }),
    prisma.softwareAsset.count({ where }),
    prisma.softwareAsset.count({ where: { ...where, flagged: true } }),
    prisma.cyberControl.count({ where }),
    prisma.cyberControl.count({ where: { ...where, flagged: true } }),
    prisma.migrationReadinessItem.count({ where }),
    prisma.migrationReadinessItem.count({ where: { ...where, flagged: true } }),
  ]);

  return [
    { slug: "data-infra", label: ASSET_CATEGORIES["data-infra"].label, total: dataInfraTotal, flagged: dataInfraFlagged },
    { slug: "network", label: ASSET_CATEGORIES.network.label, total: networkTotal, flagged: networkFlagged },
    { slug: "client-compute", label: ASSET_CATEGORIES["client-compute"].label, total: computeTotal, flagged: computeFlagged },
    { slug: "software", label: ASSET_CATEGORIES.software.label, total: softwareTotal, flagged: softwareFlagged },
    { slug: "cyber", label: ASSET_CATEGORIES.cyber.label, total: cyberTotal, flagged: cyberFlagged },
    { slug: "migration", label: ASSET_CATEGORIES.migration.label, total: migrationTotal, flagged: migrationFlagged },
  ];
}

export async function getFlaggedItems(clientId?: string): Promise<FlaggedItem[]> {
  const where = { flagged: true, ...(clientId ? { clientId } : {}) };

  const [dataInfra, network, compute, software, cyber, migration] = await Promise.all([
    prisma.dataInfraAsset.findMany({ where }),
    prisma.networkAsset.findMany({ where }),
    prisma.clientComputeAsset.findMany({ where }),
    prisma.softwareAsset.findMany({ where }),
    prisma.cyberControl.findMany({ where }),
    prisma.migrationReadinessItem.findMany({ where }),
  ]);

  const items: FlaggedItem[] = [
    ...dataInfra.map((a) => ({
      id: a.id,
      category: "data-infra" as const,
      categoryLabel: ASSET_CATEGORIES["data-infra"].label,
      clientId: a.clientId,
      title: a.serverName,
      subtitle: [a.manufacturer, a.model].filter(Boolean).join(" "),
      riskRating: null,
      status: a.warrantyStatus,
      reasons: safeReasons(a.flagReasons),
      updatedAt: a.updatedAt.toISOString(),
    })),
    ...network.map((a) => ({
      id: a.id,
      category: "network" as const,
      categoryLabel: ASSET_CATEGORIES.network.label,
      clientId: a.clientId,
      title: a.name,
      subtitle: [a.manufacturer, a.model].filter(Boolean).join(" "),
      riskRating: null,
      status: a.warrantyStatus,
      reasons: safeReasons(a.flagReasons),
      updatedAt: a.updatedAt.toISOString(),
    })),
    ...compute.map((a) => ({
      id: a.id,
      category: "client-compute" as const,
      categoryLabel: ASSET_CATEGORIES["client-compute"].label,
      clientId: a.clientId,
      title: a.deviceCategory,
      subtitle: [a.manufacturer, a.model].filter(Boolean).join(" "),
      riskRating: a.replacementPriority,
      status: a.warrantyStatus,
      reasons: safeReasons(a.flagReasons),
      updatedAt: a.updatedAt.toISOString(),
    })),
    ...software.map((a) => ({
      id: a.id,
      category: "software" as const,
      categoryLabel: ASSET_CATEGORIES.software.label,
      clientId: a.clientId,
      title: a.softwareSystem,
      subtitle: a.supplier,
      riskRating: null,
      status: a.supportStatus,
      reasons: safeReasons(a.flagReasons),
      updatedAt: a.updatedAt.toISOString(),
    })),
    ...cyber.map((a) => ({
      id: a.id,
      category: "cyber" as const,
      categoryLabel: ASSET_CATEGORIES.cyber.label,
      clientId: a.clientId,
      title: a.controlArea,
      subtitle: a.solutionSupplier,
      riskRating: a.riskRating,
      status: a.status,
      reasons: safeReasons(a.flagReasons),
      updatedAt: a.updatedAt.toISOString(),
    })),
    ...migration.map((a) => ({
      id: a.id,
      category: "migration" as const,
      categoryLabel: ASSET_CATEGORIES.migration.label,
      clientId: a.clientId,
      title: a.area,
      subtitle: a.checkName,
      riskRating: a.riskRating,
      status: a.status,
      reasons: safeReasons(a.flagReasons),
      updatedAt: a.updatedAt.toISOString(),
    })),
  ];

  return items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}
