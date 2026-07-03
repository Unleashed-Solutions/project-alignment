import * as XLSX from "xlsx";
import { ASSET_CATEGORIES, ASSET_CATEGORY_SLUGS, type AssetCategorySlug } from "@/lib/asset-config";
import { createAsset } from "@/lib/asset-db";

export interface SheetImportSummary {
  sheetName: string;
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
      normalizedHeaders.some((h) => h.includes(kw))
    );
    if (matched) score += 1;
  }
  return score;
}

function detectCategory(headers: string[]): AssetCategorySlug | null {
  let best: { slug: AssetCategorySlug; score: number } | null = null;
  for (const slug of ASSET_CATEGORY_SLUGS) {
    const score = scoreCategoryForHeaders(headers, slug);
    if (!best || score > best.score) {
      best = { slug, score };
    }
  }
  // Require at least 3 matched fields to consider it a confident match.
  if (best && best.score >= 3) return best.slug;
  return null;
}

/** Map each header to the best-matching field key for the detected category, if any. */
function buildHeaderFieldMap(
  headers: string[],
  slug: AssetCategorySlug
): Record<string, string> {
  const config = ASSET_CATEGORIES[slug];
  const map: Record<string, string> = {};
  for (const header of headers) {
    const normalizedHeader = normalize(header);
    let bestField: string | null = null;
    let bestLen = 0;
    for (const field of config.fields) {
      for (const kw of field.matchKeywords) {
        if (normalizedHeader.includes(kw) && kw.length > bestLen) {
          bestField = field.key;
          bestLen = kw.length;
        }
      }
    }
    if (bestField) map[header] = bestField;
  }
  return map;
}

export async function importWorkbook(
  buffer: ArrayBuffer,
  clientId: string
): Promise<ImportSummary> {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const summaries: SheetImportSummary[] = [];
  let totalImported = 0;

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet, {
      defval: null,
      raw: true,
    });

    if (rows.length === 0) {
      summaries.push({
        sheetName,
        matchedCategory: null,
        rowsImported: 0,
        rowsSkipped: 0,
        errors: ["Sheet is empty"],
      });
      continue;
    }

    const headers = Object.keys(rows[0]);
    const category = detectCategory(headers);

    if (!category) {
      summaries.push({
        sheetName,
        matchedCategory: null,
        rowsImported: 0,
        rowsSkipped: rows.length,
        errors: ["Could not confidently match this sheet to a known asset category"],
      });
      continue;
    }

    const headerFieldMap = buildHeaderFieldMap(headers, category);
    const config = ASSET_CATEGORIES[category];
    const titleFieldHeader = Object.entries(headerFieldMap).find(
      ([, field]) => field === config.titleField
    )?.[0];

    let rowsImported = 0;
    let rowsSkipped = 0;
    const errors: string[] = [];

    for (const row of rows) {
      // Skip fully blank rows.
      const hasAnyValue = Object.values(row).some(
        (v) => v !== null && v !== undefined && String(v).trim() !== ""
      );
      if (!hasAnyValue) continue;

      // If we know which header maps to the required title field, skip rows
      // missing it; otherwise attempt the import anyway.
      if (titleFieldHeader && !row[titleFieldHeader]) {
        rowsSkipped += 1;
        continue;
      }

      const input: Record<string, unknown> = {};
      for (const [header, fieldKey] of Object.entries(headerFieldMap)) {
        input[fieldKey] = row[header];
      }

      // Ensure the required title field always has a fallback value.
      if (!input[config.titleField]) {
        input[config.titleField] = `Imported item ${rowsImported + rowsSkipped + 1}`;
      }

      try {
        await createAsset(category, clientId, input);
        rowsImported += 1;
      } catch (err) {
        rowsSkipped += 1;
        errors.push(err instanceof Error ? err.message : "Unknown error importing row");
      }
    }

    totalImported += rowsImported;
    summaries.push({
      sheetName,
      matchedCategory: category,
      rowsImported,
      rowsSkipped,
      errors,
    });
  }

  return { sheets: summaries, totalImported };
}
