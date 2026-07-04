import * as XLSX from "xlsx";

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
