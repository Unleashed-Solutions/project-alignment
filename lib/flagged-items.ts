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
  /** Best-guess "replace/renew by" date sourced from the asset's warranty/support/contract fields. */
  sourceExpiryDate: string | null;
  /** Current cost of the asset as recorded on the audit, if known. */
  currentHardwareCost: number | null;
  currentSoftwareCost: number | null;
  currentMonthlyCost: number | null;
}

function safeReasons(flagReasons: string | null): string[] {
  return flagReasons ? flagReasons.split(";").map((r) => r.trim()).filter(Boolean) : [];
}

/** Earliest non-null date, used to find the most urgent renewal/replacement trigger. */
function earliestDate(...dates: (Date | null | undefined)[]): string | null {
  const valid = dates.filter((d): d is Date => !!d);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => (a < b ? a : b)).toISOString();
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
      sourceExpiryDate: earliestDate(a.endOfServiceLife, a.endOfSupport, a.warrantyExpiry),
      currentHardwareCost: a.currentHardwareCost,
      currentSoftwareCost: a.currentSoftwareCost,
      currentMonthlyCost: a.currentMonthlyCost,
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
      sourceExpiryDate: earliestDate(a.endOfServiceLife, a.endOfSupport, a.warrantyExpiry),
      currentHardwareCost: a.currentHardwareCost,
      currentSoftwareCost: a.currentSoftwareCost,
      currentMonthlyCost: a.currentMonthlyCost,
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
      sourceExpiryDate: earliestDate(a.warrantyExpiry),
      currentHardwareCost: a.currentHardwareCost,
      currentSoftwareCost: a.currentSoftwareCost,
      currentMonthlyCost: a.currentMonthlyCost,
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
      sourceExpiryDate: earliestDate(a.contractRenewalDate),
      currentHardwareCost: a.currentHardwareCost,
      currentSoftwareCost: a.currentSoftwareCost,
      currentMonthlyCost: a.currentMonthlyCost,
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
      sourceExpiryDate: earliestDate(a.renewalExpiryDate),
      currentHardwareCost: a.currentHardwareCost,
      currentSoftwareCost: a.currentSoftwareCost,
      currentMonthlyCost: a.currentMonthlyCost,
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
      sourceExpiryDate: earliestDate(a.targetDate),
      currentHardwareCost: a.currentHardwareCost,
      currentSoftwareCost: a.currentSoftwareCost,
      currentMonthlyCost: a.currentMonthlyCost,
    })),
  ];

  return items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export interface FlaggedItemAllocation {
  projectId: string;
  projectName: string;
  taskStatus: string;
}

export interface FlaggedItemWithAllocation extends FlaggedItem {
  project: FlaggedItemAllocation | null;
}

/**
 * Flagged items enriched with whether they've already been added to a
 * project (via ProjectTask.sourceItemId), so the dashboard can separate
 * "already being worked on" from "still needs action".
 */
export async function getFlaggedItemsWithAllocation(clientId?: string): Promise<FlaggedItemWithAllocation[]> {
  const items = await getFlaggedItems(clientId);
  if (items.length === 0) return [];

  const tasks = await prisma.projectTask.findMany({
    where: { sourceItemId: { in: items.map((i) => i.id) } },
    select: {
      sourceItemId: true,
      status: true,
      project: { select: { id: true, name: true } },
    },
  });

  const taskMap = new Map<string, FlaggedItemAllocation>();
  for (const t of tasks) {
    if (t.sourceItemId) {
      taskMap.set(t.sourceItemId, {
        projectId: t.project.id,
        projectName: t.project.name,
        taskStatus: t.status,
      });
    }
  }

  return items.map((item) => ({ ...item, project: taskMap.get(item.id) ?? null }));
}

/** The five "Brilliant Basics" controls every client should have covered. */
export interface BrilliantBasicStatus {
  key: string;
  label: string;
  found: boolean;
  installed: boolean | null;
  controlArea: string | null;
  riskRating: string | null;
  status: string | null;
}

const BRILLIANT_BASICS: { key: string; label: string; match: (area: string) => boolean }[] = [
  { key: "mfa", label: "MFA", match: (a) => a.includes("mfa") || a.includes("multi-factor") || a.includes("multi factor") },
  { key: "email-security", label: "Email Security", match: (a) => a.includes("email") },
  { key: "rmm", label: "RMM", match: (a) => a.includes("rmm") || a.includes("remote monitoring") },
  {
    key: "antivirus",
    label: "Anti-virus / EDR",
    match: (a) => a.includes("anti-virus") || a.includes("antivirus") || a.includes("edr") || a === "av",
  },
  {
    key: "365-backup",
    label: "Microsoft 365 Backup",
    match: (a) => a.includes("backup") && (a.includes("365") || a.includes("microsoft") || a.includes("m365")),
  },
];

/** Maps the client's Cyber Security Controls onto the "Brilliant Basics" the business should always have covered. */
export async function getBrilliantBasics(clientId: string): Promise<BrilliantBasicStatus[]> {
  const controls = await prisma.cyberControl.findMany({ where: { clientId } });
  return BRILLIANT_BASICS.map((basic) => {
    const match = controls.find((c) => basic.match(c.controlArea.toLowerCase()));
    if (!match) {
      return {
        key: basic.key,
        label: basic.label,
        found: false,
        installed: null,
        controlArea: null,
        riskRating: null,
        status: null,
      };
    }
    return {
      key: basic.key,
      label: basic.label,
      found: true,
      installed: match.installed,
      controlArea: match.controlArea,
      riskRating: match.riskRating,
      status: match.status,
    };
  });
}

export interface ClientOverview {
  id: string;
  name: string;
  totalAssets: number;
  flaggedCount: number;
  projectCount: number;
}

/** Lightweight per-client stats for the "All Clients" dashboard overview. */
export async function getClientsOverview(): Promise<ClientOverview[]> {
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });
  return Promise.all(
    clients.map(async (c) => {
      const [summary, projectCount] = await Promise.all([
        getDashboardSummary(c.id),
        prisma.project.count({ where: { clientId: c.id } }),
      ]);
      return {
        id: c.id,
        name: c.name,
        totalAssets: summary.reduce((sum, s) => sum + s.total, 0),
        flaggedCount: summary.reduce((sum, s) => sum + s.flagged, 0),
        projectCount,
      };
    })
  );
}

export interface AssetCostTotals {
  /** Sum of currentHardwareCost across every asset, i.e. original CapEx invested in hardware. */
  hardwareCost: number;
  /** Sum of currentSoftwareCost across every asset, i.e. original CapEx invested in software/support. */
  softwareCost: number;
  /** Sum of currentMonthlyCost across every asset, i.e. current operational running cost per month. */
  monthlyCost: number;
  /** How many assets have at least one cost figure recorded, for an empty-state check. */
  assetsWithCostData: number;
}

/**
 * Sums the "current cost" fields recorded directly against assets (independent
 * of whether they have been pulled into a project yet), so the estate's
 * original CapEx investment and monthly running cost can be reported as a
 * whole, or scoped to a single client.
 */
export async function getAssetCostTotals(clientId?: string): Promise<AssetCostTotals> {
  const where = clientId ? { clientId } : {};

  const [dataInfra, network, compute, software, cyber, migration] = await Promise.all([
    prisma.dataInfraAsset.aggregate({
      where,
      _sum: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
      _count: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
    }),
    prisma.networkAsset.aggregate({
      where,
      _sum: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
      _count: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
    }),
    prisma.clientComputeAsset.aggregate({
      where,
      _sum: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
      _count: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
    }),
    prisma.softwareAsset.aggregate({
      where,
      _sum: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
      _count: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
    }),
    prisma.cyberControl.aggregate({
      where,
      _sum: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
      _count: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
    }),
    prisma.migrationReadinessItem.aggregate({
      where,
      _sum: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
      _count: { currentHardwareCost: true, currentSoftwareCost: true, currentMonthlyCost: true },
    }),
  ]);

  const all = [dataInfra, network, compute, software, cyber, migration];
  return {
    hardwareCost: all.reduce((sum, r) => sum + (r._sum.currentHardwareCost ?? 0), 0),
    softwareCost: all.reduce((sum, r) => sum + (r._sum.currentSoftwareCost ?? 0), 0),
    monthlyCost: all.reduce((sum, r) => sum + (r._sum.currentMonthlyCost ?? 0), 0),
    assetsWithCostData: all.reduce(
      (sum, r) => sum + Math.max(r._count.currentHardwareCost, r._count.currentSoftwareCost, r._count.currentMonthlyCost),
      0
    ),
  };
}
