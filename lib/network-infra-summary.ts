import { isLifecycleExpiredMarker, isLifecycleNotAnnounced } from "@/lib/parse-date";
import { wifiStandardGeneration } from "@/lib/network-capabilities";

export interface NetworkInfraSummaryInput {
  name?: string | null;
  assetType?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  warrantyStatus?: string | null;
  warrantyExpiry?: Date | string | null;
  endOfSupport?: Date | string | null;
  endOfServiceLife?: Date | string | null;
  currentQuantity?: number | null;
}

export interface NetworkManufacturerProfileInput {
  assetType?: string | null;
  manufacturer?: string | null;
}

export interface NetworkManufacturerProfile {
  manufacturers: string[];
  mixed: boolean;
}

export interface NetworkWifiProfileInput {
  assetType?: string | null;
  wifiStandard?: string | null;
  currentQuantity?: number | null;
}

export interface NetworkWifiProfile {
  wifi5: number;
  wifi6: number;
  wifi7: number;
  other: number;
  unknown: number;
  total: number;
  hasWifi5: boolean;
}

export interface UbiquitiUnifiProfileInput {
  name?: string | null;
  title?: string | null;
  assetType?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  warrantyStatus?: string | null;
  currentQuantity?: number | null;
}

export interface UbiquitiUnifiProfile {
  total: number;
  coreSwitches: number;
  edgeSwitches: number;
  wifiAccessPoints: number;
  warrantyExpired: number;
  warrantyLimited: number;
  warrantyUnknown: number;
}

export type SupportedNetworkVendor = "HPE Aruba" | "Ruckus";

export interface SupportedNetworkVendorProfile extends UbiquitiUnifiProfile {
  vendor: SupportedNetworkVendor;
  warrantyActive: number;
}

export interface NetworkInfraSummaryAsset {
  name: string;
  detail: string | null;
  assetType: string | null;
  quantity: number;
  warrantyExpired: boolean;
  ubiquitiUnifi: boolean;
}

export interface NetworkInfraBreakdownRow {
  label: string;
  count: number;
  assets: NetworkInfraSummaryAsset[];
}

export interface NetworkInfraHealthBreakdownRow {
  label: string;
  count: number;
  status: "good" | "bad" | "unknown";
  assets: NetworkInfraSummaryAsset[];
  warrantyExpiredCount: number;
}

export interface NetworkInfraSummary {
  totalCount: number;
  inWarrantyCount: number;
  inSupportLifeCount: number;
  inServiceLifeCount: number;
  notAnnouncedSupportLifeCount: number;
  notAnnouncedServiceLifeCount: number;
  ubiquitiUnifiCounts: {
    total: number;
    wifiAccessPoints: number;
    coreSwitches: number;
    edgeSwitches: number;
    unknownSupportLife: number;
  };
  firewallLineItemCount: number;
  firewallAssets: NetworkInfraSummaryAsset[];
  warrantyRows: NetworkInfraHealthBreakdownRow[];
  supportLifeRows: NetworkInfraHealthBreakdownRow[];
  serviceLifeRows: NetworkInfraHealthBreakdownRow[];
  manufacturerRows: NetworkInfraBreakdownRow[];
  modelRows: NetworkInfraBreakdownRow[];
}

export const NETWORK_SUPPORT_RENEWAL_NOTE =
  "Network support can be treated differently to server support: schools often pay for the initial warranty/support term, then do not renew because replacing an individual failed switch can be more affordable than maintaining support across every switch. N/A support may therefore be justifiable for network infrastructure, but it should still be reviewed.";

export const UBIQUITI_UNIFI_SUPPORT_NOTE =
  "If your environment has Ubiquiti/UniFi devices, these commonly include 12 months warranty and no ongoing vendor support. Expired, limited or unknown warranty can be accepted where inexpensive device replacement and sensible spares form the support model. This exception applies only to Ubiquiti/UniFi: HPE Aruba and Ruckus equipment is substantially more expensive, with Active or Limited/Lifetime cover accepted as the baseline.";

function countOf(value: number | null | undefined): number {
  return value && value > 0 ? value : 1;
}

function cleanLabel(value: string | null | undefined, fallback = "Unknown"): string {
  const label = (value ?? "").replace(/\s+/g, " ").trim();
  const normalized = label.toLowerCase();
  return label && label !== "?" && normalized !== "n/a" && normalized !== "na" ? label : fallback;
}

export function normalizeNetworkManufacturer(value: string | null | undefined): string | null {
  const label = (value ?? "").replace(/\s+/g, " ").trim();
  const normalized = label.toLowerCase();
  if (
    !label ||
    label === "?" ||
    /^(n\/?a|na|none|unknown|not recorded|tbc|-|—)$/.test(normalized)
  ) {
    return null;
  }
  if (/ubiquiti|ubiquti|unifi|uni-fi/.test(normalized)) return "Ubiquiti UniFi";
  if (/aruba|aurba|hewlett|\bhpe\b|^hp$/.test(normalized)) return "HPE Aruba";
  if (/cisco|meraki/.test(normalized)) return "Cisco";
  if (/ruckus/.test(normalized)) return "Ruckus";
  if (/tp[\s-]?link/.test(normalized)) return "TP-Link";
  if (/netgear/.test(normalized)) return "Netgear";
  return label;
}

export function buildNetworkManufacturerProfile(
  assets: NetworkManufacturerProfileInput[],
): NetworkManufacturerProfile {
  const manufacturers = [
    ...new Set(
      assets
        .filter((asset) => ["CORE_SWITCH", "EDGE_SWITCH", "WIFI_AP"].includes(asset.assetType ?? ""))
        .map((asset) => normalizeNetworkManufacturer(asset.manufacturer))
        .filter((manufacturer): manufacturer is string => Boolean(manufacturer)),
    ),
  ].sort((a, b) => a.localeCompare(b));
  return {
    manufacturers,
    mixed: manufacturers.length > 1,
  };
}

export function buildNetworkWifiProfile(
  assets: NetworkWifiProfileInput[],
): NetworkWifiProfile {
  const profile: NetworkWifiProfile = {
    wifi5: 0,
    wifi6: 0,
    wifi7: 0,
    other: 0,
    unknown: 0,
    total: 0,
    hasWifi5: false,
  };
  for (const asset of assets) {
    if (asset.assetType !== "WIFI_AP") continue;
    const quantity = countOf(asset.currentQuantity);
    const generation = wifiStandardGeneration(asset.wifiStandard);
    profile.total += quantity;
    if (generation === 5) profile.wifi5 += quantity;
    else if (generation === 6) profile.wifi6 += quantity;
    else if (generation === 7) profile.wifi7 += quantity;
    else if (generation === null) profile.unknown += quantity;
    else profile.other += quantity;
  }
  profile.hasWifi5 = profile.wifi5 > 0;
  return profile;
}

export function buildUbiquitiUnifiProfile(
  assets: UbiquitiUnifiProfileInput[],
): UbiquitiUnifiProfile {
  const profile: UbiquitiUnifiProfile = {
    total: 0,
    coreSwitches: 0,
    edgeSwitches: 0,
    wifiAccessPoints: 0,
    warrantyExpired: 0,
    warrantyLimited: 0,
    warrantyUnknown: 0,
  };
  for (const asset of assets) {
    if (!isUbiquitiUnifiNetworkAsset({
      manufacturer: asset.manufacturer,
      model: asset.model,
      name: asset.name ?? asset.title,
    })) {
      continue;
    }
    const quantity = countOf(asset.currentQuantity);
    profile.total += quantity;
    if (asset.assetType === "CORE_SWITCH") profile.coreSwitches += quantity;
    if (asset.assetType === "EDGE_SWITCH") profile.edgeSwitches += quantity;
    if (asset.assetType === "WIFI_AP") profile.wifiAccessPoints += quantity;
    const warrantyStatus = (asset.warrantyStatus ?? "").trim().toUpperCase();
    if (["EXPIRED", "END_OF_SUPPORT", "END_OF_SERVICE_LIFE"].includes(warrantyStatus)) {
      profile.warrantyExpired += quantity;
    } else if (warrantyStatus === "VENDOR_SUPPORT") {
      profile.warrantyLimited += quantity;
    } else if (!warrantyStatus || warrantyStatus === "UNKNOWN") {
      profile.warrantyUnknown += quantity;
    }
  }
  return profile;
}

export function buildSupportedNetworkVendorProfile(
  assets: UbiquitiUnifiProfileInput[],
  vendor: SupportedNetworkVendor,
): SupportedNetworkVendorProfile {
  const profile: SupportedNetworkVendorProfile = {
    vendor,
    total: 0,
    coreSwitches: 0,
    edgeSwitches: 0,
    wifiAccessPoints: 0,
    warrantyExpired: 0,
    warrantyLimited: 0,
    warrantyUnknown: 0,
    warrantyActive: 0,
  };
  for (const asset of assets) {
    if (normalizeNetworkManufacturer(asset.manufacturer) !== vendor) continue;
    const quantity = countOf(asset.currentQuantity);
    profile.total += quantity;
    if (asset.assetType === "CORE_SWITCH") profile.coreSwitches += quantity;
    if (asset.assetType === "EDGE_SWITCH") profile.edgeSwitches += quantity;
    if (asset.assetType === "WIFI_AP") profile.wifiAccessPoints += quantity;
    const warrantyStatus = (asset.warrantyStatus ?? "").trim().toUpperCase();
    if (["EXPIRED", "END_OF_SUPPORT", "END_OF_SERVICE_LIFE"].includes(warrantyStatus)) {
      profile.warrantyExpired += quantity;
    } else if (warrantyStatus === "VENDOR_SUPPORT") {
      profile.warrantyLimited += quantity;
    } else if (warrantyStatus === "IN_WARRANTY") {
      profile.warrantyActive += quantity;
    } else {
      profile.warrantyUnknown += quantity;
    }
  }
  return profile;
}

export function isUbiquitiUnifiNetworkAsset(asset: Pick<NetworkInfraSummaryInput, "manufacturer" | "model" | "name">): boolean {
  const modelText = `${asset.model ?? ""}`.toLowerCase();
  const fallbackText = `${asset.manufacturer ?? ""} ${asset.name ?? ""}`.toLowerCase();
  return /ubiquiti|ubiquti|unifi|uni-fi/.test(modelText) || /ubiquiti|ubiquti|unifi|uni-fi/.test(fallbackText);
}

function networkSubtype(assetType: string | null | undefined): "wifiAccessPoints" | "coreSwitches" | "edgeSwitches" | "other" {
  const value = (assetType ?? "").toUpperCase();
  if (value === "WIFI_AP") return "wifiAccessPoints";
  if (value === "CORE_SWITCH") return "coreSwitches";
  if (value === "EDGE_SWITCH") return "edgeSwitches";
  return "other";
}

function assetSummary(asset: NetworkInfraSummaryInput, quantity: number): NetworkInfraSummaryAsset {
  const name = cleanLabel(asset.name, "Unnamed asset");
  const detail = [asset.manufacturer, asset.model]
    .map((value) => cleanLabel(value, ""))
    .filter(Boolean)
    .join(" | ");
  return {
    name,
    detail: detail || null,
    assetType: asset.assetType ?? null,
    quantity,
    warrantyExpired: hasExpiredWarranty(asset.warrantyStatus),
    ubiquitiUnifi: isUbiquitiUnifiNetworkAsset(asset),
  };
}

function increment(map: Map<string, { count: number; assets: NetworkInfraSummaryAsset[] }>, key: string, count: number, asset: NetworkInfraSummaryAsset) {
  const existing = map.get(key) ?? { count: 0, assets: [] };
  existing.count += count;
  existing.assets.push(asset);
  map.set(key, existing);
}

function sortedBreakdownRows(map: Map<string, { count: number; assets: NetworkInfraSummaryAsset[] }>): NetworkInfraBreakdownRow[] {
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

function lifecycleStatus(value: Date | string | null | undefined): NetworkInfraHealthBreakdownRow["status"] {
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

function warrantyHealth(value: string | null | undefined): NetworkInfraHealthBreakdownRow["status"] {
  const status = cleanLabel(value, "UNKNOWN").toUpperCase();
  if (status === "IN_WARRANTY" || status === "VENDOR_SUPPORT") return "good";
  if (status === "EXPIRED" || status === "END_OF_SUPPORT" || status === "END_OF_SERVICE_LIFE") return "bad";
  return "unknown";
}

function hasExpiredWarranty(value: string | null | undefined): boolean {
  return cleanLabel(value, "UNKNOWN").toUpperCase() === "EXPIRED";
}

function sortedHealthRows(
  map: Map<string, { count: number; status: NetworkInfraHealthBreakdownRow["status"]; assets: NetworkInfraSummaryAsset[]; warrantyExpiredCount: number }>
): NetworkInfraHealthBreakdownRow[] {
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
  map: Map<string, { count: number; status: NetworkInfraHealthBreakdownRow["status"]; assets: NetworkInfraSummaryAsset[]; warrantyExpiredCount: number }>
): NetworkInfraHealthBreakdownRow[] {
  const buckets: { label: string; status: NetworkInfraHealthBreakdownRow["status"] }[] = [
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
  map: Map<string, { count: number; status: NetworkInfraHealthBreakdownRow["status"]; assets: NetworkInfraSummaryAsset[]; warrantyExpiredCount: number }>
): NetworkInfraHealthBreakdownRow[] {
  const rows = sortedHealthRows(map);
  if (rows.some((row) => row.label === "Active" || row.label.startsWith("Active ·"))) return rows;
  return [
    { label: "Active", count: 0, status: "good", assets: [], warrantyExpiredCount: 0 },
    ...rows,
  ];
}

function combineHealthStatus(
  current: NetworkInfraHealthBreakdownRow["status"],
  next: NetworkInfraHealthBreakdownRow["status"]
): NetworkInfraHealthBreakdownRow["status"] {
  const rank = { bad: 0, unknown: 1, good: 2 };
  return rank[next] < rank[current] ? next : current;
}

export function buildNetworkInfraSummary(assets: NetworkInfraSummaryInput[]): NetworkInfraSummary {
  const manufacturerCounts = new Map<string, { count: number; assets: NetworkInfraSummaryAsset[] }>();
  const modelCounts = new Map<string, { count: number; assets: NetworkInfraSummaryAsset[] }>();
  const warrantyCounts = new Map<string, { count: number; status: NetworkInfraHealthBreakdownRow["status"]; assets: NetworkInfraSummaryAsset[]; warrantyExpiredCount: number }>();
  const supportLifeCounts = new Map<string, { count: number; status: NetworkInfraHealthBreakdownRow["status"]; assets: NetworkInfraSummaryAsset[]; warrantyExpiredCount: number }>();
  const serviceLifeCounts = new Map<string, { count: number; status: NetworkInfraHealthBreakdownRow["status"]; assets: NetworkInfraSummaryAsset[]; warrantyExpiredCount: number }>();
  let totalCount = 0;
  let inWarrantyCount = 0;
  let inSupportLifeCount = 0;
  let inServiceLifeCount = 0;
  let notAnnouncedSupportLifeCount = 0;
  let notAnnouncedServiceLifeCount = 0;
  const firewallAssets: NetworkInfraSummaryAsset[] = [];
  const ubiquitiUnifiCounts = {
    total: 0,
    wifiAccessPoints: 0,
    coreSwitches: 0,
    edgeSwitches: 0,
    unknownSupportLife: 0,
  };

  for (const asset of assets) {
    const qty = countOf(asset.currentQuantity);
    const summaryAsset = assetSummary(asset, qty);
    const warranty = `${warrantyLabel(asset.warrantyStatus)} · ${warrantyExpiryLabel(asset.warrantyExpiry)}`;
    const warrantyStatus = warrantyHealth(asset.warrantyStatus);
    const support = lifecycleBreakdownLabel(asset.endOfSupport);
    const supportStatus = lifecycleStatus(asset.endOfSupport);
    const service = lifecycleBreakdownLabel(asset.endOfServiceLife);
    const serviceStatus = lifecycleStatus(asset.endOfServiceLife);
    const subtype = networkSubtype(asset.assetType);
    if (asset.assetType === "FIREWALL") {
      firewallAssets.push(summaryAsset);
    }

    totalCount += qty;
    if (warrantyStatus === "good") inWarrantyCount += qty;
    if (supportStatus === "good") inSupportLifeCount += qty;
    if (serviceStatus === "good") inServiceLifeCount += qty;
    if (support === "Not announced") notAnnouncedSupportLifeCount += qty;
    if (service === "Not announced") notAnnouncedServiceLifeCount += qty;
    if (summaryAsset.ubiquitiUnifi) {
      ubiquitiUnifiCounts.total += qty;
      if (subtype !== "other") ubiquitiUnifiCounts[subtype] += qty;
      if (supportStatus === "unknown") ubiquitiUnifiCounts.unknownSupportLife += qty;
    }
    increment(manufacturerCounts, cleanLabel(asset.manufacturer), qty, summaryAsset);
    increment(modelCounts, cleanLabel(asset.model), qty, summaryAsset);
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

  return {
    totalCount,
    inWarrantyCount,
    inSupportLifeCount,
    inServiceLifeCount,
    notAnnouncedSupportLifeCount,
    notAnnouncedServiceLifeCount,
    ubiquitiUnifiCounts,
    firewallLineItemCount: firewallAssets.length,
    firewallAssets,
    warrantyRows: sortedWarrantyRows(warrantyCounts),
    supportLifeRows: sortedLifecycleRows(supportLifeCounts),
    serviceLifeRows: sortedLifecycleRows(serviceLifeCounts),
    manufacturerRows: sortedBreakdownRows(manufacturerCounts),
    modelRows: sortedBreakdownRows(modelCounts),
  };
}
