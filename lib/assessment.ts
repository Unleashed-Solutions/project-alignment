import { prisma } from "@/lib/prisma";
import type {
  DataInfraAsset,
  NetworkAsset,
  ClientComputeAsset,
  SoftwareAsset,
  CyberControl,
  MigrationReadinessItem,
} from "@prisma/client";

/**
 * Auto-Assessment Engine
 * ----------------------
 * Central place for the rules that flag audit items needing attention:
 *  - Warranty expired
 *  - End of Support date has passed
 *  - End of Service Life date has passed
 *  - Cyber controls missing (installed = false)
 *  - Risk Rating is High or Critical
 *  - Status is Blocked
 *  - Contract/Renewal date is within 90 days or already passed
 */

function isPast(date: Date | null | undefined): boolean {
  if (!date) return false;
  return date.getTime() < Date.now();
}

function isWithinDaysOrPast(date: Date | null | undefined, days: number): boolean {
  if (!date) return false;
  const threshold = Date.now() + days * 24 * 60 * 60 * 1000;
  return date.getTime() < threshold;
}

export interface AssessmentResult {
  flagged: boolean;
  reasons: string[];
}

function result(reasons: string[]): AssessmentResult {
  return { flagged: reasons.length > 0, reasons };
}

function warrantyReasons(
  warrantyStatus: string,
  warrantyExpiry: Date | null,
  endOfSupport?: Date | null,
  endOfServiceLife?: Date | null
): string[] {
  const reasons: string[] = [];
  if (warrantyStatus === "EXPIRED" || isPast(warrantyExpiry)) {
    reasons.push("Warranty expired");
  }
  if (warrantyStatus === "END_OF_SUPPORT" || isPast(endOfSupport)) {
    reasons.push("End of Support date has passed");
  }
  if (warrantyStatus === "END_OF_SERVICE_LIFE" || isPast(endOfServiceLife)) {
    reasons.push("End of Service Life date has passed");
  }
  return reasons;
}

export function assessDataInfraAsset(
  asset: Pick<DataInfraAsset, "warrantyStatus" | "warrantyExpiry" | "endOfSupport" | "endOfServiceLife">
): AssessmentResult {
  return result(
    warrantyReasons(asset.warrantyStatus, asset.warrantyExpiry, asset.endOfSupport, asset.endOfServiceLife)
  );
}

export function assessNetworkAsset(
  asset: Pick<NetworkAsset, "warrantyStatus" | "warrantyExpiry" | "endOfSupport" | "endOfServiceLife">
): AssessmentResult {
  return result(
    warrantyReasons(asset.warrantyStatus, asset.warrantyExpiry, asset.endOfSupport, asset.endOfServiceLife)
  );
}

export function assessClientComputeAsset(
  asset: Pick<ClientComputeAsset, "warrantyStatus" | "warrantyExpiry" | "replacementPriority">
): AssessmentResult {
  const reasons = warrantyReasons(asset.warrantyStatus, asset.warrantyExpiry);
  if (asset.replacementPriority === "CRITICAL" || asset.replacementPriority === "HIGH") {
    reasons.push(`Replacement priority is ${asset.replacementPriority === "CRITICAL" ? "Critical" : "High"}`);
  }
  return result(reasons);
}

export function assessSoftwareAsset(
  asset: Pick<SoftwareAsset, "supportStatus" | "contractRenewalDate">
): AssessmentResult {
  const reasons: string[] = [];
  if (asset.supportStatus === "BLOCKED") {
    reasons.push("Status is Blocked");
  }
  if (isWithinDaysOrPast(asset.contractRenewalDate, 90)) {
    reasons.push(
      isPast(asset.contractRenewalDate)
        ? "Contract/renewal date has passed"
        : "Contract/renewal date is within 90 days"
    );
  }
  return result(reasons);
}

export function assessCyberControl(
  control: Pick<CyberControl, "installed" | "status" | "riskRating" | "renewalExpiryDate">
): AssessmentResult {
  const reasons: string[] = [];
  if (!control.installed) {
    reasons.push("Cyber control not installed");
  }
  if (control.riskRating === "HIGH" || control.riskRating === "CRITICAL") {
    reasons.push(`Risk rating is ${control.riskRating === "CRITICAL" ? "Critical" : "High"}`);
  }
  if (control.status === "BLOCKED") {
    reasons.push("Status is Blocked");
  }
  if (isWithinDaysOrPast(control.renewalExpiryDate, 90)) {
    reasons.push(
      isPast(control.renewalExpiryDate)
        ? "Renewal/expiry date has passed"
        : "Renewal/expiry date is within 90 days"
    );
  }
  return result(reasons);
}

export function assessMigrationItem(
  item: Pick<MigrationReadinessItem, "status" | "riskRating" | "targetDate" | "completedDate">
): AssessmentResult {
  const reasons: string[] = [];
  if (item.status === "ISSUE_FOUND" || item.status === "REMEDIATION_REQUIRED") {
    reasons.push("Migration issue or remediation required");
  }
  if (item.status === "IN_PROGRESS") {
    reasons.push("Migration in progress - not yet ready");
  }
  if (item.riskRating === "HIGH" || item.riskRating === "CRITICAL") {
    reasons.push(`Risk rating is ${item.riskRating === "CRITICAL" ? "Critical" : "High"}`);
  }
  if (!item.completedDate && isPast(item.targetDate)) {
    reasons.push("Target date has passed without completion");
  }
  return result(reasons);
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
      const { flagged, reasons } = assessDataInfraAsset(asset);
      await prisma.dataInfraAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
      break;
    }
    case "NETWORK": {
      const asset = await prisma.networkAsset.findUnique({ where: { id } });
      if (!asset) return;
      const { flagged, reasons } = assessNetworkAsset(asset);
      await prisma.networkAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
      break;
    }
    case "CLIENT_COMPUTE": {
      const asset = await prisma.clientComputeAsset.findUnique({ where: { id } });
      if (!asset) return;
      const { flagged, reasons } = assessClientComputeAsset(asset);
      await prisma.clientComputeAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
      break;
    }
    case "SOFTWARE": {
      const asset = await prisma.softwareAsset.findUnique({ where: { id } });
      if (!asset) return;
      const { flagged, reasons } = assessSoftwareAsset(asset);
      await prisma.softwareAsset.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
      break;
    }
    case "CYBER": {
      const control = await prisma.cyberControl.findUnique({ where: { id } });
      if (!control) return;
      const { flagged, reasons } = assessCyberControl(control);
      await prisma.cyberControl.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
      break;
    }
    case "MIGRATION": {
      const item = await prisma.migrationReadinessItem.findUnique({ where: { id } });
      if (!item) return;
      const { flagged, reasons } = assessMigrationItem(item);
      await prisma.migrationReadinessItem.update({
        where: { id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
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
export async function recomputeAllAssessments(clientId?: string) {
  const where = clientId ? { clientId } : {};

  const [dataInfra, network, compute, software, cyber, migration] = await Promise.all([
    prisma.dataInfraAsset.findMany({ where }),
    prisma.networkAsset.findMany({ where }),
    prisma.clientComputeAsset.findMany({ where }),
    prisma.softwareAsset.findMany({ where }),
    prisma.cyberControl.findMany({ where }),
    prisma.migrationReadinessItem.findMany({ where }),
  ]);

  await Promise.all([
    ...dataInfra.map((a) => {
      const { flagged, reasons } = assessDataInfraAsset(a);
      return prisma.dataInfraAsset.update({
        where: { id: a.id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
    }),
    ...network.map((a) => {
      const { flagged, reasons } = assessNetworkAsset(a);
      return prisma.networkAsset.update({
        where: { id: a.id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
    }),
    ...compute.map((a) => {
      const { flagged, reasons } = assessClientComputeAsset(a);
      return prisma.clientComputeAsset.update({
        where: { id: a.id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
    }),
    ...software.map((a) => {
      const { flagged, reasons } = assessSoftwareAsset(a);
      return prisma.softwareAsset.update({
        where: { id: a.id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
    }),
    ...cyber.map((a) => {
      const { flagged, reasons } = assessCyberControl(a);
      return prisma.cyberControl.update({
        where: { id: a.id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
    }),
    ...migration.map((a) => {
      const { flagged, reasons } = assessMigrationItem(a);
      return prisma.migrationReadinessItem.update({
        where: { id: a.id },
        data: { flagged, flagReasons: reasons.join("; ") || null },
      });
    }),
  ]);
}
