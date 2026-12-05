import {
  WARRANTY_STATUS_OPTIONS,
  STATUS_OPTIONS,
  SUPPORT_STATUS_OPTIONS,
  RISK_RATING_OPTIONS,
  MIGRATION_STATUS_OPTIONS,
  PHYSICAL_VIRTUAL_OPTIONS,
  DEPLOYMENT_MODEL_OPTIONS,
  NETWORK_ASSET_TYPE_OPTIONS,
  CRITICALITY_OPTIONS,
} from "@/lib/enums";
import { normalizeMigrationStatusValue } from "@/lib/migration-status";

type Option = { value: string; label: string };

function exactMatch(raw: string, options: readonly Option[]): string | null {
  const s = raw.trim().toLowerCase();
  const found = options.find((o) => o.value.toLowerCase() === s || o.label.toLowerCase() === s);
  return found ? found.value : null;
}

/**
 * Normalizes a free-text audit spreadsheet value (e.g. "Active", "Yes - enforced",
 * "31/07/2026 (Recurring)") into a valid enum value for one of our select fields.
 * Falls back to a sensible default rather than an unmapped value, since most of
 * these Prisma columns are required (non-nullable) enums.
 *
 * `options` should be one of the shared option arrays exported from lib/enums.ts -
 * dispatch below uses reference equality to know which enum's vocabulary to use.
 */
export function normalizeSelectValue(rawValue: unknown, options: readonly Option[]): string | null {
  if (rawValue === null || rawValue === undefined) return null;
  const raw = String(rawValue).trim();
  if (!raw) return null;

  const exact = exactMatch(raw, options);
  if (exact) return exact;

  const s = raw.toLowerCase();

  if (options === WARRANTY_STATUS_OPTIONS) {
    if (s.includes("expired") || s.includes("out of warranty") || s.includes("out-of-warranty")) return "EXPIRED";
    if (s === "active" || s.includes("in warranty")) return "IN_WARRANTY";
    if (s === "limited" || s.includes("limited warranty") || s.includes("lifetime")) return "VENDOR_SUPPORT";
    if (s.includes("end of service")) return "END_OF_SERVICE_LIFE";
    if (s.includes("end of support")) return "END_OF_SUPPORT";
    if (s.includes("vendor")) return "VENDOR_SUPPORT";
    return "UNKNOWN";
  }
  if (options === STATUS_OPTIONS) {
    if (s.includes("complete") || s.includes("done")) return "COMPLETE";
    if (s.includes("in progress")) return "IN_PROGRESS";
    if (s.includes("not started")) return "NOT_STARTED";
    if (s.includes("blocked") || s.includes("expired")) return "BLOCKED";
    if (s.includes("active") || s.includes("ongoing")) return "IN_PROGRESS";
    return "NA";
  }
  if (options === SUPPORT_STATUS_OPTIONS) {
    if (s.includes("expired") || s.includes("blocked")) return "BLOCKED";
    if (s.includes("active") || s.includes("ongoing") || s.includes("in progress")) return "IN_PROGRESS";
    return "NA";
  }
  if (options === RISK_RATING_OPTIONS) {
    return "NA";
  }
  if (options === MIGRATION_STATUS_OPTIONS) {
    return normalizeMigrationStatusValue(raw);
  }
  if (options === PHYSICAL_VIRTUAL_OPTIONS) {
    if (s.startsWith("phys")) return "PHYSICAL";
    if (s.startsWith("virt")) return "VIRTUAL";
    return null;
  }
  if (options === DEPLOYMENT_MODEL_OPTIONS) {
    if (s.includes("cloud")) return "CLOUD";
    if (s.includes("hybrid")) return "HYBRID";
    return "ON_PREM";
  }
  if (options === NETWORK_ASSET_TYPE_OPTIONS) {
    if (s.includes("core")) return "CORE_SWITCH";
    if (s.includes("edge")) return "EDGE_SWITCH";
    if (s.includes("firewall")) return "FIREWALL";
    if (s.includes("wifi") || s.includes("wi-fi") || s.includes("access point") || s.includes("ap"))
      return "WIFI_AP";
    return "EDGE_SWITCH";
  }
  if (options === CRITICALITY_OPTIONS) {
    if (s.includes("medium")) return "MEDIUM";
    if (s.includes("high")) return "HIGH";
    if (s.includes("critical")) return "CRITICAL";
    return "LOW";
  }
  return null;
}

/** Maps a Network & WiFi section title (e.g. "Core Switches") to its asset type. */
export function networkAssetTypeFromSectionTitle(title: string | null): string | null {
  if (!title) return null;
  const s = title.toLowerCase();
  if (s.includes("core")) return "CORE_SWITCH";
  if (s.includes("edge")) return "EDGE_SWITCH";
  if (s.includes("firewall")) return "FIREWALL";
  if (s.includes("wifi") || s.includes("wi-fi")) return "WIFI_AP";
  return null;
}
