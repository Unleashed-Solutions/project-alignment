import * as XLSX from "xlsx";
import { ASSET_CATEGORIES, ASSET_CATEGORY_SLUGS, type AssetCategorySlug } from "@/lib/asset-config";
import { buildDataForCategory, deleteAssetsForScope, getDelegate } from "@/lib/asset-db";
import {
  assessClientComputeAsset,
  assessCyberControl,
  assessDataInfraAsset,
  assessMigrationItem,
  assessNetworkAsset,
  recomputeAllAssessments,
  assessSoftwareAsset,
} from "@/lib/assessment";
import { NETWORK_ASSET_TYPE_OPTIONS, STATUS_OPTIONS } from "@/lib/enums";
import { normalizeSelectValue, networkAssetTypeFromSectionTitle } from "@/lib/enum-normalize";
import { prisma } from "@/lib/prisma";
import { parseFlexibleDate } from "@/lib/parse-date";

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
  totalReplaced: number;
  replacedCategories: AssetCategorySlug[];
}

function normalize(header: string): string {
  return header.toLowerCase().replace(/[_/]/g, " ").replace(/\s+/g, " ").trim();
}

function isBlank(v: unknown): boolean {
  return v === null || v === undefined || String(v).trim() === "";
}

function isHeaderSpacer(v: unknown): boolean {
  if (isBlank(v)) return true;
  const value = String(v).trim().toLowerCase();
  return /^unnamed:?\s*\d*$/.test(value);
}

function isPartialValue(v: unknown): boolean {
  const value = String(v ?? "").trim().toLowerCase();
  return value === "partial" || value.startsWith("partial ") || value.includes("being implemented");
}

function isPositiveValue(v: unknown): boolean {
  const value = String(v ?? "").trim().toLowerCase();
  return value === "yes" || value === "y" || value === "true" || value === "1" || value.startsWith("yes ");
}

function isNegativeValue(v: unknown): boolean {
  const value = String(v ?? "").trim().toLowerCase();
  return value === "no" || value === "n" || value === "false" || value === "0" || value === "none" || value === "n/a" || value.startsWith("no ");
}

function hasConcreteCyberSupplier(v: unknown): boolean {
  const value = String(v ?? "").trim();
  return value !== "" && !isPositiveValue(value) && !isNegativeValue(value) && !isPartialValue(value);
}

function asText(v: unknown): string {
  return String(v ?? "").trim();
}

function asNullableText(v: unknown): string | null {
  const value = asText(v);
  return value ? value : null;
}

function deriveCyberInstalled(input: Record<string, unknown>): boolean | null | undefined {
  const status = normalizeSelectValue(input.status, STATUS_OPTIONS);
  const evidenceFields = [
    input.solutionSupplier,
    input.coverage,
    input.evidenceNotes,
    input.actionsRequired,
  ];

  if (isNegativeValue(input.solutionSupplier) || isNegativeValue(input.coverage)) return false;
  if (evidenceFields.some(isPartialValue) || status === "IN_PROGRESS") return null;
  if (status === "COMPLETE") return true;
  if (hasConcreteCyberSupplier(input.solutionSupplier)) return true;
  if (status === "BLOCKED" || status === "NOT_STARTED") return false;
  if (evidenceFields.some(isPositiveValue)) return true;
  return undefined;
}

function asInteger(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, "").trim());
  return Number.isFinite(n) ? Math.round(n) : null;
}

function findHighLevelSheetName(workbook: XLSX.WorkBook): string | null {
  return workbook.SheetNames.find((name) => /high\s*level/i.test(name)) ?? null;
}

async function importHighLevelInfo(workbook: XLSX.WorkBook, clientId: string, siteId?: string | null) {
  const sheetName = findHighLevelSheetName(workbook);
  if (!sheetName) return;

  const worksheet = workbook.Sheets[sheetName];
  const rows: unknown[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null, raw: true });
  const findValue = (label: string): unknown => {
    const row = rows.find((r) => asText(r[0]).toLowerCase() === label.toLowerCase());
    return row?.[1] ?? null;
  };
  const contactRow = rows.find((r) => asText(r[3]).toLowerCase().includes("headteacher") || asText(r[3]).toLowerCase().includes("principal"));

  const address = [
    asNullableText(findValue("Site Address Line 1")),
    asNullableText(findValue("Site Address Line 2")),
    asNullableText(findValue("Town / City")),
    asNullableText(findValue("County")),
    asNullableText(findValue("Postcode")),
  ].filter(Boolean).join(", ") || null;

  const profile = {
    contact: asNullableText(contactRow?.[4]) ?? asNullableText(findValue("Main Contact")),
    contactEmail: asNullableText(contactRow?.[5]) ?? asNullableText(findValue("Contact Email")),
    contactPhone: asNullableText(contactRow?.[6]) ?? asNullableText(findValue("Contact Phone")),
    address,
    auditDate: parseFlexibleDate(findValue("Audit Date")),
    auditor: asNullableText(findValue("Auditor")),
    staffCount: asInteger(findValue("Number of Staff")),
    studentCount: asInteger(findValue("Number of Students")),
    deviceCount: asInteger(findValue("Number of Devices")),
  };

  if (siteId) {
    await prisma.site.update({
      where: { id: siteId },
      data: {
        ...(profile.contact !== null ? { contact: profile.contact } : {}),
        ...(profile.contactEmail !== null ? { contactEmail: profile.contactEmail } : {}),
        ...(profile.contactPhone !== null ? { contactPhone: profile.contactPhone } : {}),
        ...(profile.address !== null ? { address: profile.address } : {}),
        ...(profile.auditDate !== null ? { auditDate: profile.auditDate } : {}),
        ...(profile.auditor !== null ? { auditor: profile.auditor } : {}),
        ...(profile.staffCount !== null ? { staffCount: profile.staffCount } : {}),
        ...(profile.studentCount !== null ? { studentCount: profile.studentCount } : {}),
        ...(profile.deviceCount !== null ? { deviceCount: profile.deviceCount } : {}),
      },
    });
  } else {
    await prisma.client.update({
      where: { id: clientId },
      data: {
        ...(profile.contact !== null ? { contact: profile.contact } : {}),
        ...(profile.contactEmail !== null ? { contactEmail: profile.contactEmail } : {}),
        ...(profile.contactPhone !== null ? { contactPhone: profile.contactPhone } : {}),
        ...(profile.address !== null ? { address: profile.address } : {}),
        ...(profile.auditDate !== null ? { auditDate: profile.auditDate } : {}),
        ...(profile.auditor !== null ? { auditor: profile.auditor } : {}),
        ...(profile.staffCount !== null ? { staffCount: profile.staffCount } : {}),
        ...(profile.studentCount !== null ? { studentCount: profile.studentCount } : {}),
        ...(profile.deviceCount !== null ? { deviceCount: profile.deviceCount, userCount: profile.deviceCount } : {}),
      },
    });
  }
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

function applyDataInfraSectionHeaderOverrides(headers: string[], headerFieldMap: Record<string, string>, sectionTitle: string | null): void {
  if (!sectionTitle || !/san\s+storage/i.test(sectionTitle)) return;
  const hasWarrantyExpiry = headers.some((header) => normalize(header) === "warranty expiry");
  if (!hasWarrantyExpiry || Object.values(headerFieldMap).includes("warrantyStatus")) return;
  const fallbackWarrantyStatusHeader = headers.find((header) => normalize(header) === "column1");
  if (fallbackWarrantyStatusHeader) {
    headerFieldMap[fallbackWarrantyStatusHeader] = "warrantyStatus";
  }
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
    if (isHeaderSpacer(cell)) {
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

function clientComputeInTableSeparator(
  candidates: AssetCategorySlug[],
  activeSections: Section[],
  rowSegments: HeaderSegment[]
): "managed" | "unmanaged" | null {
  if (!candidates.includes("client-compute") || activeSections.length === 0 || rowSegments.length !== 1) return null;
  const [segment] = rowSegments;
  const label = normalize(segment.headers[0] ?? "");
  if (segment.startCol !== 0 || segment.headers.length !== 1) return null;
  if (/^managed(?: devices)?$/.test(label)) return "managed";
  if (/^unmanaged(?: devices)?$/.test(label)) return "unmanaged";
  return null;
}

function isTemplateOnlyDataInfraRow(input: Record<string, unknown>): boolean {
  const identityFields = [
    input.assetId,
    input.serverName,
    input.physicalVirtual,
    input.manufacturer,
    input.model,
    input.serialNumber,
    input.osHypervisor,
    input.roleWorkload,
    input.capacityTb,
    input.usedTb,
    input.location,
    input.warrantyStatus,
    input.warrantyExpiry,
  ];
  const hasIdentity = identityFields.some((value) => !isBlank(value));
  const hasLifecycleOnly = [input.endOfSupport, input.endOfServiceLife].some((value) => !isBlank(value));
  return !hasIdentity && hasLifecycleOnly;
}

function dateOrNull(value: unknown): Date | null {
  return value instanceof Date ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function booleanOrNull(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function applyAssessmentData(
  category: AssetCategorySlug,
  row: Record<string, unknown>
): Record<string, unknown> {
  const assessment =
    category === "data-infra"
      ? assessDataInfraAsset({
          serverName: String(row.serverName ?? ""),
          physicalVirtual: row.physicalVirtual === "VIRTUAL" ? "VIRTUAL" : "PHYSICAL",
          manufacturer: stringOrNull(row.manufacturer),
          model: stringOrNull(row.model),
          roleWorkload: stringOrNull(row.roleWorkload),
          sourceSection: stringOrNull(row.sourceSection),
          warrantyStatus: row.warrantyStatus === "EXPIRED" || row.warrantyStatus === "VENDOR_SUPPORT" || row.warrantyStatus === "END_OF_SUPPORT" || row.warrantyStatus === "END_OF_SERVICE_LIFE" || row.warrantyStatus === "IN_WARRANTY" ? row.warrantyStatus : "UNKNOWN",
          warrantyExpiry: dateOrNull(row.warrantyExpiry),
          endOfSupport: dateOrNull(row.endOfSupport),
          endOfServiceLife: dateOrNull(row.endOfServiceLife),
          osHypervisor: stringOrNull(row.osHypervisor),
        })
      : category === "network"
        ? assessNetworkAsset({
            name: String(row.name ?? ""),
            manufacturer: stringOrNull(row.manufacturer),
            model: stringOrNull(row.model),
            warrantyStatus: row.warrantyStatus === "EXPIRED" || row.warrantyStatus === "VENDOR_SUPPORT" || row.warrantyStatus === "END_OF_SUPPORT" || row.warrantyStatus === "END_OF_SERVICE_LIFE" || row.warrantyStatus === "IN_WARRANTY" ? row.warrantyStatus : "UNKNOWN",
            warrantyExpiry: dateOrNull(row.warrantyExpiry),
            endOfSupport: dateOrNull(row.endOfSupport),
            endOfServiceLife: dateOrNull(row.endOfServiceLife),
            assetType: row.assetType === "CORE_SWITCH" || row.assetType === "EDGE_SWITCH" || row.assetType === "FIREWALL" || row.assetType === "WIFI_AP" ? row.assetType : "EDGE_SWITCH",
            wifiStandard: stringOrNull(row.wifiStandard),
          })
        : category === "client-compute"
          ? assessClientComputeAsset({
              operatingSystem: stringOrNull(row.operatingSystem),
            })
          : category === "software"
            ? assessSoftwareAsset()
            : category === "cyber"
              ? assessCyberControl({
                  installed: booleanOrNull(row.installed),
                  status: row.status === "COMPLETE" || row.status === "IN_PROGRESS" || row.status === "NOT_STARTED" || row.status === "BLOCKED" || row.status === "NA"
                    ? row.status
                    : "NA",
                })
              : assessMigrationItem({
                  status: row.status === "READY" || row.status === "ISSUE_FOUND" || row.status === "IN_PROGRESS" || row.status === "REMEDIATION_REQUIRED" || row.status === "NA"
                    ? row.status
                    : "NOT_CHECKED",
                  riskRating: row.riskRating === "LOW" || row.riskRating === "MEDIUM" || row.riskRating === "HIGH" || row.riskRating === "CRITICAL" ? row.riskRating : "NA",
                  targetDate: dateOrNull(row.targetDate),
                  completedDate: dateOrNull(row.completedDate),
                });

  return {
    ...row,
    flagged: assessment.flagged,
    flagReasons: assessment.reasons.join("; ") || null,
    warnReasons: assessment.warnings.join("; ") || null,
  };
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
    if (category === "data-infra") {
      applyDataInfraSectionHeaderOverrides(segment.headers, headerFieldMap, sectionTitle);
    }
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
    const clientComputeSeparator = clientComputeInTableSeparator(candidates, activeSections, rowSegments);
    if (clientComputeSeparator === "managed") {
      continue;
    }
    if (clientComputeSeparator === "unmanaged") {
      activeSections = [];
      continue;
    }
    if (candidates.includes("client-compute") && activeSections.length > 0) {
      for (const section of activeSections) {
        const slice = row.slice(section.startCol, section.startCol + section.headers.length);
        if (!rowIsBlank(slice)) section.rows.push(slice);
      }
      continue;
    }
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

async function importSection(section: Section, clientId: string, siteId?: string | null): Promise<SheetImportSummary> {
  const config = ASSET_CATEGORIES[section.category];
  let rowsSkipped = 0;
  const errors: string[] = [];
  const preparedRows: Record<string, unknown>[] = [];

  for (const rowSlice of section.rows) {
    const input: Record<string, unknown> = {};
    section.headers.forEach((header, i) => {
      const fieldKey = section.headerFieldMap[header];
      if (fieldKey) input[fieldKey] = rowSlice[i];
    });

    if (Object.values(input).every(isBlank)) {
      rowsSkipped += 1;
      continue;
    }

    if (section.category === "data-infra" && isTemplateOnlyDataInfraRow(input)) {
      rowsSkipped += 1;
      continue;
    }

    if (section.category === "cyber") {
      const implementedHeader = Object.entries(section.headerFieldMap).find(([, field]) => field === "installed")?.[0];
      const rawImplemented =
        implementedHeader !== undefined ? rowSlice[section.headers.indexOf(implementedHeader)] : input.installed;
      if (isPartialValue(rawImplemented) && isBlank(input.status)) {
        input.status = "IN_PROGRESS";
      }
      if ((implementedHeader === undefined || isBlank(input.installed)) && isBlank(input.status)) {
        const partialEvidence = [
          input.solutionSupplier,
          input.coverage,
          input.mfaEnabled,
          input.adminOwner,
          input.evidenceNotes,
          input.actionsRequired,
        ].some(isPartialValue);
        if (partialEvidence) input.status = "IN_PROGRESS";
      }
      if (implementedHeader === undefined || isBlank(input.installed)) {
        const derivedInstalled = deriveCyberInstalled(input);
        if (derivedInstalled !== undefined) input.installed = derivedInstalled;
      }
    }

    if (isBlank(input[config.titleField])) {
      if (section.category === "client-compute") {
        rowsSkipped += 1;
        continue;
      } else if (section.category === "data-infra") {
        input.serverName =
          asNullableText(input.roleWorkload) ??
          asNullableText(input.model) ??
          asNullableText(input.serialNumber) ??
          section.sectionTitle ??
          `Imported item ${preparedRows.length + rowsSkipped + 1}`;
      } else if (section.category === "network") {
        input.name =
          asNullableText(input.model) ??
          asNullableText(input.serialNumber) ??
          section.sectionTitle ??
          `Imported item ${preparedRows.length + rowsSkipped + 1}`;
      } else {
        input[config.titleField] = `Imported item ${preparedRows.length + rowsSkipped + 1}`;
      }
    }

    if (section.category === "data-infra" && section.sectionTitle && isBlank(input.roleWorkload)) {
      input.roleWorkload = section.sectionTitle;
    }
    if (section.category === "data-infra" && section.sectionTitle) {
      input.sourceSection = section.sectionTitle;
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

    preparedRows.push({ ...buildDataForCategory(section.category, input), clientId, ...(siteId ? { siteId } : {}) });
  }

  let rowsImported = 0;
  const delegate = getDelegate(section.category);
  const rowsWithAssessments = preparedRows.map((row) => applyAssessmentData(section.category, row));
  if (preparedRows.length > 0) {
    try {
      const result = await delegate.createMany({ data: rowsWithAssessments });
      rowsImported = result.count;
    } catch (err) {
      for (const row of rowsWithAssessments) {
        try {
          await delegate.create({ data: row });
          rowsImported += 1;
        } catch (rowErr) {
          rowsSkipped += 1;
          errors.push(rowErr instanceof Error ? rowErr.message : err instanceof Error ? err.message : "Unknown error importing row");
        }
      }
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

export async function countAuditRowsForScope(clientId: string, siteId?: string | null): Promise<number> {
  const where = siteId ? { clientId, siteId } : { clientId, siteId: null };
  const counts = await Promise.all([
    prisma.dataInfraAsset.count({ where }),
    prisma.networkAsset.count({ where }),
    prisma.clientComputeAsset.count({ where }),
    prisma.softwareAsset.count({ where }),
    prisma.cyberControl.count({ where }),
    prisma.migrationReadinessItem.count({ where }),
  ]);
  return counts.reduce((sum, count) => sum + count, 0);
}

export async function importWorkbook(
  buffer: ArrayBuffer,
  clientId: string,
  siteId?: string | null,
  options: { replaceAllCategories?: boolean; categories?: AssetCategorySlug[] } = {}
): Promise<ImportSummary> {
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  await importHighLevelInfo(workbook, clientId, siteId);
  const summaries: SheetImportSummary[] = [];
  let totalImported = 0;
  let totalReplaced = 0;
  const parsedSections: Section[] = [];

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

    parsedSections.push(...sections);
  }

  const allowedCategories = options.categories ? new Set(options.categories) : null;
  const importableSections = allowedCategories
    ? parsedSections.filter((section) => allowedCategories.has(section.category))
    : parsedSections;

  const replacedCategories = options.replaceAllCategories
    ? options.categories ?? [...ASSET_CATEGORY_SLUGS]
    : Array.from(new Set(importableSections.map((section) => section.category)));
  for (const category of replacedCategories) {
    const result = await deleteAssetsForScope(category, clientId, siteId);
    totalReplaced += result.count;
  }

  for (const section of importableSections) {
    const summary = await importSection(section, clientId, siteId);
    totalImported += summary.rowsImported;
    summaries.push(summary);
  }

  if (importableSections.some((section) => section.category === "network")) {
    await recomputeAllAssessments(clientId, siteId);
  }

  return { sheets: summaries, totalImported, totalReplaced, replacedCategories };
}
