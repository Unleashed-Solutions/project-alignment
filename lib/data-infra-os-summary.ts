import { dataInfraEndOfLifeOsReason } from "@/lib/assessment";
import { classifyDataInfraSubtype } from "@/lib/inventory-breakdown";
import { isLifecycleExpiredMarker, isLifecycleNotAnnounced } from "@/lib/parse-date";

export interface DataInfraOsSummaryInput {
  serverName?: string | null;
  osHypervisor: string | null;
  physicalVirtual: string | null;
  manufacturer?: string | null;
  model?: string | null;
  roleWorkload?: string | null;
  sourceSection?: string | null;
  warrantyStatus?: string | null;
  warrantyExpiry?: Date | string | null;
  endOfSupport?: Date | string | null;
  endOfServiceLife?: Date | string | null;
  currentQuantity?: number | null;
}

export interface DataInfraSummaryAsset {
  name: string;
  detail: string | null;
  physicalVirtual: string | null;
  osHypervisor: string | null;
  sourceSection: string | null;
  quantity: number;
  warrantyExpired: boolean;
}

export interface DataInfraOsSummaryRow {
  osName: string;
  physicalCount: number;
  virtualCount: number;
  totalCount: number;
  status: "current" | "outdated" | "unknown";
  outdated: boolean;
  reason: string | null;
  assets: DataInfraSummaryAsset[];
}

export interface DataInfraOsSummary {
  totalCount: number;
  physicalCount: number;
  virtualCount: number;
  outdatedCount: number;
  physicalOutdatedCount: number;
  virtualOutdatedCount: number;
  unknownCount: number;
  currentCount: number;
  notAnnouncedSupportLifeCount: number;
  notAnnouncedServiceLifeCount: number;
  currentPercent: number;
  rows: DataInfraOsSummaryRow[];
  manufacturerRows: DataInfraBreakdownRow[];
  roleWorkloadRows: DataInfraBreakdownRow[];
  warrantyRows: DataInfraHealthBreakdownRow[];
  supportLifeRows: DataInfraHealthBreakdownRow[];
  serviceLifeRows: DataInfraHealthBreakdownRow[];
}

export interface DataInfraBreakdownRow {
  label: string;
  count: number;
  assets: DataInfraSummaryAsset[];
}

export interface DataInfraHealthBreakdownRow {
  label: string;
  count: number;
  status: "good" | "bad" | "unknown";
  assets: DataInfraSummaryAsset[];
  warrantyExpiredCount: number;
}

function countOf(value: number | null | undefined): number {
  return value && value > 0 ? value : 1;
}

function normalizePhysicalVirtual(value: string | null | undefined): "physical" | "virtual" {
  const normalized = (value ?? "").toLowerCase();
  return normalized.includes("virtual") ? "virtual" : "physical";
}

function isServerOsSummaryAsset(asset: DataInfraOsSummaryInput): boolean {
  const sourceSection = (asset.sourceSection ?? "").toLowerCase();
  if (
    sourceSection.includes("san switch") ||
    sourceSection.includes("san switching") ||
    sourceSection.includes("san storage") ||
    sourceSection === "san"
  ) {
    return false;
  }
  return true;
}

function cleanLabel(value: string | null | undefined, fallback = "Unknown"): string {
  const label = (value ?? "").replace(/\s+/g, " ").trim();
  const normalized = label.toLowerCase();
  return label && label !== "?" && normalized !== "n/a" && normalized !== "na" ? label : fallback;
}

function assetSummary(asset: DataInfraOsSummaryInput, quantity: number): DataInfraSummaryAsset {
  const name = cleanLabel(asset.serverName, "Unnamed asset");
  const detail = [asset.manufacturer, asset.model, asset.roleWorkload]
    .map((value) => cleanLabel(value, ""))
    .filter(Boolean)
    .join(" | ");
  return {
    name,
    detail: detail || null,
    physicalVirtual: cleanLabel(asset.physicalVirtual, "Unknown"),
    osHypervisor: cleanLabel(asset.osHypervisor, "Version not supplied"),
    sourceSection: cleanLabel(asset.sourceSection, "Unknown"),
    quantity,
    warrantyExpired: hasExpiredWarranty(asset.warrantyStatus),
  };
}

function increment(map: Map<string, { count: number; assets: DataInfraSummaryAsset[] }>, key: string, count: number, asset: DataInfraSummaryAsset) {
  const existing = map.get(key) ?? { count: 0, assets: [] };
  existing.count += count;
  existing.assets.push(asset);
  map.set(key, existing);
}

function sortedBreakdownRows(map: Map<string, { count: number; assets: DataInfraSummaryAsset[] }>): DataInfraBreakdownRow[] {
  return [...map.entries()]
    .map(([label, value]) => ({ label, count: value.count, assets: value.assets }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function parseDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function lifecycleStatus(value: Date | string | null | undefined): DataInfraHealthBreakdownRow["status"] {
  const date = parseDate(value);
  if (!date) return "unknown";
  if (isLifecycleNotAnnounced(date)) return "good";
  if (isLifecycleExpiredMarker(date)) return "bad";
  return date.getTime() < Date.now() ? "bad" : "good";
}

function lifecycleBreakdownLabel(value: Date | string | null | undefined): string {
  const date = parseDate(value);
  if (!date) return "Unknown";
  if (isLifecycleNotAnnounced(value)) return "Not announced";
  if (isLifecycleExpiredMarker(value)) return "Expired";
  if (date.getTime() < Date.now()) return "Expired";
  return "Active";
}

function warrantyLabel(value: string | null | undefined): string {
  const status = cleanLabel(value, "UNKNOWN").toUpperCase();
  if (status === "IN_WARRANTY") return "Active";
  if (status === "EXPIRED") return "Expired";
  if (status === "VENDOR_SUPPORT") return "Limited";
  if (status === "END_OF_SUPPORT" || status === "END_OF_SERVICE_LIFE") return "Expired";
  return "Unknown";
}

function warrantyExpiryLabel(value: Date | string | null | undefined): string {
  if (!value) return "Unknown";
  if (isLifecycleNotAnnounced(value)) return "Lifetime";
  if (isLifecycleExpiredMarker(value)) return "Expired";
  const date = parseDate(value);
  if (!date) return "Unknown";
  return date.getTime() < Date.now() ? "Expired" : "Active";
}

function warrantyHealth(value: string | null | undefined): DataInfraHealthBreakdownRow["status"] {
  const status = cleanLabel(value, "UNKNOWN").toUpperCase();
  if (status === "IN_WARRANTY" || status === "VENDOR_SUPPORT") return "good";
  if (status === "EXPIRED" || status === "END_OF_SUPPORT" || status === "END_OF_SERVICE_LIFE") return "bad";
  return "unknown";
}

function hasExpiredWarranty(value: string | null | undefined): boolean {
  return cleanLabel(value, "UNKNOWN").toUpperCase() === "EXPIRED";
}

function sortedHealthRows(
  map: Map<string, { count: number; status: DataInfraHealthBreakdownRow["status"]; assets: DataInfraSummaryAsset[]; warrantyExpiredCount: number }>
): DataInfraHealthBreakdownRow[] {
  const rank = { bad: 0, unknown: 1, good: 2 };
  return [...map.entries()]
    .map(([label, value]) => ({
      label,
      count: value.count,
      status: value.status,
      assets: value.assets,
      warrantyExpiredCount: value.warrantyExpiredCount,
    }))
    .sort((a, b) => rank[a.status] - rank[b.status] || b.count - a.count || a.label.localeCompare(b.label));
}

function sortedLifecycleRows(
  map: Map<string, { count: number; status: DataInfraHealthBreakdownRow["status"]; assets: DataInfraSummaryAsset[]; warrantyExpiredCount: number }>
): DataInfraHealthBreakdownRow[] {
  const buckets: { label: string; status: DataInfraHealthBreakdownRow["status"] }[] = [
    { label: "Not announced", status: "good" },
    { label: "Expired", status: "bad" },
    { label: "Active", status: "good" },
    { label: "Unknown", status: "unknown" },
  ];
  const rows = sortedHealthRows(map);
  const byLabel = new Map(rows.map((row) => [row.label, row]));
  return buckets.map(({ label, status }) => (
    byLabel.get(label) ?? { label, count: 0, status, assets: [], warrantyExpiredCount: 0 }
  ));
}

function sortedWarrantyRows(
  map: Map<string, { count: number; status: DataInfraHealthBreakdownRow["status"]; assets: DataInfraSummaryAsset[]; warrantyExpiredCount: number }>
): DataInfraHealthBreakdownRow[] {
  const rows = sortedHealthRows(map);
  if (rows.some((row) => row.label === "Active" || row.label.startsWith("Active ·"))) return rows;
  return [
    { label: "Active", count: 0, status: "good", assets: [], warrantyExpiredCount: 0 },
    ...rows,
  ];
}

function combineHealthStatus(
  current: DataInfraHealthBreakdownRow["status"],
  next: DataInfraHealthBreakdownRow["status"]
): DataInfraHealthBreakdownRow["status"] {
  const rank = { bad: 0, unknown: 1, good: 2 };
  return rank[next] < rank[current] ? next : current;
}

export function normalizeDataInfraOsName(value: string | null | undefined): string {
  const raw = (value ?? "").replace(/\s+/g, " ").trim();
  if (!raw || raw === "?" || raw.toLowerCase() === "version?") return "Version not supplied";
  const lower = raw.toLowerCase();

  const serverYear = lower.match(/\b(?:windows\s+)?server\s+(2008|2012|2016|2019|2022|2025)\b/);
  if (serverYear) {
    const suffix = lower.includes("r2") && serverYear[1] === "2012" ? " R2" : "";
    return `Windows Server ${serverYear[1]}${suffix}`;
  }

  const windowsVersion = lower.match(/\bwindows\s+(10|11)\b/);
  if (windowsVersion) return `Windows ${windowsVersion[1]}`;

  return "Unknown / non-Windows";
}

function isUnknownDataInfraOsName(value: string): boolean {
  return value === "Unknown / non-Windows" || value === "Version not supplied";
}

export function dataInfraOsOutdatedReason(value: string | null | undefined): string | null {
  const normalizedName = normalizeDataInfraOsName(value);
  if (isUnknownDataInfraOsName(normalizedName)) return null;
  const existingReason = dataInfraEndOfLifeOsReason(value);
  if (existingReason) return existingReason;
  return null;
}

export function buildDataInfraOsSummary(assets: DataInfraOsSummaryInput[]): DataInfraOsSummary {
  const rowsByOs = new Map<string, DataInfraOsSummaryRow>();
  const manufacturerCounts = new Map<string, { count: number; assets: DataInfraSummaryAsset[] }>();
  const roleWorkloadCounts = new Map<string, { count: number; assets: DataInfraSummaryAsset[] }>();
  const warrantyCounts = new Map<string, { count: number; status: DataInfraHealthBreakdownRow["status"]; assets: DataInfraSummaryAsset[]; warrantyExpiredCount: number }>();
  const supportLifeCounts = new Map<string, { count: number; status: DataInfraHealthBreakdownRow["status"]; assets: DataInfraSummaryAsset[]; warrantyExpiredCount: number }>();
  const serviceLifeCounts = new Map<string, { count: number; status: DataInfraHealthBreakdownRow["status"]; assets: DataInfraSummaryAsset[]; warrantyExpiredCount: number }>();
  let notAnnouncedSupportLifeCount = 0;
  let notAnnouncedServiceLifeCount = 0;

  for (const asset of assets) {
    const qty = countOf(asset.currentQuantity);
    const summaryAsset = assetSummary(asset, qty);
    const warranty = `${warrantyLabel(asset.warrantyStatus)} · ${warrantyExpiryLabel(asset.warrantyExpiry)}`;
    const warrantyStatus = warrantyHealth(asset.warrantyStatus);
    const support = lifecycleBreakdownLabel(asset.endOfSupport);
    const supportStatus = lifecycleStatus(asset.endOfSupport);
    const service = lifecycleBreakdownLabel(asset.endOfServiceLife);
    const serviceStatus = lifecycleStatus(asset.endOfServiceLife);
    const subtype = classifyDataInfraSubtype({
      serverName: asset.serverName ?? "",
      physicalVirtual: asset.physicalVirtual,
      manufacturer: asset.manufacturer,
      model: asset.model,
      roleWorkload: asset.roleWorkload ?? null,
      sourceSection: asset.sourceSection,
      currentQuantity: asset.currentQuantity,
    });
    const includeLifecycleSummary = subtype !== "virtualMachines";
    if (isServerOsSummaryAsset(asset)) {
      const osName = normalizeDataInfraOsName(asset.osHypervisor);
      const kind = normalizePhysicalVirtual(asset.physicalVirtual);
      const reason = dataInfraOsOutdatedReason(asset.osHypervisor);
      const existing = rowsByOs.get(osName) ?? {
        osName,
        physicalCount: 0,
        virtualCount: 0,
        totalCount: 0,
        status: "current" as const,
        outdated: false,
        reason: null,
        assets: [],
      };

      if (kind === "virtual") {
        existing.virtualCount += qty;
      } else {
        existing.physicalCount += qty;
      }
      existing.totalCount += qty;
      existing.status = isUnknownDataInfraOsName(osName) ? "unknown" : reason !== null ? "outdated" : existing.status;
      existing.outdated = existing.status === "outdated";
      existing.reason = existing.reason ?? reason;
      existing.assets.push(summaryAsset);
      rowsByOs.set(osName, existing);
    }
    increment(manufacturerCounts, cleanLabel(asset.manufacturer), qty, summaryAsset);
    increment(roleWorkloadCounts, cleanLabel(asset.roleWorkload), qty, summaryAsset);
    if (includeLifecycleSummary) {
      if (support === "Not announced") notAnnouncedSupportLifeCount += qty;
      if (service === "Not announced") notAnnouncedServiceLifeCount += qty;
      const warrantyExpiredCount = summaryAsset.warrantyExpired ? qty : 0;
      const warrantyExisting = warrantyCounts.get(warranty) ?? { count: 0, status: warrantyStatus, assets: [], warrantyExpiredCount: 0 };
      warrantyExisting.count += qty;
      warrantyExisting.assets.push(summaryAsset);
      warrantyExisting.warrantyExpiredCount += warrantyExpiredCount;
      warrantyCounts.set(warranty, warrantyExisting);
      const supportExisting = supportLifeCounts.get(support) ?? { count: 0, status: supportStatus, assets: [], warrantyExpiredCount: 0 };
      supportExisting.count += qty;
      supportExisting.status = combineHealthStatus(supportExisting.status, supportStatus);
      supportExisting.assets.push(summaryAsset);
      supportExisting.warrantyExpiredCount += warrantyExpiredCount;
      supportLifeCounts.set(support, supportExisting);
      const serviceExisting = serviceLifeCounts.get(service) ?? { count: 0, status: serviceStatus, assets: [], warrantyExpiredCount: 0 };
      serviceExisting.count += qty;
      serviceExisting.status = combineHealthStatus(serviceExisting.status, serviceStatus);
      serviceExisting.assets.push(summaryAsset);
      serviceExisting.warrantyExpiredCount += warrantyExpiredCount;
      serviceLifeCounts.set(service, serviceExisting);
    }
  }

  const rows = [...rowsByOs.values()].sort((a, b) => {
    const rank = { outdated: 0, unknown: 1, current: 2 };
    if (a.status !== b.status) return rank[a.status] - rank[b.status];
    return b.totalCount - a.totalCount || a.osName.localeCompare(b.osName);
  });
  const totals = rows.reduce(
    (acc, row) => {
      acc.totalCount += row.totalCount;
      acc.physicalCount += row.physicalCount;
      acc.virtualCount += row.virtualCount;
      if (row.outdated) {
        acc.outdatedCount += row.totalCount;
        acc.physicalOutdatedCount += row.physicalCount;
        acc.virtualOutdatedCount += row.virtualCount;
      }
      if (row.status === "unknown") {
        acc.unknownCount += row.totalCount;
      }
      return acc;
    },
    {
      totalCount: 0,
      physicalCount: 0,
      virtualCount: 0,
      outdatedCount: 0,
      physicalOutdatedCount: 0,
      virtualOutdatedCount: 0,
      unknownCount: 0,
    }
  );
  const currentCount = Math.max(totals.totalCount - totals.outdatedCount - totals.unknownCount, 0);

  return {
    ...totals,
    currentCount,
    notAnnouncedSupportLifeCount,
    notAnnouncedServiceLifeCount,
    currentPercent: totals.totalCount > 0 ? Math.round((currentCount / totals.totalCount) * 100) : 0,
    rows,
    manufacturerRows: sortedBreakdownRows(manufacturerCounts),
    roleWorkloadRows: sortedBreakdownRows(roleWorkloadCounts),
    warrantyRows: sortedWarrantyRows(warrantyCounts),
    supportLifeRows: sortedLifecycleRows(supportLifeCounts),
    serviceLifeRows: sortedLifecycleRows(serviceLifeCounts),
  };
}
