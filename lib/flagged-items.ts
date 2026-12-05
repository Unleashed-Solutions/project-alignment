import { prisma } from "@/lib/prisma";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { getDelegate } from "@/lib/asset-db";

export interface FlaggedItem {
  id: string;
  category: AssetCategorySlug;
  categoryLabel: string;
  clientId: string;
  siteId: string | null;
  title: string;
  subtitle: string | null;
  schoolName?: string | null;
  location?: string | null;
  purpose?: string | null;
  solutionSupplier?: string | null;
  coverage?: string | null;
  riskRating: string | null;
  status: string | null;
  implemented: boolean | null;
  sourcePlatform: string | null;
  requiredEvidence: string | null;
  issueFinding: string | null;
  remediationRequired: string | null;
  assetType?: string | null;
  osHypervisor?: string | null;
  physicalVirtual?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  wifiStandard?: string | null;
  roleWorkload?: string | null;
  sourceSection?: string | null;
  warrantyStatus?: string | null;
  warrantyExpiry?: string | null;
  endOfSupport?: string | null;
  endOfServiceLife?: string | null;
  currentQuantity?: number | null;
  reasons: string[];
  warnings: string[];
  updatedAt: string;
  /** Best-guess "replace/renew by" date sourced from the asset's warranty/support/contract fields. */
  sourceExpiryDate: string | null;
  /** Current cost of the asset as recorded on the audit, if known. */
  currentHardwareCost: number | null;
  currentSoftwareCost: number | null;
  currentMonthlyCost: number | null;
  usesExistingMicrosoftLicensing?: boolean;
  partOfBrilliantBasics?: boolean;
}

function safeReasons(flagReasons: string | null): string[] {
  return flagReasons ? flagReasons.split(";").map((r) => r.trim()).filter(Boolean) : [];
}

function safeWarnings(warnReasons: string | null): string[] {
  return warnReasons ? warnReasons.split(";").map((r) => r.trim()).filter(Boolean) : [];
}

/** Earliest non-null date, used to find the most urgent renewal/replacement trigger. */
function earliestDate(...dates: (Date | null | undefined)[]): string | null {
  const valid = dates.filter((d): d is Date => !!d);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => (a < b ? a : b)).toISOString();
}

/** Maps a raw Prisma asset row (any of the six categories) into the common FlaggedItem shape. */
export function mapAssetToFlaggedItem(
  slug: AssetCategorySlug,
  a: Record<string, unknown>
): FlaggedItem {
  const base = {
    id: a.id as string,
    category: slug,
    categoryLabel: ASSET_CATEGORIES[slug].label,
    clientId: a.clientId as string,
    siteId: (a.siteId as string | null) ?? null,
    updatedAt: (a.updatedAt as Date).toISOString(),
    reasons: safeReasons(a.flagReasons as string | null),
    warnings: safeWarnings((a.warnReasons as string | null) ?? null),
    currentHardwareCost: (a.currentHardwareCost as number | null) ?? null,
    currentSoftwareCost: (a.currentSoftwareCost as number | null) ?? null,
    currentMonthlyCost: (a.currentMonthlyCost as number | null) ?? null,
  };
  switch (slug) {
    case "data-infra":
      return {
        ...base,
        title: a.serverName as string,
        subtitle: [a.manufacturer, a.model].filter(Boolean).join(" "),
        location: (a.location as string | null) ?? null,
        riskRating: null,
        status: a.warrantyStatus as string | null,
        implemented: null,
        sourcePlatform: null,
        requiredEvidence: null,
        issueFinding: null,
        remediationRequired: null,
        osHypervisor: (a.osHypervisor as string | null) ?? null,
        physicalVirtual: (a.physicalVirtual as string | null) ?? null,
        manufacturer: (a.manufacturer as string | null) ?? null,
        model: (a.model as string | null) ?? null,
        roleWorkload: (a.roleWorkload as string | null) ?? null,
        sourceSection: (a.sourceSection as string | null) ?? null,
        warrantyStatus: (a.warrantyStatus as string | null) ?? null,
        warrantyExpiry: a.warrantyExpiry instanceof Date ? a.warrantyExpiry.toISOString() : null,
        endOfSupport: a.endOfSupport instanceof Date ? a.endOfSupport.toISOString() : null,
        endOfServiceLife: a.endOfServiceLife instanceof Date ? a.endOfServiceLife.toISOString() : null,
        currentQuantity: (a.currentQuantity as number | null) ?? null,
        sourceExpiryDate: earliestDate(
          a.endOfServiceLife as Date | null,
          a.endOfSupport as Date | null,
          a.warrantyExpiry as Date | null
        ),
      };
    case "network":
      return {
        ...base,
        title: a.name as string,
        subtitle: [a.manufacturer, a.model].filter(Boolean).join(" "),
        riskRating: null,
        status: a.warrantyStatus as string | null,
        implemented: null,
        sourcePlatform: null,
        requiredEvidence: null,
        issueFinding: null,
        remediationRequired: null,
        assetType: (a.assetType as string | null) ?? null,
        manufacturer: (a.manufacturer as string | null) ?? null,
        model: (a.model as string | null) ?? null,
        wifiStandard: (a.wifiStandard as string | null) ?? null,
        warrantyStatus: (a.warrantyStatus as string | null) ?? null,
        warrantyExpiry: a.warrantyExpiry instanceof Date ? a.warrantyExpiry.toISOString() : null,
        endOfSupport: a.endOfSupport instanceof Date ? a.endOfSupport.toISOString() : null,
        endOfServiceLife: a.endOfServiceLife instanceof Date ? a.endOfServiceLife.toISOString() : null,
        currentQuantity: (a.currentQuantity as number | null) ?? null,
        sourceExpiryDate: earliestDate(
          a.endOfServiceLife as Date | null,
          a.endOfSupport as Date | null,
          a.warrantyExpiry as Date | null
        ),
      };
    case "client-compute":
      return {
        ...base,
        title: a.deviceCategory as string,
        subtitle: [a.manufacturer, a.model].filter(Boolean).join(" "),
        riskRating: a.replacementPriority as string | null,
        status: a.warrantyStatus as string | null,
        implemented: null,
        sourcePlatform: null,
        requiredEvidence: null,
        issueFinding: null,
        remediationRequired: null,
        manufacturer: (a.manufacturer as string | null) ?? null,
        model: (a.model as string | null) ?? null,
        osHypervisor: (a.operatingSystem as string | null) ?? null,
        warrantyStatus: (a.warrantyStatus as string | null) ?? null,
        warrantyExpiry: a.warrantyExpiry instanceof Date ? a.warrantyExpiry.toISOString() : null,
        endOfSupport: a.endOfSupport instanceof Date ? a.endOfSupport.toISOString() : null,
        endOfServiceLife: a.endOfServiceLife instanceof Date ? a.endOfServiceLife.toISOString() : null,
        currentQuantity: (a.quantity as number | null) ?? null,
        sourceExpiryDate: earliestDate(
          a.endOfServiceLife as Date | null,
          a.endOfSupport as Date | null,
          a.warrantyExpiry as Date | null
        ),
      };
    case "software":
      return {
        ...base,
        title: a.softwareSystem as string,
        subtitle: (a.supplier as string | null) ?? null,
        purpose: (a.purpose as string | null) ?? null,
        riskRating: null,
        status: a.supportStatus as string | null,
        implemented: null,
        sourcePlatform: null,
        requiredEvidence: null,
        issueFinding: null,
        remediationRequired: null,
        sourceExpiryDate: earliestDate(a.contractRenewalDate as Date | null),
      };
    case "cyber":
      return {
        ...base,
        title: a.controlArea as string,
        subtitle: (a.solutionSupplier as string | null) ?? null,
        solutionSupplier: (a.solutionSupplier as string | null) ?? null,
        coverage: (a.coverage as string | null) ?? null,
        riskRating: a.riskRating as string | null,
        status: a.status as string | null,
        implemented: (a.installed as boolean | null) ?? null,
        sourcePlatform: null,
        requiredEvidence: null,
        issueFinding: null,
        remediationRequired: null,
        sourceExpiryDate: earliestDate(a.renewalExpiryDate as Date | null),
        usesExistingMicrosoftLicensing: Boolean(a.usesExistingMicrosoftLicensing),
        partOfBrilliantBasics: Boolean(a.partOfBrilliantBasics),
      };
    case "migration":
      return {
        ...base,
        title: a.area as string,
        subtitle: (a.checkName as string | null) ?? null,
        riskRating: a.riskRating as string | null,
        status: a.status as string | null,
        implemented: null,
        sourcePlatform: (a.sourcePlatform as string | null) ?? null,
        requiredEvidence: (a.requiredEvidence as string | null) ?? null,
        issueFinding: (a.issueFinding as string | null) ?? null,
        remediationRequired: (a.remediationRequired as string | null) ?? null,
        sourceExpiryDate: earliestDate(a.targetDate as Date | null),
      };
  }
}

export interface CategorySummary {
  slug: AssetCategorySlug;
  label: string;
  total: number;
  flagged: number;
}

export async function getDashboardSummary(clientId: string, siteId?: string | null): Promise<CategorySummary[]> {
  const where = siteId ? { clientId, siteId } : { clientId };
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

export async function getFlaggedItems(clientId?: string, siteId?: string | null): Promise<FlaggedItem[]> {
  const where = { flagged: true, ...(clientId ? { clientId } : {}), ...(siteId ? { siteId } : {}) };

  const [dataInfra, network, compute, software, cyber, migration] = await Promise.all([
    prisma.dataInfraAsset.findMany({ where }),
    prisma.networkAsset.findMany({ where }),
    prisma.clientComputeAsset.findMany({ where }),
    prisma.softwareAsset.findMany({ where }),
    prisma.cyberControl.findMany({ where }),
    prisma.migrationReadinessItem.findMany({ where }),
  ]);

  const items: FlaggedItem[] = [
    ...dataInfra.map((a) => mapAssetToFlaggedItem("data-infra", a as unknown as Record<string, unknown>)),
    ...network.map((a) => mapAssetToFlaggedItem("network", a as unknown as Record<string, unknown>)),
    ...compute.map((a) => mapAssetToFlaggedItem("client-compute", a as unknown as Record<string, unknown>)),
    ...software.map((a) => mapAssetToFlaggedItem("software", a as unknown as Record<string, unknown>)),
    ...cyber.map((a) => mapAssetToFlaggedItem("cyber", a as unknown as Record<string, unknown>)),
    ...migration.map((a) => mapAssetToFlaggedItem("migration", a as unknown as Record<string, unknown>)),
  ];

  return items.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

/**
 * Every asset line item for a client (not just flagged ones), used by the
 * Project pricing tab's "pull from asset inventory" picker so a real audit
 * line item (with its actual quantity/costs) can be dropped into a project
 * quote rather than typing a line item from scratch.
 */
export async function getAllAssetItems(clientId: string, siteId?: string | null): Promise<FlaggedItem[]> {
  const where = siteId ? { clientId, siteId } : { clientId };

  const [dataInfra, network, compute, software, cyber, migration] = await Promise.all([
    prisma.dataInfraAsset.findMany({ where }),
    prisma.networkAsset.findMany({ where }),
    prisma.clientComputeAsset.findMany({ where }),
    prisma.softwareAsset.findMany({ where }),
    prisma.cyberControl.findMany({ where }),
    prisma.migrationReadinessItem.findMany({ where }),
  ]);

  const items: FlaggedItem[] = [
    ...dataInfra.map((a) => mapAssetToFlaggedItem("data-infra", a as unknown as Record<string, unknown>)),
    ...network.map((a) => mapAssetToFlaggedItem("network", a as unknown as Record<string, unknown>)),
    ...compute.map((a) => mapAssetToFlaggedItem("client-compute", a as unknown as Record<string, unknown>)),
    ...software.map((a) => mapAssetToFlaggedItem("software", a as unknown as Record<string, unknown>)),
    ...cyber.map((a) => mapAssetToFlaggedItem("cyber", a as unknown as Record<string, unknown>)),
    ...migration.map((a) => mapAssetToFlaggedItem("migration", a as unknown as Record<string, unknown>)),
  ];

  return items.sort((a, b) => a.title.localeCompare(b.title));
}

export interface FlaggedItemAllocation {
  projectId: string;
  projectName: string;
  taskStatus: string;
}

export interface FlaggedItemWithAllocation extends FlaggedItem {
  project: FlaggedItemAllocation | null;
}

const ASSESS_CATEGORY_TO_SLUG: Record<string, AssetCategorySlug> = Object.fromEntries(
  Object.values(ASSET_CATEGORIES).map((c) => [c.assessCategory, c.slug])
) as Record<string, AssetCategorySlug>;

function taskAllocationKey(task: { sourceCategory: string | null; sourceItemId: string | null }): string | null {
  if (!task.sourceCategory || !task.sourceItemId) return null;
  if (task.sourceCategory === "CLIENT_COMPUTE" && task.sourceItemId.startsWith("windows10-")) {
    return `${task.sourceCategory}:${task.sourceItemId.slice("windows10-".length)}`;
  }
  return `${task.sourceCategory}:${task.sourceItemId}`;
}

/**
 * Flagged items enriched with whether they've already been added to a
 * project (via ProjectTask.sourceItemId), so the dashboard can separate
 * "already being worked on" from "still needs action". Items that were
 * flagged at the time they were added to a project but have since been
 * remediated (no longer flagged) are still included here, so they don't
 * silently disappear from the "already in a project" list.
 */
export async function getFlaggedItemsWithAllocation(clientId?: string, siteId?: string | null): Promise<FlaggedItemWithAllocation[]> {
  const items = await getFlaggedItems(clientId, siteId);

  const tasks = await prisma.projectTask.findMany({
    where: {
      sourceItemId: { not: null },
      ...(clientId ? { project: { clientId, ...(siteId ? { siteId } : {}) } } : {}),
    },
    select: {
      sourceItemId: true,
      sourceCategory: true,
      status: true,
      project: { select: { id: true, name: true } },
    },
  });

  const taskMap = new Map<string, FlaggedItemAllocation>();
  for (const t of tasks) {
    const key = taskAllocationKey(t);
    if (!key) continue;
    taskMap.set(key, {
      projectId: t.project.id,
      projectName: t.project.name,
      taskStatus: t.status,
    });
  }

  const knownKeys = new Set(
    items.map((i) => `${ASSET_CATEGORIES[i.category].assessCategory}:${i.id}`)
  );
  const missingTaskIds = tasks.filter((t) => {
    const key = taskAllocationKey(t);
    return t.sourceItemId && t.sourceCategory && key && !knownKeys.has(key);
  });

  // Fetch the (now possibly unflagged) source assets for tasks whose item
  // isn't in the currently-flagged set, so they still show up as "in project".
  const extraItems = (
    await Promise.all(
      missingTaskIds.map(async (t) => {
        const slug = t.sourceCategory ? ASSESS_CATEGORY_TO_SLUG[t.sourceCategory] : undefined;
        if (!slug || !t.sourceItemId) return null;
        const delegate = getDelegate(slug);
        const asset = await delegate.findUnique({ where: { id: t.sourceItemId } });
        if (!asset) return null;
        return mapAssetToFlaggedItem(slug, asset);
      })
    )
  ).filter((i): i is FlaggedItem => i !== null);

  const dedupedItems = new Map<string, FlaggedItem>();
  for (const item of [...items, ...extraItems]) {
    dedupedItems.set(`${ASSET_CATEGORIES[item.category].assessCategory}:${item.id}`, item);
  }

  return [...dedupedItems.values()].map((item) => ({
    ...item,
    project: taskMap.get(`${ASSET_CATEGORIES[item.category].assessCategory}:${item.id}`) ?? null,
  }));
}

/** The five "Brilliant Basics" controls every client should have covered. */
export interface BrilliantBasicStatus {
  key: string;
  label: string;
  found: boolean;
  installed: boolean | null;
  implementation: "installed" | "partial" | "missing" | "unknown" | "not-audited";
  controlArea: string | null;
  riskRating: string | null;
  status: string | null;
  solutionSupplier: string | null;
  coverage: string | null;
}

export const BRILLIANT_BASICS: { key: string; label: string; match: (area: string) => boolean }[] = [
  { key: "mfa", label: "MFA", match: (a) => a.includes("mfa") || a.includes("multi-factor") || a.includes("multi factor") },
  { key: "email-security", label: "Email Security", match: (a) => a.includes("email") },
  { key: "rmm", label: "RMM", match: (a) => a.includes("rmm") || a.includes("remote monitoring") || a.includes("remote management") },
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

function isPartialCyberControl(control: {
  status: string | null;
  solutionSupplier: string | null;
  coverage: string | null;
}) {
  return (
    control.status === "IN_PROGRESS" ||
    /\b(partial|partially|limited|some)\b/i.test(
      `${control.status ?? ""} ${control.solutionSupplier ?? ""} ${control.coverage ?? ""}`,
    )
  );
}

function statusFromControls(controls: Awaited<ReturnType<typeof prisma.cyberControl.findMany>>): BrilliantBasicStatus[] {
  return BRILLIANT_BASICS.map((basic) => {
    const matches = controls.filter(
      (c) =>
        basic.match(c.controlArea.toLowerCase()) &&
        c.partOfBrilliantBasics === true
    );
    const match = [...matches].sort((a, b) => {
      const score = (control: typeof a) =>
        isPartialCyberControl(control)
          ? 3
          : control.installed === true || (control.installed === null && control.status === "COMPLETE")
          ? 4
          : control.installed === null
              ? 2
              : 1;
      return score(b) - score(a);
    })[0];
    if (!match) {
      return {
        key: basic.key,
        label: basic.label,
        found: false,
        installed: null,
        implementation: "not-audited",
        controlArea: null,
        riskRating: null,
        status: null,
        solutionSupplier: null,
        coverage: null,
      };
    }
    const implementation =
      isPartialCyberControl(match)
        ? "partial"
        : match.installed === true || (match.installed === null && match.status === "COMPLETE")
        ? "installed"
        : match.installed === false
          ? "missing"
          : "unknown";
    return {
      key: basic.key,
      label: basic.label,
      found: true,
      installed: match.installed,
      implementation,
      controlArea: match.controlArea,
      riskRating: match.riskRating,
      status: match.status,
      solutionSupplier: match.solutionSupplier,
      coverage: match.coverage,
    };
  });
}

function aggregateBasicStatus(basic: BrilliantBasicStatus, siteStatuses: BrilliantBasicStatus[]): BrilliantBasicStatus {
  const foundStatuses = siteStatuses.filter((status) => status.found);
  const installedCount = siteStatuses.filter((status) => status.implementation === "installed").length;
  const missingCount = siteStatuses.filter((status) => status.implementation === "missing" || status.implementation === "not-audited").length;
  const partialCount = siteStatuses.filter((status) => status.implementation === "partial").length;
  const unknownCount = siteStatuses.filter((status) => status.implementation === "unknown").length;

  const implementation: BrilliantBasicStatus["implementation"] =
    siteStatuses.length > 0 && installedCount === siteStatuses.length
      ? "installed"
      : missingCount > 0 && installedCount === 0 && partialCount === 0
        ? "missing"
        : foundStatuses.length === 0
          ? "not-audited"
          : "partial";

  return {
    ...basic,
    found: foundStatuses.length > 0,
    installed: implementation === "installed" ? true : implementation === "missing" ? false : null,
    implementation,
    controlArea: basic.label,
    riskRating: missingCount > 0 ? "HIGH" : partialCount > 0 || unknownCount > 0 ? "MEDIUM" : null,
    status:
      implementation === "installed"
        ? "COMPLETE"
        : implementation === "partial"
          ? `${installedCount}/${siteStatuses.length} sites met`
          : implementation === "missing"
            ? "NOT_STARTED"
            : null,
    solutionSupplier: null,
    coverage: siteStatuses.length > 0 ? `${installedCount}/${siteStatuses.length} sites met` : null,
  };
}

/** Maps Cyber Security Controls onto the "Brilliant Basics" every school/trust should have covered. */
export async function getBrilliantBasics(clientId: string, siteId?: string | null): Promise<BrilliantBasicStatus[]> {
  if (!siteId) {
    const client = await prisma.client.findUnique({ where: { id: clientId }, select: { isMultiSite: true } });
    if (client?.isMultiSite) {
      const sites = await prisma.site.findMany({ where: { clientId }, select: { id: true } });
      if (sites.length > 0) {
        const perSiteStatuses = await Promise.all(sites.map((site) => getBrilliantBasics(clientId, site.id)));
        return BRILLIANT_BASICS.map((basic, index) =>
          aggregateBasicStatus(
            {
              key: basic.key,
              label: basic.label,
              found: false,
              installed: null,
              implementation: "not-audited",
              controlArea: null,
              riskRating: null,
              status: null,
              solutionSupplier: null,
              coverage: null,
            },
            perSiteStatuses.map((statuses) => statuses[index]).filter(Boolean)
          )
        );
      }
    }
  }

  const controls = await prisma.cyberControl.findMany({ where: siteId ? { clientId, siteId } : { clientId, siteId: null } });
  return statusFromControls(controls);
}

export interface ClientOverview {
  id: string;
  name: string;
  totalAssets: number;
  flaggedCount: number;
  projectCount: number;
}

/** Lightweight per-client stats for the "All Clients" dashboard overview. */
export async function getClientsOverview(clientIds?: string[]): Promise<ClientOverview[]> {
  const clients = await prisma.client.findMany({
    where: clientIds ? { id: { in: clientIds } } : undefined,
    orderBy: { name: "asc" },
  });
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

export interface SiteOverview {
  id: string;
  name: string;
  totalAssets: number;
  flaggedCount: number;
  projectCount: number;
}

/** Lightweight per-site stats for a multi-site client's "All sites" dashboard rollup. */
export async function getSitesOverview(clientId: string): Promise<SiteOverview[]> {
  const sites = await prisma.site.findMany({ where: { clientId }, orderBy: { name: "asc" } });
  return Promise.all(
    sites.map(async (s) => {
      const [summary, projectCount] = await Promise.all([
        getDashboardSummary(clientId, s.id),
        prisma.project.count({ where: { clientId, siteId: s.id } }),
      ]);
      return {
        id: s.id,
        name: s.name,
        totalAssets: summary.reduce((sum, item) => sum + item.total, 0),
        flaggedCount: summary.reduce((sum, item) => sum + item.flagged, 0),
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
export async function getAssetCostTotals(clientId?: string, siteId?: string | null): Promise<AssetCostTotals> {
  const where = siteId ? { clientId, siteId } : clientId ? { clientId } : {};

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
