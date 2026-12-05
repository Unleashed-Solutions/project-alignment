import type { AssetCategory, Client, ProjectTaskOrigin, Site } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { clientComputeEndOfLifeOsReason, dataInfraEndOfLifeOsReason } from "@/lib/assessment";
import { BRILLIANT_BASICS, getBrilliantBasics } from "@/lib/flagged-items";
import { buildDataInfraBreakdown } from "@/lib/inventory-breakdown";
import {
  detectMigrationPlatform,
  getMigrationReadinessHeadlines,
} from "@/lib/migration-readiness";
import { assessWifi7Readiness } from "@/lib/network-capabilities";
import {
  edgeSwitchProduct,
  matchCyberControlPricebook,
  pricebookItem,
  quantityForPricebookUnit,
} from "@/lib/pricebook";
import { getCyberEssentialsReadiness } from "@/lib/cyber-essentials-readiness";
import {
  dataInfraReplacementRecommendation,
  existingModelLabel,
  networkReplacementRecommendation,
} from "@/lib/replacement-recommendations";

type ProjectGroupKey =
  | "physical-server-project"
  | "san-switch-project"
  | "san-storage-project"
  | "core-switch-project"
  | "edge-switch-project"
  | "firewall-project"
  | "firewall-redundancy-project"
  | "wifi-project"
  | "wifi-7-project"
  | "wifi-7-possible-upgrade-project"
  | "windows-10-replacement-devices"
  | "brilliant-basics-project"
  | "cyber-control-project"
  | "microsoft-migration-readiness-project"
  | "google-migration-readiness-project"
  | "cyber-essentials-readiness-project";

interface RecommendedTask {
  title: string;
  description?: string | null;
  sourceCategory?: AssetCategory | null;
  sourceItemId?: string | null;
  origin?: ProjectTaskOrigin;
  criticality?: "STANDARD" | "CRITICAL";
  newHardwareCost?: number | null;
  newSoftwareCost?: number | null;
  newSupportCost?: number | null;
  newMonthlyCost?: number | null;
  newQuantity?: number | null;
}

interface RecommendedProjectGroup {
  key: ProjectGroupKey;
  name: string;
  description: string;
  priority: "MEDIUM" | "HIGH" | "CRITICAL";
  tasks: RecommendedTask[];
  lifecycleDueDates: Date[];
}

type GeneratedProjectPriority = RecommendedProjectGroup["priority"];

const PRIORITY_RANK: Record<GeneratedProjectPriority, number> = {
  MEDIUM: 1,
  HIGH: 2,
  CRITICAL: 3,
};

function withinMonths(date: Date | null | undefined, months: number): boolean {
  if (!date) return false;
  const threshold = new Date();
  threshold.setMonth(threshold.getMonth() + months);
  return date.getTime() <= threshold.getTime();
}

const PROJECT_LIFECYCLE_MONTHS = 12;

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

function earliestDate(dates: Date[]) {
  return dates.reduce<Date | null>((earliest, date) => {
    if (!earliest || date.getTime() < earliest.getTime()) return date;
    return earliest;
  }, null);
}

function earliestLifecycleDueDate(asset: {
  warrantyExpiry?: Date | null;
  endOfSupport?: Date | null;
  endOfServiceLife?: Date | null;
}) {
  return earliestDate(
    [asset.warrantyExpiry, asset.endOfSupport, asset.endOfServiceLife].filter(
      (date): date is Date => !!date && withinMonths(date, PROJECT_LIFECYCLE_MONTHS)
    )
  );
}

function priorityForLifecycleDate(dueDate: Date): GeneratedProjectPriority {
  if (dueDate.getTime() <= addMonths(new Date(), 6).getTime()) return "CRITICAL";
  if (dueDate.getTime() <= addMonths(new Date(), 12).getTime()) return "HIGH";
  return "MEDIUM";
}

function hasPassed(date: Date | null | undefined): boolean {
  return !!date && date.getTime() < Date.now();
}

function taskKey(task: Pick<RecommendedTask, "sourceCategory" | "sourceItemId" | "title">): string {
  return task.sourceCategory && task.sourceItemId
    ? `${task.sourceCategory}:${task.sourceItemId}`
    : `synthetic:${task.title.trim().toLowerCase()}`;
}

function addTask(groups: Map<ProjectGroupKey, RecommendedProjectGroup>, key: ProjectGroupKey, task: RecommendedTask) {
  const group = groups.get(key);
  if (!group) return;
  if (group.tasks.some((existing) => taskKey(existing) === taskKey(task))) return;
  group.tasks.push(task);
}

function markProjectPriority(
  groups: Map<ProjectGroupKey, RecommendedProjectGroup>,
  key: ProjectGroupKey,
  priority: GeneratedProjectPriority
) {
  const group = groups.get(key);
  if (!group || PRIORITY_RANK[group.priority] >= PRIORITY_RANK[priority]) return;
  group.priority = priority;
}

function addLifecycleDueDate(
  groups: Map<ProjectGroupKey, RecommendedProjectGroup>,
  key: ProjectGroupKey,
  dueDate: Date | null
) {
  const group = groups.get(key);
  if (!group || !dueDate) return;
  group.lifecycleDueDates.push(dueDate);
  markProjectPriority(groups, key, priorityForLifecycleDate(dueDate));
}

function quantity(value: number | null | undefined) {
  return value && value > 0 ? value : 1;
}

function usersForScope(client: Client, site: Site | null, sites: Site[]) {
  if (site) return (site.staffCount ?? 0) + (site.studentCount ?? 0) || client.userCount || client.mailboxCount || 0;
  if (client.userCount || client.mailboxCount) return client.userCount ?? client.mailboxCount ?? 0;
  if (client.isMultiSite) return sites.reduce((sum, s) => sum + (s.staffCount ?? 0) + (s.studentCount ?? 0), 0);
  return (client.staffCount ?? 0) + (client.studentCount ?? 0);
}

function devicesForScope(client: Client, site: Site | null, sites: Site[], clientComputeQuantity: number) {
  if (site) return site.deviceCount ?? clientComputeQuantity;
  if (client.deviceCount) return client.deviceCount;
  if (client.isMultiSite) {
    const siteDeviceCount = sites.reduce((sum, s) => sum + (s.deviceCount ?? 0), 0);
    if (siteDeviceCount > 0) return siteDeviceCount;
  }
  return clientComputeQuantity;
}

function localDataForScope(client: Client, site: Site | null, sites: Site[]) {
  if (site) return site.totalLocalDataTb ?? 0;
  if (client.isMultiSite && sites.some((s) => s.totalLocalDataTb != null)) {
    return sites.reduce((sum, s) => sum + (s.totalLocalDataTb ?? 0), 0);
  }
  return client.totalLocalDataTb ?? 0;
}

function appendDescription(description: string | null | undefined, extra: string | null) {
  return [description, extra].filter(Boolean).join(" ");
}

function capabilitySourceDescription(capability: { sourceLabel?: string; sourceUrl?: string }) {
  if (!capability.sourceLabel) return "Verification source: unable to verify.";
  return `Verification source: ${capability.sourceLabel}${capability.sourceUrl ? ` (${capability.sourceUrl})` : ""}.`;
}

function cyberPricingDetails(
  control: { controlArea: string; solutionSupplier?: string | null; coverage?: string | null },
  quantities: { users: number; devices: number; localDataTb: number }
) {
  const matched = matchCyberControlPricebook(control);
  const itemQuantity = quantityForPricebookUnit(matched.item, quantities);
  const pricebookSummary = matched.item
    ? `Acronis pricebook: ${matched.item.product} (${matched.reason}${itemQuantity > 0 ? `, qty ${itemQuantity} ${matched.item.unit.toLowerCase()}` : ", no billable quantity available"}).`
    : null;
  if (!matched.item || matched.item.chargeType !== "monthly" || itemQuantity <= 0) {
    return { costs: {}, pricebookSummary };
  }
  return {
    costs: {
      newMonthlyCost: matched.item.unitPrice,
      newQuantity: itemQuantity,
    },
    pricebookSummary,
  };
}

function classifyDataInfra(asset: {
  serverName: string;
  physicalVirtual: string | null;
  manufacturer: string | null;
  model: string | null;
  roleWorkload: string | null;
  sourceSection?: string | null;
}) {
  const breakdown = buildDataInfraBreakdown([{ ...asset, currentQuantity: 1 }]);
  if (breakdown.sanSwitches > 0) return "san-switch";
  if (breakdown.sanStorage > 0) return "san-storage";
  if (breakdown.virtualMachines > 0) return "virtual-server";
  return "physical-server";
}

function lifecycleProjectTriggered(asset: {
  warrantyStatus: string | null;
  warrantyExpiry?: Date | null;
  endOfSupport?: Date | null;
  endOfServiceLife?: Date | null;
}) {
  return (
    asset.warrantyStatus === "EXPIRED" ||
    asset.warrantyStatus === "END_OF_SUPPORT" ||
    asset.warrantyStatus === "END_OF_SERVICE_LIFE" ||
    withinMonths(asset.warrantyExpiry, PROJECT_LIFECYCLE_MONTHS) ||
    withinMonths(asset.endOfSupport, PROJECT_LIFECYCLE_MONTHS) ||
    withinMonths(asset.endOfServiceLife, PROJECT_LIFECYCLE_MONTHS)
  );
}

function lifecycleProjectReasons(asset: {
  warrantyStatus: string | null;
  warrantyExpiry?: Date | null;
  endOfSupport?: Date | null;
  endOfServiceLife?: Date | null;
}) {
  const reasons: string[] = [];
  if (asset.warrantyStatus === "EXPIRED" || withinMonths(asset.warrantyExpiry, PROJECT_LIFECYCLE_MONTHS)) {
    reasons.push("warranty is expired or expires within 12 months");
  }
  if (asset.warrantyStatus === "END_OF_SUPPORT" || withinMonths(asset.endOfSupport, PROJECT_LIFECYCLE_MONTHS)) {
    reasons.push("end of support is reached or due within 12 months");
  }
  if (asset.warrantyStatus === "END_OF_SERVICE_LIFE" || withinMonths(asset.endOfServiceLife, PROJECT_LIFECYCLE_MONTHS)) {
    reasons.push("end of service life is reached or due within 12 months");
  }
  return reasons;
}

export async function generateRecommendedProjects(
  clientId: string,
  siteId: string | null,
  options: { regenerate?: boolean } = {}
) {
  const where = siteId ? { clientId, siteId } : { clientId };
  const scopeId = siteId ?? clientId;

  const groups = new Map<ProjectGroupKey, RecommendedProjectGroup>(
    [
      ["physical-server-project", "Infrastructure - Servers", "Includes physical servers with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months. Virtual machines are only included when their operating system is end of life.", "MEDIUM"],
      ["san-switch-project", "Infrastructure - SAN Switches", "Only includes SAN switches with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months.", "MEDIUM"],
      ["san-storage-project", "Infrastructure - SAN", "Only includes SAN assets with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months.", "MEDIUM"],
      ["core-switch-project", "Network - Core Switches", "Only includes core switches with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months.", "MEDIUM"],
      ["edge-switch-project", "Network - Edge Switches", "Only includes edge switches with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months.", "MEDIUM"],
      ["firewall-project", "Network - Firewalls", "Only includes firewalls with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months.", "MEDIUM"],
      ["firewall-redundancy-project", "Firewall Redundancy", "Includes firewall estates with only one firewall listed, so dual high-availability redundancy should be planned as a project.", "CRITICAL"],
      ["wifi-project", "Standard Wi-Fi Project", "Includes Wi-Fi access points with lifecycle concerns or confirmed Wi-Fi 5/6-only hardware that should be refreshed as part of a standard Wi-Fi replacement project.", "MEDIUM"],
      ["wifi-7-project", "Wi-Fi 7 Project", "Reserved for confirmed Wi-Fi 7 replacement work when the imported Wi-Fi Standard and model/manufacturer mapping indicate a dedicated Wi-Fi 7 hardware project is required.", "MEDIUM"],
      ["wifi-7-possible-upgrade-project", "Wi-Fi 7 Project (possible upgrade)", "Includes Wi-Fi access points whose imported Wi-Fi Standard is below or not confirmed as Wi-Fi 7, but whose model/manufacturer mapping indicates the hardware is already Wi-Fi 7 capable. No hardware replacement should be required.", "MEDIUM"],
      ["windows-10-replacement-devices", "Client Compute", "Only includes client compute with an out-of-date operating system, end of support, end of service life, or warranty currently expired or expiring within 12 months.", "CRITICAL"],
      ["brilliant-basics-project", "Brilliant Basics", "Only includes Brilliant Basics controls that are not implemented.", "CRITICAL"],
      ["cyber-control-project", "Cyber Controls", "Only includes cyber controls that are not implemented.", "MEDIUM"],
      ["microsoft-migration-readiness-project", "Microsoft Tenant Migration", "Resolve Microsoft tenant migration readiness findings and evidence gaps.", "CRITICAL"],
      ["google-migration-readiness-project", "Google Tenant Migration", "Resolve Google tenant migration readiness findings and evidence gaps.", "CRITICAL"],
      ["cyber-essentials-readiness-project", "Cyber Essentials Readiness", "Only includes Cyber Essentials mapped VCTO questionnaire items scored 1, 2, or 3.", "CRITICAL"],
    ].map(([key, name, description, priority]) => [
      key as ProjectGroupKey,
      { key: key as ProjectGroupKey, name, description, priority: priority as "MEDIUM" | "HIGH" | "CRITICAL", tasks: [], lifecycleDueDates: [] },
    ])
  );

  const [client, site, sites, dataInfra, network, clientCompute, cyberControls, migrationItems, brilliantBasics] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId } }),
    siteId ? prisma.site.findUniqueOrThrow({ where: { id: siteId } }) : Promise.resolve(null),
    prisma.site.findMany({ where: { clientId }, orderBy: { name: "asc" } }),
    prisma.dataInfraAsset.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.networkAsset.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.clientComputeAsset.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.cyberControl.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.migrationReadinessItem.findMany({ where, orderBy: { createdAt: "asc" } }),
    getBrilliantBasics(clientId, siteId),
  ]);

  const clientComputeQuantity = clientCompute.reduce((sum, asset) => sum + quantity(asset.quantity), 0);
  const quantities = {
    users: usersForScope(client, site, sites),
    devices: devicesForScope(client, site, sites, clientComputeQuantity),
    localDataTb: localDataForScope(client, site, sites),
  };

  const firewalls = network.filter((asset) => asset.assetType === "FIREWALL");

  for (const asset of dataInfra) {
    const classification = classifyDataInfra(asset);
    const lifecycleTriggered = lifecycleProjectTriggered(asset);
    const lifecycleDueDate = earliestLifecycleDueDate(asset);
    const osReason = dataInfraEndOfLifeOsReason(asset.osHypervisor);
    const hasLapsedSupportOrServiceLife = hasPassed(asset.endOfSupport) || hasPassed(asset.endOfServiceLife);
    const replacement = dataInfraReplacementRecommendation(asset);
    const title = existingModelLabel(asset.serverName, asset.manufacturer, asset.model);
    const lifecycleReasons = lifecycleProjectReasons(asset);
    const physicalServerDescription = [replacement?.description, osReason, ...lifecycleReasons].filter(Boolean).join("; ") || null;
    const virtualServerDescription = osReason ?? null;
    const description = [replacement?.description, osReason, ...lifecycleReasons].filter(Boolean).join("; ") || null;

    if (classification === "physical-server" && (osReason || lifecycleTriggered)) {
      markProjectPriority(groups, "physical-server-project", osReason ? "CRITICAL" : hasLapsedSupportOrServiceLife ? "HIGH" : "MEDIUM");
      addLifecycleDueDate(groups, "physical-server-project", lifecycleDueDate);
      addTask(groups, "physical-server-project", {
        title,
        description: physicalServerDescription,
        sourceCategory: "DATA_INFRA",
        sourceItemId: asset.id,
        newHardwareCost: replacement?.unitPrice ?? pricebookItem("Physical Server").unitPrice,
        newQuantity: quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      });
    }
    if (classification === "virtual-server" && osReason) {
      markProjectPriority(groups, "physical-server-project", "CRITICAL");
      addTask(groups, "physical-server-project", { title, description: virtualServerDescription, sourceCategory: "DATA_INFRA", sourceItemId: asset.id });
    }
    if (
      classification === "san-switch" &&
      (osReason || lifecycleTriggered)
    ) {
      markProjectPriority(groups, "san-switch-project", osReason ? "CRITICAL" : hasLapsedSupportOrServiceLife ? "HIGH" : "MEDIUM");
      addLifecycleDueDate(groups, "san-switch-project", lifecycleDueDate);
      addTask(groups, "san-switch-project", { title, description, sourceCategory: "DATA_INFRA", sourceItemId: asset.id });
    }
    if (classification === "san-storage" && (osReason || lifecycleTriggered)) {
      markProjectPriority(groups, "san-storage-project", osReason ? "CRITICAL" : hasLapsedSupportOrServiceLife ? "HIGH" : "MEDIUM");
      addLifecycleDueDate(groups, "san-storage-project", lifecycleDueDate);
      addTask(groups, "san-storage-project", { title, description, sourceCategory: "DATA_INFRA", sourceItemId: asset.id });
    }
  }

  for (const asset of network) {
    const wifi7Readiness = assessWifi7Readiness(asset);
    const lifecycleTriggered = lifecycleProjectTriggered(asset);
    const lifecycleDueDate = earliestLifecycleDueDate(asset);
    const hasLapsedSupportOrServiceLife = hasPassed(asset.endOfSupport) || hasPassed(asset.endOfServiceLife);
    const replacement = networkReplacementRecommendation(asset);
    const title = existingModelLabel(asset.name, asset.manufacturer, asset.model);
    const wifiReplacementReason =
      wifi7Readiness.status === "requires-hardware-refresh" || wifi7Readiness.status === "manual-review"
        ? [
            wifi7Readiness.summary,
            wifi7Readiness.capability.summary,
            capabilitySourceDescription(wifi7Readiness.capability),
          ].filter(Boolean).join("; ")
        : null;
    const description = [replacement?.description, ...lifecycleProjectReasons(asset), wifiReplacementReason].filter(Boolean).join("; ") || null;

    if (
      asset.assetType === "CORE_SWITCH" &&
      lifecycleTriggered
    ) {
      if (hasLapsedSupportOrServiceLife) markProjectPriority(groups, "core-switch-project", "HIGH");
      addLifecycleDueDate(groups, "core-switch-project", lifecycleDueDate);
      addTask(groups, "core-switch-project", {
        title,
        description,
        sourceCategory: "NETWORK",
        sourceItemId: asset.id,
        newHardwareCost: replacement?.unitPrice ?? pricebookItem("Ubiquiti Pro Max 48 PoE Core Switch").unitPrice,
        newQuantity: quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      });
    }
    if (asset.assetType === "EDGE_SWITCH" && lifecycleTriggered) {
      if (hasLapsedSupportOrServiceLife) markProjectPriority(groups, "edge-switch-project", "HIGH");
      addLifecycleDueDate(groups, "edge-switch-project", lifecycleDueDate);
      addTask(groups, "edge-switch-project", {
        title,
        description,
        sourceCategory: "NETWORK",
        sourceItemId: asset.id,
        newHardwareCost: replacement?.unitPrice ?? pricebookItem(edgeSwitchProduct(asset.portCount, asset.model).product).unitPrice,
        newQuantity: quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? edgeSwitchProduct(asset.portCount, asset.model).qtyMultiplier),
      });
    }
    if (
      asset.assetType === "FIREWALL" &&
      lifecycleTriggered
    ) {
      if (hasLapsedSupportOrServiceLife) markProjectPriority(groups, "firewall-project", "HIGH");
      addLifecycleDueDate(groups, "firewall-project", lifecycleDueDate);
      addTask(groups, "firewall-project", {
        title,
        description,
        sourceCategory: "NETWORK",
        sourceItemId: asset.id,
        criticality: "CRITICAL",
        newHardwareCost: replacement?.unitPrice ?? pricebookItem("Smoothwall 10Gb Firewall").unitPrice,
        newQuantity: quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      });
    }
    if (
      asset.assetType === "WIFI_AP" &&
      (lifecycleTriggered || wifi7Readiness.status === "requires-hardware-refresh" || wifi7Readiness.status === "manual-review")
    ) {
      if (hasLapsedSupportOrServiceLife) markProjectPriority(groups, "wifi-project", "HIGH");
      addLifecycleDueDate(groups, "wifi-project", lifecycleDueDate);
      addTask(groups, "wifi-project", {
        title,
        description,
        sourceCategory: "NETWORK",
        sourceItemId: asset.id,
        newHardwareCost: replacement?.unitPrice ?? pricebookItem("Ubiquiti U7 Pro").unitPrice,
        newQuantity: quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      });
    }
    if (wifi7Readiness.status === "possible-upgrade") {
      addTask(groups, "wifi-7-possible-upgrade-project", {
        title,
        description: [
          wifi7Readiness.requirement,
          wifi7Readiness.summary,
          capabilitySourceDescription(wifi7Readiness.capability),
        ].filter(Boolean).join("; "),
        sourceCategory: "NETWORK",
        sourceItemId: asset.id,
        newHardwareCost: null,
        newQuantity: quantity(asset.currentQuantity),
      });
    }
  }

  if (firewalls.length === 1) {
    const firewall = firewalls[0];
    addTask(groups, "firewall-redundancy-project", {
      title: existingModelLabel(firewall.name, firewall.manufacturer, firewall.model),
      description: "Only one firewall is listed; add firewall high availability so the perimeter does not depend on a single appliance.",
      sourceCategory: "NETWORK",
      sourceItemId: firewall.id,
      criticality: "CRITICAL",
      newHardwareCost: pricebookItem("Smoothwall HA Firewall Pair").unitPrice,
      newQuantity: 1,
    });
  }

  for (const asset of clientCompute) {
    const lifecycleTriggered = lifecycleProjectTriggered(asset);
    const lifecycleDueDate = earliestLifecycleDueDate(asset);
    const osReason = clientComputeEndOfLifeOsReason(asset.operatingSystem);
    const title = existingModelLabel(asset.deviceCategory, asset.manufacturer, asset.model);
    const description = [osReason, ...lifecycleProjectReasons(asset)].filter(Boolean).join("; ") || null;
    if (osReason || lifecycleTriggered) {
      markProjectPriority(groups, "windows-10-replacement-devices", osReason ? "CRITICAL" : "MEDIUM");
      addLifecycleDueDate(groups, "windows-10-replacement-devices", lifecycleDueDate);
      addTask(groups, "windows-10-replacement-devices", {
        title,
        description,
        sourceCategory: "CLIENT_COMPUTE",
        sourceItemId: asset.id,
        newQuantity: quantity(asset.quantity),
      });
    }
  }

  const brilliantBasicLabels = new Set(BRILLIANT_BASICS.map((basic) => basic.label));
  for (const basic of brilliantBasics.filter((basic) => basic.implementation !== "installed")) {
    const pricing = cyberPricingDetails({ controlArea: basic.controlArea ?? basic.label, solutionSupplier: basic.solutionSupplier, coverage: basic.coverage }, quantities);
    addTask(groups, "brilliant-basics-project", {
      title: basic.label,
      description: appendDescription(`${basic.controlArea ?? basic.label} is ${basic.implementation}.`, pricing.pricebookSummary),
      sourceCategory: "CYBER",
      sourceItemId: basic.key,
      criticality: basic.implementation === "missing" || basic.implementation === "not-audited" ? "CRITICAL" : "STANDARD",
      ...pricing.costs,
    });
  }

  for (const control of cyberControls) {
    const isBrilliantBasic = [...brilliantBasicLabels].some((label) => label === control.controlArea) ||
      BRILLIANT_BASICS.some((basic) => basic.match(control.controlArea.toLowerCase()));
    const isNotImplemented = control.installed === false;
    if (isNotImplemented && !isBrilliantBasic) {
      const pricing = cyberPricingDetails(control, quantities);
      addTask(groups, "cyber-control-project", {
        title: control.controlArea,
        description: appendDescription([control.flagReasons, control.warnReasons, control.actionsRequired].filter(Boolean).join("; ") || null, pricing.pricebookSummary),
        sourceCategory: "CYBER",
        sourceItemId: control.id,
        criticality: control.installed === false ? "CRITICAL" : "STANDARD",
        ...pricing.costs,
      });
    }
  }

  for (const item of migrationItems.filter((item) => item.flagged || !!item.flagReasons)) {
    const platform = detectMigrationPlatform(item.sourcePlatform);
    const task = {
      title: item.area,
      description: [item.checkName, item.issueFinding, item.remediationRequired, item.flagReasons].filter(Boolean).join("; ") || null,
      sourceCategory: "MIGRATION" as const,
      sourceItemId: item.id,
    };
    if (platform === "google") {
      addTask(groups, "google-migration-readiness-project", task);
    } else if (platform === "microsoft") {
      addTask(groups, "microsoft-migration-readiness-project", task);
    }
  }

  for (const headline of (await getMigrationReadinessHeadlines(clientId, siteId, scopeId)).filter((headline) => headline.status !== "pass")) {
    const task = {
      title: headline.title,
      description: `${headline.detail} ${headline.action}`,
      sourceCategory: "MIGRATION" as const,
      sourceItemId: `headline:${headline.id}`,
      origin: "CYBER_QUESTIONNAIRE" as const,
    };
    if (headline.platform === "microsoft" || headline.platform === "both") addTask(groups, "microsoft-migration-readiness-project", task);
    if (headline.platform === "google" || headline.platform === "both") addTask(groups, "google-migration-readiness-project", task);
  }

  const cyberEssentials = await getCyberEssentialsReadiness(clientId, siteId, scopeId, "", brilliantBasics);
  const cyberEssentialsProjectBlockers = cyberEssentials.blockers.filter(
    (item) => item.requirement !== "cyber-essentials-plus"
  );
  for (const blocker of cyberEssentialsProjectBlockers) {
    addTask(groups, "cyber-essentials-readiness-project", {
      title: blocker.title,
      description: `${blocker.detail} ${blocker.action}`,
      sourceItemId: blocker.id,
      origin: "CYBER_QUESTIONNAIRE",
      criticality: blocker.severity === "critical" ? "CRITICAL" : "STANDARD",
    });
  }

  const populatedGroups = [...groups.values()].filter((group) => group.tasks.length > 0);
  const existingProjects = await prisma.project.findMany({
    where: { clientId, siteId },
    include: { tasks: true },
  });
  if (existingProjects.length > 0 && !options.regenerate) {
    return {
      createdProjects: 0,
      updatedProjects: 0,
      createdTasks: 0,
      deletedProjects: 0,
      candidateProjects: populatedGroups.length,
      candidateTasks: populatedGroups.reduce((sum, group) => sum + group.tasks.length, 0),
      skipped: true,
      reason: "Recommended projects are only generated once for a client or site. Existing projects were left unchanged.",
    };
  }
  if (options.regenerate && existingProjects.length > 0) {
    await prisma.project.deleteMany({ where: { clientId, siteId } });
  }

  let createdProjects = 0;
  let createdTasks = 0;

  for (const group of populatedGroups) {
    const lifecycleDueDate = earliestDate(group.lifecycleDueDates);
    const lifecycleStartDate = lifecycleDueDate ? addMonths(lifecycleDueDate, -6) : null;
    const project = await prisma.project.create({
      data: {
        name: group.name,
        description: group.description,
        priority: group.priority,
        status: "PLANNED",
        startDate: lifecycleStartDate,
        endDate: lifecycleDueDate,
        clientId,
        siteId,
        // Assessment findings enter the sales pipeline as "Flagged".
        pipelineStage: "FLAGGED",
        probability: 5,
        source: "ASSESSMENT",
      },
      include: { tasks: true },
    });
    createdProjects += 1;

    const startOrder = project.tasks.length;
    await prisma.projectTask.createMany({
      data: group.tasks.map((task, index) => ({
        projectId: project.id,
        title: task.title,
        description: task.description ?? null,
        criticality: task.criticality ?? "STANDARD",
        sourceCategory: task.sourceCategory ?? null,
        sourceItemId: task.sourceItemId ?? null,
        origin: task.origin ?? "AUDIT",
        newHardwareCost: task.newHardwareCost ?? null,
        newSoftwareCost: task.newSoftwareCost ?? null,
        newSupportCost: task.newSupportCost ?? null,
        newMonthlyCost: task.newMonthlyCost ?? null,
        newQuantity: task.newQuantity ?? null,
        order: startOrder + index,
      })),
    });
    createdTasks += group.tasks.length;
  }

  return {
    createdProjects,
    updatedProjects: 0,
    createdTasks,
    deletedProjects: options.regenerate ? existingProjects.length : 0,
    regenerated: Boolean(options.regenerate),
    candidateProjects: populatedGroups.length,
    candidateTasks: populatedGroups.reduce((sum, group) => sum + group.tasks.length, 0),
  };
}
