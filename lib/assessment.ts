import { prisma } from "@/lib/prisma";
import type {
  DataInfraAsset,
  NetworkAsset,
  ClientComputeAsset,
  CyberControl,
  MigrationReadinessItem,
} from "@prisma/client";
import { classifyDataInfraSubtype } from "@/lib/inventory-breakdown";
import { isAnalysisRemediationStatus } from "@/lib/migration-status";
import {
  buildNetworkManufacturerProfile,
  isUbiquitiUnifiNetworkAsset,
  normalizeNetworkManufacturer,
} from "@/lib/network-infra-summary";
import { wifiStandardGeneration } from "@/lib/network-capabilities";
import { isLifecycleExpiredMarker, isLifecycleNotAnnounced } from "@/lib/parse-date";

/**
 * Auto-Assessment Engine
 * ----------------------
 * Rules for flagging (unhealthy — red) vs warning (attention needed — amber):
 *
 * FLAGGED (unhealthy):
 *  - Data Infrastructure physical servers, SAN switches, and SAN storage:
 *    warranty status/expiry, End of Support, and End of Service Life issues
 *  - Data Infrastructure virtual machines: operating system only
 *  - Network core switches, edge switches, firewalls, and Wi-Fi:
 *    warranty status/expiry, End of Support, and End of Service Life issues
 *  - Network core switches/firewalls when only one is listed for a site
 *  - Mixed known manufacturers across core switches, edge switches, and Wi-Fi
 *  - Client Compute: operating system only
 *  - Cyber controls with installed = false or partial implementation
 *  - Migration: in progress or remediation required
 *
 * WARNED (healthy but needs attention — shown in amber, NOT counted as unhealthy):
 *  - Warranty/support/service life expiry within the next 90 days, where
 *    lifecycle checks apply to the category/subtype
 *  - Cyber control with installed = null / unconfirmed
 *
 * NOTE: Software is kept for audit coverage/reporting and is not auto-flagged.
 * riskRating alone never determines flagged/warned status. It is informational
 * only and is displayed in the table for context.
 */

function isPast(date: Date | null | undefined): boolean {
  if (!date) return false;
  return date.getTime() < Date.now();
}

function isWithinDays(date: Date | null | undefined, days: number): boolean {
  if (!date) return false;
  const now = Date.now();
  const threshold = now + days * 24 * 60 * 60 * 1000;
  return date.getTime() >= now && date.getTime() < threshold;
}

export interface AssessmentResult {
  flagged: boolean;
  /** Reasons the item is unhealthy — shown in red. */
  reasons: string[];
  /** Attention items that don't make the item unhealthy — shown in amber. */
  warnings: string[];
}

function result(reasons: string[], warnings: string[] = []): AssessmentResult {
  return { flagged: reasons.length > 0, reasons, warnings };
}

function warrantyAssessment(
  warrantyStatus: string,
  warrantyExpiry: Date | null,
  endOfSupport?: Date | null,
  endOfServiceLife?: Date | null,
  options: {
    flagUnknownWarranty?: boolean;
    flagUnknownSupportLife?: boolean;
    flagUnknownServiceLife?: boolean;
    requireWarrantyExpiry?: boolean;
    warningWindowDays?: number;
  } = {}
): { reasons: string[]; warnings: string[] } {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const warningWindowDays = options.warningWindowDays ?? 90;

  // Warranty expiry — past → flagged, within the configured window → warned
  if (options.flagUnknownWarranty && warrantyStatus === "UNKNOWN" && !warrantyExpiry) {
    reasons.push("Warranty status unknown");
  } else if (warrantyStatus === "EXPIRED" || isLifecycleExpiredMarker(warrantyExpiry) || isPast(warrantyExpiry)) {
    reasons.push("Warranty expired");
  } else if (options.requireWarrantyExpiry && !warrantyExpiry) {
    reasons.push("Warranty expiry unknown");
  } else if (isWithinDays(warrantyExpiry, warningWindowDays)) {
    warnings.push(`Warranty expires within ${warningWindowDays} days`);
  }

  // End of Support — past → flagged, within the configured window → warned
  if (
    !isLifecycleNotAnnounced(endOfSupport) &&
    (warrantyStatus === "END_OF_SUPPORT" || isLifecycleExpiredMarker(endOfSupport) || isPast(endOfSupport))
  ) {
    reasons.push("End of Support date has passed");
  } else if (isWithinDays(endOfSupport, warningWindowDays)) {
    warnings.push(`End of Support within ${warningWindowDays} days`);
  }

  // End of Service Life — past → flagged, within the configured window → warned
  if (
    !isLifecycleNotAnnounced(endOfServiceLife) &&
    (warrantyStatus === "END_OF_SERVICE_LIFE" || isLifecycleExpiredMarker(endOfServiceLife) || isPast(endOfServiceLife))
  ) {
    reasons.push("End of Service Life date has passed");
  } else if (isWithinDays(endOfServiceLife, warningWindowDays)) {
    warnings.push(`End of Service Life within ${warningWindowDays} days`);
  }

  return { reasons, warnings };
}

function normalizedOs(value: string | null | undefined): string {
  return (value ?? "").toLowerCase();
}

export function isWindows10OperatingSystem(value: string | null | undefined): boolean {
  return /\bwindows\s*10\b/.test(normalizedOs(value));
}

export function isUnmanagedDeviceCategory(value: string | null | undefined): boolean {
  return /\bunmanaged\b/.test((value ?? "").toLowerCase());
}

export function clientComputeEndOfLifeOsReason(operatingSystem: string | null | undefined): string | null {
  if (isWindows10OperatingSystem(operatingSystem)) {
    return "Operating system is end-of-life (Windows 10)";
  }
  return null;
}

export function dataInfraEndOfLifeOsReason(osHypervisor: string | null | undefined): string | null {
  const os = normalizedOs(osHypervisor);
  if (!os) return null;
  const windowsServerVersion = ["2008", "2012", "2016", "2019", "2022", "2025"].find(
    (version) =>
      new RegExp(`\\b(?:windows\\s+)?server\\s+${version}\\b`).test(os) ||
      new RegExp(`\\bwindows\\s+${version}\\b`).test(os),
  );
  const extendedSupportEnd: Record<string, number> = {
    "2008": Date.UTC(2020, 0, 14),
    "2012": Date.UTC(2023, 9, 10),
    "2016": Date.UTC(2027, 0, 12),
    "2019": Date.UTC(2029, 0, 9),
    "2022": Date.UTC(2031, 9, 14),
    "2025": Date.UTC(2034, 9, 10),
  };
  if (windowsServerVersion && Date.now() > extendedSupportEnd[windowsServerVersion]) {
    return `Operating system is end-of-life (Windows Server ${windowsServerVersion})`;
  }
  if (/\b(?:vmware\s+)?(?:esxi|vsphere)\s+(?:6(?:\.\d+)?|7(?:\.0)?)\b/.test(os)) {
    return "Operating system is end-of-life (VMware ESXi/vSphere 7.x or older)";
  }
  if (/\b(?:centos|cestos)\s+7\b/.test(os)) {
    return "Operating system is end-of-life (CentOS 7)";
  }
  if (/\bdebian\s+(?:10|11)\b/.test(os)) {
    return "Operating system is end-of-life (Debian 11 or older)";
  }
  return null;
}

export function dataInfraExtendedSupportWarning(
  osHypervisor: string | null | undefined,
): string | null {
  const os = normalizedOs(osHypervisor);
  const version = ["2016", "2019"].find(
    (candidate) =>
      new RegExp(`\\b(?:windows\\s+)?server\\s+${candidate}\\b`).test(os) ||
      new RegExp(`\\bwindows\\s+${candidate}\\b`).test(os),
  );
  if (!version) return null;
  const extendedSupportEnd = version === "2016" ? "12/01/2027" : "09/01/2029";
  return `Operating system is in extended support (Windows Server ${version}); upgrade before ${extendedSupportEnd}`;
}

export function assessDataInfraAsset(
  asset: Pick<
    DataInfraAsset,
    | "serverName"
    | "physicalVirtual"
    | "manufacturer"
    | "model"
    | "roleWorkload"
    | "sourceSection"
    | "warrantyStatus"
    | "warrantyExpiry"
    | "endOfSupport"
    | "endOfServiceLife"
    | "osHypervisor"
  >,
  context?: {
    sanSwitchCount?: number;
  },
): AssessmentResult {
  const subtype = classifyDataInfraSubtype({
    serverName: asset.serverName,
    physicalVirtual: asset.physicalVirtual,
    manufacturer: asset.manufacturer,
    model: asset.model,
    roleWorkload: asset.roleWorkload,
    sourceSection: asset.sourceSection,
  });
  const { reasons, warnings } =
    subtype === "virtualMachines"
      ? { reasons: [], warnings: [] }
      : warrantyAssessment(asset.warrantyStatus, asset.warrantyExpiry, asset.endOfSupport, asset.endOfServiceLife, {
          flagUnknownWarranty: true,
          flagUnknownSupportLife: true,
          flagUnknownServiceLife: true,
          requireWarrantyExpiry: true,
          warningWindowDays: 365,
        });

  const legacyOsReason = dataInfraEndOfLifeOsReason(asset.osHypervisor);
  if (legacyOsReason && subtype === "virtualMachines") {
    reasons.push(legacyOsReason);
  } else if (subtype === "virtualMachines") {
    const extendedSupportWarning = dataInfraExtendedSupportWarning(asset.osHypervisor);
    if (extendedSupportWarning) warnings.push(extendedSupportWarning);
  }
  if (
    subtype !== "virtualMachines" &&
    asset.warrantyStatus === "UNKNOWN" &&
    !reasons.includes("Warranty status unknown")
  ) {
    reasons.push("Warranty status unknown");
  }
  if (subtype === "sanSwitches" && context?.sanSwitchCount === 1) {
    reasons.push("Only one SAN switch listed; SAN switching redundancy should be reviewed");
  }
  return result(reasons, warnings);
}

export function assessNetworkAsset(
  asset: Pick<
    NetworkAsset,
    "name" | "manufacturer" | "model" | "warrantyStatus" | "warrantyExpiry" | "endOfSupport" | "endOfServiceLife" | "assetType" | "wifiStandard"
  >,
  context?: {
    coreSwitchCount?: number;
    firewallCount?: number;
    networkManufacturers?: string[];
    mixedManufacturerFlag?: boolean;
  }
): AssessmentResult {
  const { reasons, warnings } = warrantyAssessment(
    asset.warrantyStatus, asset.warrantyExpiry, asset.endOfSupport, asset.endOfServiceLife,
    { flagUnknownWarranty: true, flagUnknownSupportLife: true, flagUnknownServiceLife: true }
  );
  if (isUbiquitiUnifiNetworkAsset(asset)) {
    const warrantyReasons = new Set(["Warranty status unknown", "Warranty expired"]);
    const warrantyWarnings = new Set(["Warranty expires within 90 days"]);
    for (let index = reasons.length - 1; index >= 0; index -= 1) {
      if (warrantyReasons.has(reasons[index])) reasons.splice(index, 1);
    }
    for (let index = warnings.length - 1; index >= 0; index -= 1) {
      if (warrantyWarnings.has(warnings[index])) warnings.splice(index, 1);
    }
  } else {
    const vendor = normalizeNetworkManufacturer(asset.manufacturer);
    if (vendor === "HPE Aruba" || vendor === "Ruckus") {
      const unknownReasonIndex = reasons.indexOf("Warranty status unknown");
      if (unknownReasonIndex >= 0) reasons.splice(unknownReasonIndex, 1);
      if (asset.warrantyStatus === "UNKNOWN") {
        warnings.push(`${vendor} warranty status unknown; Limited/Lifetime cover should be confirmed`);
      }
    }
  }
  if (asset.assetType === "CORE_SWITCH" && context?.coreSwitchCount === 1) {
    reasons.push("Only one core switch listed; core switching resilience should be reviewed");
  }
  if (asset.assetType === "FIREWALL" && context?.firewallCount === 1) {
    reasons.push("Only one firewall listed; high availability redundancy should be reviewed");
  }
  if (asset.assetType === "WIFI_AP" && wifiStandardGeneration(asset.wifiStandard) === 5) {
    reasons.push("Wi-Fi 5 access points require lifecycle attention");
  }
  if (
    context?.mixedManufacturerFlag &&
    (context.networkManufacturers?.length ?? 0) > 1
  ) {
    reasons.push(
      `Mixed network manufacturers across core, edge and Wi-Fi: ${context?.networkManufacturers?.join(", ")}`,
    );
  }
  return result(reasons, warnings);
}

export function assessClientComputeAsset(
  asset: Pick<
    ClientComputeAsset,
    "operatingSystem"
  >
): AssessmentResult {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const legacyOsReason = clientComputeEndOfLifeOsReason(asset.operatingSystem);
  if (legacyOsReason) {
    reasons.push(legacyOsReason);
    warnings.push("Windows 10 requires a planned move to a supported operating system");
  }
  return result(reasons, warnings);
}

export function assessSoftwareAsset(): AssessmentResult {
  return result([]);
}

export function assessCyberControl(
  control: Pick<CyberControl, "installed" | "status">
): AssessmentResult {
  const reasons: string[] = [];
  const warnings: string[] = [];

  if (control.installed === false) {
    reasons.push("Cyber control not installed");
  } else if (control.status === "IN_PROGRESS") {
    reasons.push("Cyber control partially implemented");
  } else if (control.installed === null) {
    warnings.push("Cyber control installation status unconfirmed");
  }

  return result(reasons, warnings);
}

export function assessMigrationItem(
  item: Pick<MigrationReadinessItem, "status" | "riskRating" | "targetDate" | "completedDate">
): AssessmentResult {
  const reasons: string[] = [];
  const warnings: string[] = [];
  if (item.status === "IN_PROGRESS" || item.status === "REMEDIATION_REQUIRED" || isAnalysisRemediationStatus(item.status)) {
    reasons.push("Migration status is In Progress / Remediation Required");
  }
  if (item.status === "NOT_CHECKED") {
    warnings.push("Post Project / pending migration activity");
  }
  // riskRating HIGH/CRITICAL shown in table for context but does NOT flag the item
  if (!item.completedDate && isWithinDays(item.targetDate, 90)) {
    warnings.push("Target date within 90 days");
  }
  return result(reasons, warnings);
}

/**
 * Recompute and persist the flagged/flagReasons fields for a single record
 * of a given category. Called after create/update so the dashboard and
 * flagged-items view stay in sync automatically.
 */
export async function recomputeAssessment(
  category:
    | "DATA_INFRA"
    | "NETWORK"
    | "CLIENT_COMPUTE"
    | "SOFTWARE"
    | "CYBER"
    | "MIGRATION",
  id: string
) {
  switch (category) {
    case "DATA_INFRA": {
      const asset = await prisma.dataInfraAsset.findUnique({ where: { id } });
      if (!asset) return;
      const scopedAssets = await prisma.dataInfraAsset.findMany({
        where: { clientId: asset.clientId, siteId: asset.siteId },
      });
      const sanSwitchCount = scopedAssets
        .filter((item) => classifyDataInfraSubtype(item) === "sanSwitches")
        .reduce((sum, item) => sum + (item.currentQuantity && item.currentQuantity > 0 ? item.currentQuantity : 1), 0);
      const { flagged, reasons, warnings } = assessDataInfraAsset(asset, { sanSwitchCount });
      await prisma.dataInfraAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
      });
      break;
    }
    case "NETWORK": {
      const asset = await prisma.networkAsset.findUnique({ where: { id } });
      if (!asset) return;
      const scopedNetworkAssets = await prisma.networkAsset.findMany({
        where: {
          clientId: asset.clientId,
          siteId: asset.siteId,
        },
        select: {
          id: true,
          assetType: true,
          manufacturer: true,
          currentQuantity: true,
        },
      });
      const coreSwitchCount =
        asset.assetType === "CORE_SWITCH"
          ? scopedNetworkAssets
              .filter((item) => item.assetType === "CORE_SWITCH")
              .reduce((sum, item) => sum + (item.currentQuantity ?? 1), 0)
          : undefined;
      const firewallCount =
        asset.assetType === "FIREWALL"
          ? scopedNetworkAssets
              .filter((item) => item.assetType === "FIREWALL")
              .reduce((sum, item) => sum + (item.currentQuantity ?? 1), 0)
          : undefined;
      const networkManufacturers = buildNetworkManufacturerProfile(scopedNetworkAssets).manufacturers;
      const manufacturerFlagAssetId = scopedNetworkAssets
        .filter((item) => ["CORE_SWITCH", "EDGE_SWITCH", "WIFI_AP"].includes(item.assetType))
        .sort((a, b) => a.id.localeCompare(b.id))[0]?.id;
      const { flagged, reasons, warnings } = assessNetworkAsset(asset, {
        coreSwitchCount,
        firewallCount,
        networkManufacturers,
        mixedManufacturerFlag:
          networkManufacturers.length > 1 && asset.id === manufacturerFlagAssetId,
      });
      await prisma.networkAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
      });
      break;
    }
    case "CLIENT_COMPUTE": {
      const asset = await prisma.clientComputeAsset.findUnique({ where: { id } });
      if (!asset) return;
      const { flagged, reasons, warnings } = assessClientComputeAsset(asset);
      await prisma.clientComputeAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
      });
      break;
    }
    case "SOFTWARE": {
      const asset = await prisma.softwareAsset.findUnique({ where: { id } });
      if (!asset) return;
      const { flagged, reasons, warnings } = assessSoftwareAsset();
      await prisma.softwareAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
      });
      break;
    }
    case "CYBER": {
      const control = await prisma.cyberControl.findUnique({ where: { id } });
      if (!control) return;
      const { flagged, reasons, warnings } = assessCyberControl(control);
      await prisma.cyberControl.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
      });
      break;
    }
    case "MIGRATION": {
      const item = await prisma.migrationReadinessItem.findUnique({ where: { id } });
      if (!item) return;
      const { flagged, reasons, warnings } = assessMigrationItem(item);
      await prisma.migrationReadinessItem.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
      });
      break;
    }
  }
}

/**
 * Recompute assessments for every record across all categories. Useful after
 * a bulk Excel import, or to run periodically since some rules are date-based
 * (e.g. "renewal within 90 days") and can change flagged status over time
 * even without any edits.
 */
export async function recomputeAllAssessments(clientId?: string, siteId?: string | null) {
  const where = clientId ? (siteId === undefined ? { clientId } : { clientId, siteId }) : {};

  const [dataInfra, network, compute, software, cyber, migration] = await Promise.all([
    prisma.dataInfraAsset.findMany({ where }),
    prisma.networkAsset.findMany({ where }),
    prisma.clientComputeAsset.findMany({ where }),
    prisma.softwareAsset.findMany({ where }),
    prisma.cyberControl.findMany({ where }),
    prisma.migrationReadinessItem.findMany({ where }),
  ]);

  for (const a of dataInfra) {
    const sanSwitchCount = dataInfra
      .filter((item) => item.clientId === a.clientId && item.siteId === a.siteId)
      .filter((item) => classifyDataInfraSubtype(item) === "sanSwitches")
      .reduce((sum, item) => sum + (item.currentQuantity && item.currentQuantity > 0 ? item.currentQuantity : 1), 0);
    const { flagged, reasons, warnings } = assessDataInfraAsset(a, { sanSwitchCount });
    await prisma.dataInfraAsset.update({
      where: { id: a.id },
      data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
    });
  }
  for (const a of network) {
    const scopedNetworkAssets = network.filter(
      (asset) => asset.clientId === a.clientId && asset.siteId === a.siteId
    );
    const coreSwitchCount = scopedNetworkAssets
      .filter((asset) => asset.assetType === "CORE_SWITCH")
      .reduce((sum, item) => sum + (item.currentQuantity ?? 1), 0);
    const firewallCount = scopedNetworkAssets
      .filter((asset) => asset.assetType === "FIREWALL")
      .reduce((sum, item) => sum + (item.currentQuantity ?? 1), 0);
    const networkManufacturers = buildNetworkManufacturerProfile(scopedNetworkAssets).manufacturers;
    const manufacturerFlagAssetId = scopedNetworkAssets
      .filter((asset) => ["CORE_SWITCH", "EDGE_SWITCH", "WIFI_AP"].includes(asset.assetType))
      .sort((left, right) => left.id.localeCompare(right.id))[0]?.id;
    const { flagged, reasons, warnings } = assessNetworkAsset(a, {
      coreSwitchCount,
      firewallCount,
      networkManufacturers,
      mixedManufacturerFlag:
        networkManufacturers.length > 1 && a.id === manufacturerFlagAssetId,
    });
    await prisma.networkAsset.update({
      where: { id: a.id },
      data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
    });
  }
  for (const a of compute) {
    const { flagged, reasons, warnings } = assessClientComputeAsset(a);
    await prisma.clientComputeAsset.update({
      where: { id: a.id },
      data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
    });
  }
  for (const a of software) {
    const { flagged, reasons, warnings } = assessSoftwareAsset();
    await prisma.softwareAsset.update({
      where: { id: a.id },
      data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
    });
  }
  for (const a of cyber) {
    const { flagged, reasons, warnings } = assessCyberControl(a);
    await prisma.cyberControl.update({
      where: { id: a.id },
      data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
    });
  }
  for (const a of migration) {
    const { flagged, reasons, warnings } = assessMigrationItem(a);
    await prisma.migrationReadinessItem.update({
      where: { id: a.id },
      data: { flagged, flagReasons: reasons.join("; ") || null, warnReasons: warnings.join("; ") || null },
    });
  }
}
