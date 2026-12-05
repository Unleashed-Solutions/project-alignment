import { clientComputeEndOfLifeOsReason } from "@/lib/assessment";

export interface ClientComputeSummaryInput {
  deviceCategory?: string | null;
  manufacturer?: string | null;
  operatingSystem?: string | null;
  quantity?: number | null;
}

export interface ClientComputeSummaryAsset {
  name: string;
  detail: string | null;
  quantity: number;
}

export interface ClientComputeBreakdownRow {
  label: string;
  count: number;
  assets: ClientComputeSummaryAsset[];
}

export interface ClientComputeHealthBreakdownRow {
  label: string;
  count: number;
  status: "good" | "bad" | "unknown";
  assets: ClientComputeSummaryAsset[];
}

export interface ClientComputeSummary {
  totalCount: number;
  supportedOsCount: number;
  unknownOsCount: number;
  manufacturerRows: ClientComputeBreakdownRow[];
  operatingSystemRows: ClientComputeHealthBreakdownRow[];
}

function countOf(value: number | null | undefined): number {
  return value && value > 0 ? value : 1;
}

function cleanLabel(value: string | null | undefined, fallback = "Unknown"): string {
  const label = (value ?? "").replace(/\s+/g, " ").trim();
  const normalized = label.toLowerCase();
  return label && label !== "?" && normalized !== "n/a" && normalized !== "na" ? label : fallback;
}

function osLabel(value: string | null | undefined): string {
  return cleanLabel(value, "Unknown OS");
}

function osHealth(value: string | null | undefined): ClientComputeHealthBreakdownRow["status"] {
  const label = cleanLabel(value, "");
  if (!label) return "unknown";
  return clientComputeEndOfLifeOsReason(value) ? "bad" : "good";
}

function assetSummary(asset: ClientComputeSummaryInput, quantity: number): ClientComputeSummaryAsset {
  const name = cleanLabel(asset.deviceCategory, "Unnamed device");
  const detail = [asset.manufacturer, asset.operatingSystem]
    .map((value) => cleanLabel(value, ""))
    .filter(Boolean)
    .join(" | ");
  return { name, detail: detail || null, quantity };
}

function increment(map: Map<string, { count: number; assets: ClientComputeSummaryAsset[] }>, key: string, count: number, asset: ClientComputeSummaryAsset) {
  const existing = map.get(key) ?? { count: 0, assets: [] };
  existing.count += count;
  existing.assets.push(asset);
  map.set(key, existing);
}

function incrementHealth(
  map: Map<string, { count: number; status: ClientComputeHealthBreakdownRow["status"]; assets: ClientComputeSummaryAsset[] }>,
  key: string,
  status: ClientComputeHealthBreakdownRow["status"],
  count: number,
  asset: ClientComputeSummaryAsset
) {
  const existing = map.get(key) ?? { count: 0, status, assets: [] };
  existing.count += count;
  existing.assets.push(asset);
  map.set(key, existing);
}

function sortedBreakdownRows(map: Map<string, { count: number; assets: ClientComputeSummaryAsset[] }>): ClientComputeBreakdownRow[] {
  return [...map.entries()]
    .map(([label, value]) => ({ label, count: value.count, assets: value.assets }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

function sortedHealthRows(
  map: Map<string, { count: number; status: ClientComputeHealthBreakdownRow["status"]; assets: ClientComputeSummaryAsset[] }>
): ClientComputeHealthBreakdownRow[] {
  const rank = { bad: 0, unknown: 1, good: 2 };
  return [...map.entries()]
    .map(([label, value]) => ({ label, count: value.count, status: value.status, assets: value.assets }))
    .sort((a, b) => rank[a.status] - rank[b.status] || b.count - a.count || a.label.localeCompare(b.label));
}

export function buildClientComputeSummary(assets: ClientComputeSummaryInput[]): ClientComputeSummary {
  const manufacturerCounts = new Map<string, { count: number; assets: ClientComputeSummaryAsset[] }>();
  const operatingSystemCounts = new Map<string, { count: number; status: ClientComputeHealthBreakdownRow["status"]; assets: ClientComputeSummaryAsset[] }>();
  let totalCount = 0;
  let supportedOsCount = 0;
  let unknownOsCount = 0;

  for (const asset of assets) {
    const qty = countOf(asset.quantity);
    const summaryAsset = assetSummary(asset, qty);
    const osStatus = osHealth(asset.operatingSystem);

    totalCount += qty;
    if (osStatus === "good") supportedOsCount += qty;
    if (osStatus === "unknown") unknownOsCount += qty;
    increment(manufacturerCounts, cleanLabel(asset.manufacturer), qty, summaryAsset);
    incrementHealth(operatingSystemCounts, osLabel(asset.operatingSystem), osStatus, qty, summaryAsset);
  }

  return {
    totalCount,
    supportedOsCount,
    unknownOsCount,
    manufacturerRows: sortedBreakdownRows(manufacturerCounts),
    operatingSystemRows: sortedHealthRows(operatingSystemCounts),
  };
}
