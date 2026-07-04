import { prisma } from "@/lib/prisma";
import { recomputeAssessment } from "@/lib/assessment";
import { ASSET_CATEGORIES, type AssetCategorySlug, type AssetFieldConfig } from "@/lib/asset-config";
import { parseFlexibleDate } from "@/lib/parse-date";
import { normalizeSelectValue } from "@/lib/enum-normalize";

/**
 * Thin generic data-access layer over the six Prisma asset models so that
 * API routes and UI can operate on "category slug + id" without a giant
 * switch statement at every call site.
 */

type Delegate = {
  findMany: (args: Record<string, unknown>) => Promise<Record<string, unknown>[]>;
  findUnique: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  delete: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

const DELEGATE_MAP: Record<AssetCategorySlug, Delegate> = {
  "data-infra": prisma.dataInfraAsset as unknown as Delegate,
  network: prisma.networkAsset as unknown as Delegate,
  "client-compute": prisma.clientComputeAsset as unknown as Delegate,
  software: prisma.softwareAsset as unknown as Delegate,
  cyber: prisma.cyberControl as unknown as Delegate,
  migration: prisma.migrationReadinessItem as unknown as Delegate,
};

export function getDelegate(slug: AssetCategorySlug): Delegate {
  return DELEGATE_MAP[slug];
}

/** Coerce raw form/import values into the correct JS types for a given field config. */
export function coerceFieldValue(
  type: string,
  rawValue: unknown,
  options?: readonly { value: string; label: string }[]
): unknown {
  if (rawValue === undefined) return undefined;
  if (rawValue === null || rawValue === "") {
    if (type === "boolean") return false;
    // Select fields map to non-nullable Prisma enums with a schema default
    // (e.g. Status @default(NOT_STARTED)); omit the key entirely on blank
    // input so Prisma applies that default instead of writing an explicit
    // null, which Prisma rejects for non-optional columns.
    if (type === "select") return undefined;
    return null;
  }
  switch (type) {
    case "number": {
      const n = typeof rawValue === "number" ? rawValue : parseFloat(String(rawValue));
      return Number.isNaN(n) ? null : n;
    }
    case "boolean": {
      if (typeof rawValue === "boolean") return rawValue;
      const s = String(rawValue).trim().toLowerCase();
      if (["yes", "y", "true", "1"].includes(s)) return true;
      if (s.startsWith("yes") || s.startsWith("partial")) return true;
      return false;
    }
    case "date": {
      return parseFlexibleDate(rawValue);
    }
    case "select": {
      if (options) {
        // Fall back to null (not the raw string) when the free-text value
        // doesn't map to a known option - an arbitrary string is not a
        // valid Prisma enum member and would fail the write.
        return normalizeSelectValue(rawValue, options) ?? null;
      }
      return String(rawValue);
    }
    default:
      return String(rawValue);
  }
}

export function buildDataForCategory(
  slug: AssetCategorySlug,
  input: Record<string, unknown>
): Record<string, unknown> {
  const config = ASSET_CATEGORIES[slug];
  const data: Record<string, unknown> = {};
  for (const field of config.fields) {
    if (!(field.key in input)) continue;
    data[field.key] = coerceFieldValue(field.type, input[field.key], field.options);
  }
  return data;
}

export type { AssetFieldConfig };

export async function listAssets(slug: AssetCategorySlug, clientId: string) {
  const delegate = getDelegate(slug);
  return delegate.findMany({ where: { clientId }, orderBy: { createdAt: "asc" } });
}

export async function createAsset(
  slug: AssetCategorySlug,
  clientId: string,
  input: Record<string, unknown>
) {
  const delegate = getDelegate(slug);
  const data = buildDataForCategory(slug, input);
  const created = await delegate.create({ data: { ...data, clientId } });
  await recomputeAssessment(ASSET_CATEGORIES[slug].assessCategory, created.id as string);
  return delegate.findUnique({ where: { id: created.id } });
}

export async function updateAsset(
  slug: AssetCategorySlug,
  id: string,
  input: Record<string, unknown>
) {
  const delegate = getDelegate(slug);
  const data = buildDataForCategory(slug, input);
  await delegate.update({ where: { id }, data });
  await recomputeAssessment(ASSET_CATEGORIES[slug].assessCategory, id);
  return delegate.findUnique({ where: { id } });
}

export async function deleteAsset(slug: AssetCategorySlug, id: string) {
  const delegate = getDelegate(slug);
  return delegate.delete({ where: { id } });
}

/** Reverse of AssetCategoryConfig.assessCategory -> slug, for looking up a source asset from a ProjectTask. */
const ASSESS_CATEGORY_TO_SLUG: Record<string, AssetCategorySlug> = Object.fromEntries(
  Object.values(ASSET_CATEGORIES).map((c) => [c.assessCategory, c.slug])
) as Record<string, AssetCategorySlug>;

export interface SourceAssetSnapshot {
  /** Best-guess "replace/renew by" date sourced from the asset's warranty/support/contract fields. */
  expiryDate: Date | null;
  hardwareCost: number | null;
  softwareCost: number | null;
  monthlyCost: number | null;
}

function earliest(...dates: (Date | null | undefined)[]): Date | null {
  const valid = dates.filter((d): d is Date => !!d);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => (a < b ? a : b));
}

/**
 * Looks up a flagged asset by its assessment category + id and returns a
 * normalized snapshot of its current cost and most relevant expiry/renewal
 * date, so a new ProjectTask created from it can be pre-populated (while
 * remaining editable afterwards).
 */
export async function getSourceAssetSnapshot(
  assessCategory: string | null | undefined,
  itemId: string | null | undefined
): Promise<SourceAssetSnapshot | null> {
  if (!assessCategory || !itemId) return null;
  const slug = ASSESS_CATEGORY_TO_SLUG[assessCategory];
  if (!slug) return null;
  const delegate = getDelegate(slug);
  const asset = await delegate.findUnique({ where: { id: itemId } });
  if (!asset) return null;

  const hardwareCost = (asset.currentHardwareCost as number | null) ?? null;
  const softwareCost = (asset.currentSoftwareCost as number | null) ?? null;
  const monthlyCost = (asset.currentMonthlyCost as number | null) ?? null;

  let expiryDate: Date | null = null;
  switch (slug) {
    case "data-infra":
    case "network":
      expiryDate = earliest(
        asset.endOfServiceLife as Date | null,
        asset.endOfSupport as Date | null,
        asset.warrantyExpiry as Date | null
      );
      break;
    case "client-compute":
      expiryDate = (asset.warrantyExpiry as Date | null) ?? null;
      break;
    case "software":
      expiryDate = (asset.contractRenewalDate as Date | null) ?? null;
      break;
    case "cyber":
      expiryDate = (asset.renewalExpiryDate as Date | null) ?? null;
      break;
    case "migration":
      expiryDate = (asset.targetDate as Date | null) ?? null;
      break;
  }

  return { expiryDate, hardwareCost, softwareCost, monthlyCost };
}
