import * as XLSX from "xlsx";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { createAsset } from "@/lib/asset-db";
import { NETWORK_ASSET_TYPE_OPTIONS } from "@/lib/enums";
import { normalizeSelectValue, networkAssetTypeFromSectionTitle } from "@/lib/enum-normalize";

export interface SheetImportSummary {
  sheetName: string;
  /** Section title within the sheet (e.g. "Core Switches"), or null for single-table sheets */
  sectionTitle: string | null;
  matchedCategory: AssetCategorySlug | null;
  rowsImported: number;
  rowsSkipped: number;
  errors: string[];
}

export interface ImportSummary {
  sheets: SheetImportSummary[];
  totalImported: number;
}

function normalize(header: string): string {
  return header.toLowerCase().replace(/[_/]/g, " ").replace(/\s+/g, " ").trim();
}

function isBlank(v: unknown): boolean {
  return v === null || v === undefined || String(v).trim() === "";
}

/**
 * The real audit workbook has a fixed set of tabs, only some of which map to
 * one of our six asset categories. Other tabs (High Level Info, Lookup
 * Lists, Core Application licensing comparisons, etc.) contain header-shaped
 * rows that can coincidentally share a few keywords with a category (e.g.
 * "Evidence", "Notes") without actually being that kind of data. Restricting
 * detection to the categories a sheet could plausibly contain avoids those
 * false positives.
 */
const SHEET_NAME_TO_CATEGORIES: Array<{ match: RegExp; slugs: AssetCategorySlug[] }> = [
  { match: /data infrastructure/i, slugs: ["data-infra"] },
  { match: /network.*wifi|wifi.*network|network & wifi/i, slugs: ["network"] },
  { match: /client compute/i, slugs: ["client-compute"] },
  { match: /software/i, slugs: ["software"] },
  { match: /cyber/i, slugs: ["cyber"] },
  { match: /migration/i, slugs: ["migration"] },
];

function allowedCategoriesForSheet(sheetName: string): AssetCategorySlug[] {
  for (const entry of SHEET_NAME_TO_CATEGORIES) {
    if (entry.match.test(sheetName)) return entry.slugs;
  }
  // Unrecognized sheet name (e.g. High Level Info, Lookup Lists, Core
  // Application): don't attempt any category detection.
  return [];
}

/**
 * A cell "looks like" a header label rather than free-text/prose data: short,
 * few words, and no sentence punctuation. Data rows in these workbooks often
 * contain long descriptive sentences whose words can coincidentally overlap
 * with a field's match keywords (e.g. "...confirm MFA status..." contains
 * "status"), so this guard prevents them from being mistaken for a new
 * header row.
 */
function looksLikeHeaderCell(v: unknown): boolean {
  const s = String(v).trim();
  if (s.length === 0) return true;
  if (s.length > 40) return false;
  if (/[.!?]\s/.test(s)) return false;
  if (s.split(/\s+/).length > 6) return false;
  return true;
}

function looksLikeHeaderRow(headers: string[]): boolean {
  return headers.every(looksLikeHeaderCell);
}

/** Matches a keyword against a normalized header on word boundaries, not as a raw substring. */
function headerMatchesKeyword(normalizedHeader: string, kw: string): boolean {
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(normalizedHeader);
}

/**
 * Score how well a set of column headers matches a given asset category by
 * counting how many of the category's known fields have a keyword found
 * within at least one header.
 */
function scoreCategoryForHeaders(headers: string[], slug: AssetCategorySlug): number {
  const config = ASSET_CATEGORIES[slug];
  const normalizedHeaders = headers.map(normalize);
  let score = 0;
  for (const field of config.fields) {
    const matched = field.matchKeywords.some((kw) =>
      normalizedHeaders.some((h) => headerMatchesKeyword(h, kw))
    );
    if (matched) score += 1;
  }
  return score;
}

function detectCategory(headers: string[], candidates: AssetCategorySlug[]): AssetCategorySlug | null {
  if (candidates.length === 0) return null;
  if (!looksLikeHeaderRow(headers)) return null;

  let best: { slug: AssetCategorySlug; score: number } | null = null;
  let secondBestScore = 0;
  for (const slug of candidates) {
    const score = scoreCategoryForHeaders(headers, slug);
    if (!best || score > best.score) {
      if (best) secondBestScore = best.score;
      best = { slug, score };
    } else if (score > secondBestScore) {
      secondBestScore = score;
    }
  }
  // A real header row matches most of its cells to known fields (e.g. 13/13).
  // A data row can coincidentally match a few common single-word keywords
  // (e.g. "Server" inside "Windows Server 2025", "host" inside
  // "Virtualisation host") without actually being a header, so require both
  // an absolute minimum and a high match density relative to segment size.
  const minScore = Math.max(3, Math.ceil(headers.length * 0.6));
  if (best && best.score >= minScore && best.score > secondBestScore) return best.slug;
  return null;
}

/** Map each header to the best-matching field key for the detected category, if any. */
function buildHeaderFieldMap(headers: string[], slug: AssetCategorySlug): Record<string, string> {
  const config = ASSET_CATEGORIES[slug];
  const map: Record<string, string> = {};
  for (const header of headers) {
    const normalizedHeader = normalize(header);
    let bestField: string | null = null;
    let bestLen = 0;
    for (const field of config.fields) {
      for (const kw of field.matchKeywords) {
        if (headerMatchesKeyword(normalizedHeader, kw) && kw.length > bestLen) {
          bestField = field.key;
          bestLen = kw.length;
        }
      }
    }
    if (bestField) map[header] = bestField;
  }
  return map;
}

interface HeaderSegment {
  startCol: number;
  /** header text per column, index-aligned starting at startCol */
  headers: string[];
}

/**
 * Splits a header row into one or more contiguous "table" segments,
 * separated by blank columns. Real audit workbooks sometimes place two
 * independent tables side by side on the same row (e.g. Migration
 * Readiness: M365 columns 0-11, blank spacer column 12, Google Workspace
 * columns 13-24).
 */
function splitHeaderSegments(row: unknown[]): HeaderSegment[] {
  const segments: HeaderSegment[] = [];
  let current: string[] = [];
  let currentStart = -1;

  for (let col = 0; col < row.length; col++) {
    const cell = row[col];
    if (isBlank(cell)) {
      if (current.length > 0) {
        segments.push({ startCol: currentStart, headers: current });
        current = [];
        currentStart = -1;
      }
      continue;
    }
    if (currentStart === -1) currentStart = col;
    current.push(String(cell).trim());
  }
  if (current.length > 0) segments.push({ startCol: currentStart, headers: current });
  return segments;
}

/** A recognized section of a workbook: a header run mapped to a known asset category. */
interface Section {
  sheetName: string;
  sectionTitle: string | null;
  category: AssetCategorySlug;
  startCol: number;
  /** header text per column offset from startCol */
  headers: string[];
  headerFieldMap: Record<string, string>;
  titleFieldHeader: string | null;
  rows: unknown[][];
}

function rowIsBlank(row: unknown[]): boolean {
  return row.every(isBlank);
}

/** Attempts to find recognized header segments within a row. */
function detectHeaderSegments(
  sheetName: string,
  row: unknown[],
  titleSegments: HeaderSegment[],
  candidates: AssetCategorySlug[]
): Section[] {
  const segments = splitHeaderSegments(row);
  const sections: Section[] = [];
  for (const segment of segments) {
    const category = detectCategory(segment.headers, candidates);
    if (!category) continue;
    const headerFieldMap = buildHeaderFieldMap(segment.headers, category);
    const config = ASSET_CATEGORIES[category];
    const titleFieldHeader =
      Object.entries(headerFieldMap).find(([, field]) => field === config.titleField)?.[0] ?? null;
    // Prefer a title segment whose column range overlaps this header segment
    // (handles side-by-side tables sharing one title row, e.g. "Microsoft 365
    // Migration Readiness" / "Google Workspace Migration Readiness" placed
    // above their respective column ranges). Fall back to any single title
    // when there's only one candidate, or null.
    const headerEnd = segment.startCol + segment.headers.length;
    const overlapping = titleSegments.find(
      (t) => t.startCol >= segment.startCol && t.startCol < headerEnd
    );
    const sectionTitle =
      overlapping?.headers[0] ?? (titleSegments.length === 1 ? titleSegments[0].headers[0] : null);
    sections.push({
      sheetName,
      sectionTitle: sectionTitle ?? null,
      category,
      startCol: segment.startCol,
      headers: segment.headers,
      headerFieldMap,
      titleFieldHeader,
      rows: [],
    });
  }
  return sections;
}

/** Parses a single sheet's raw grid into zero or more recognized sections. */
function parseSheetSections(sheetName: string, grid: unknown[][]): Section[] {
  const candidates = allowedCategoriesForSheet(sheetName);
  if (candidates.length === 0) return [];

  const allSections: Section[] = [];
  let activeSections: Section[] = [];
  let titleSegments: HeaderSegment[] = [];

  for (const row of grid) {
    if (rowIsBlank(row)) continue;

    const headerSections = detectHeaderSegments(sheetName, row, titleSegments, candidates);
    if (headerSections.length > 0) {
      allSections.push(...headerSections);
      activeSections = headerSections;
      continue;
    }

    // A "title" row holds one or more section labels, each isolated in its
    // own contiguous run of non-blank cells (usually a single cell per
    // label). This also covers side-by-side sub-table titles sharing one
    // row (e.g. "Microsoft 365 Migration Readiness" at column 0 and "Google
    // Workspace Migration Readiness" at column 13).
    const rowSegments = splitHeaderSegments(row);
    if (rowSegments.length > 0 && rowSegments.every((s) => s.headers.length === 1)) {
      titleSegments = rowSegments;
      activeSections = [];
      continue;
    }

    if (activeSections.length === 0) continue;

    for (const section of activeSections) {
      const slice = row.slice(section.startCol, section.startCol + section.headers.length);
      if (rowIsBlank(slice)) continue;
      section.rows.push(slice);
    }
  }

  return allSections;
}

async function importSection(section: Section, clientId: string): Promise<SheetImportSummary> {
  const config = ASSET_CATEGORIES[section.category];
  let rowsImported = 0;
  let rowsSkipped = 0;
  const errors: string[] = [];

  for (const rowSlice of section.rows) {
    const titleIdx = section.titleFieldHeader ? section.headers.indexOf(section.titleFieldHeader) : -1;
    if (titleIdx >= 0 && isBlank(rowSlice[titleIdx])) {
      rowsSkipped += 1;
      continue;
    }

    const input: Record<string, unknown> = {};
    section.headers.forEach((header, i) => {
      const fieldKey = section.headerFieldMap[header];
      if (fieldKey) input[fieldKey] = rowSlice[i];
    });

    if (isBlank(input[config.titleField])) {
      input[config.titleField] = `Imported item ${rowsImported + rowsSkipped + 1}`;
    }

    // Network sub-type (Core/Edge/Firewall/Wi-Fi AP) is more reliably inferred
    // from the section title than from an in-sheet "Type" column, which may
    // contain free text that doesn't map cleanly (e.g. Wi-Fi sheets whose own
    // "Type" column just repeats "Access Point").
    if (section.category === "network") {
      const fromTitle = networkAssetTypeFromSectionTitle(section.sectionTitle);
      if (fromTitle) {
        input.assetType = fromTitle;
      } else if (!isBlank(input.assetType)) {
        input.assetType = normalizeSelectValue(input.assetType, NETWORK_ASSET_TYPE_OPTIONS);
      }
    }

    try {
      await createAsset(section.category, clientId, input);
      rowsImported += 1;
    } catch (err) {
      rowsSkipped += 1;
      errors.push(err instanceof Error ? err.message : "Unknown error importing row");
    }
  }

  return {
    sheetName: section.sheetName,
    sectionTitle: section.sectionTitle,
    matchedCategory: section.category,
    rowsImported,
    rowsSkipped,
    errors,
  };
}

export async function importWorkbook(buffer: ArrayBuffer, clientId: string): Promise<ImportSummary> {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const summaries: SheetImportSummary[] = [];
  let totalImported = 0;

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const grid: unknown[][] = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: null,
      raw: true,
    });

    if (grid.length === 0 || grid.every(rowIsBlank)) {
      summaries.push({
        sheetName,
        sectionTitle: null,
        matchedCategory: null,
        rowsImported: 0,
        rowsSkipped: 0,
        errors: ["Sheet is empty"],
      });
      continue;
    }

    const sections = parseSheetSections(sheetName, grid);

    if (sections.length === 0) {
      summaries.push({
        sheetName,
        sectionTitle: null,
        matchedCategory: null,
        rowsImported: 0,
        rowsSkipped: 0,
        errors: ["Could not confidently match this sheet to a known asset category"],
      });
      continue;
    }

    for (const section of sections) {
      const summary = await importSection(section, clientId);
      totalImported += summary.rowsImported;
      summaries.push(summary);
    }
  }

  return { sheets: summaries, totalImported };
}
