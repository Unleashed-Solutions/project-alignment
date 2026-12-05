import * as XLSX from "xlsx";

export const LIFECYCLE_NOT_ANNOUNCED_DATE = new Date(Date.UTC(9999, 0, 1));
export const LIFECYCLE_EXPIRED_DATE = new Date(Date.UTC(1970, 0, 1));

function dateKey(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function isLifecycleNotAnnounced(value: Date | string | null | undefined): boolean {
  if (!value) return false;
  const date = value instanceof Date ? value : new Date(value);
  return !Number.isNaN(date.getTime()) && dateKey(date) === dateKey(LIFECYCLE_NOT_ANNOUNCED_DATE);
}

export function isLifecycleExpiredMarker(value: Date | string | null | undefined): boolean {
  if (!value) return false;
  const date = value instanceof Date ? value : new Date(value);
  return !Number.isNaN(date.getTime()) && dateKey(date) === dateKey(LIFECYCLE_EXPIRED_DATE);
}

export function formatLifecycleDate(value: Date | string | null | undefined, fallback = "Unknown"): string {
  if (!value) return fallback;
  if (isLifecycleNotAnnounced(value)) return "Not announced";
  if (isLifecycleExpiredMarker(value)) return "Expired";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/**
 * Best-effort date parser for real-world audit spreadsheets, which mix:
 *  - genuine Excel date cells (already JS Date objects when read with cellDates:true)
 *  - Excel serial date numbers
 *  - ISO strings ("2029-11-13")
 *  - literal typed UK-style dates with a 4-digit year ("31/07/2026", "~31/07/2027")
 *  - Excel-formatted US-style dates with a 2-digit year ("10/31/26")
 *  - trailing notes like "31/07/2026 (Recurring)"
 *  - non-date text ("N/A", "Ongoing", "?", "Tied in with Catering Contract") -> null
 */
export function parseFlexibleDate(raw: unknown): Date | null {
  if (raw === null || raw === undefined || raw === "") return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number") {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (!parsed) return null;
    return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d));
  }

  let s = String(raw).trim();
  if (!s) return null;
  s = s.replace(/^~/, "").trim();
  s = s.replace(/\s*\([^)]*\)\s*$/, "").trim(); // strip trailing "(Recurring)" etc.
  const normalized = s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  if (
    normalized === "not announced" ||
    normalized === "not annouced" ||
    normalized === "not annoucned" ||
    normalized === "not accounced" ||
    normalized === "not announced yet" ||
    normalized === "lifetime"
  ) {
    return LIFECYCLE_NOT_ANNOUNCED_DATE;
  }
  if (normalized === "expired" || normalized === "out of support") {
    return LIFECYCLE_EXPIRED_DATE;
  }

  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));

  // 4-digit year -> UK convention D/M/YYYY (literal typed dates)
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));

  // 2-digit year -> US convention M/D/YY (Excel-formatted date cells)
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
  if (m) {
    let yr = +m[3];
    yr += yr < 70 ? 2000 : 1900;
    return new Date(Date.UTC(yr, +m[1] - 1, +m[2]));
  }

  const generic = new Date(s);
  return Number.isNaN(generic.getTime()) ? null : generic;
}
