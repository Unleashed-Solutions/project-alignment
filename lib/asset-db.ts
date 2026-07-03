import { prisma } from "@/lib/prisma";
import { recomputeAssessment } from "@/lib/assessment";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";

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
  rawValue: unknown
): unknown {
  if (rawValue === undefined) return undefined;
  if (rawValue === null || rawValue === "") {
    return type === "boolean" ? false : null;
  }
  switch (type) {
    case "number": {
      const n = typeof rawValue === "number" ? rawValue : parseFloat(String(rawValue));
      return Number.isNaN(n) ? null : n;
    }
    case "boolean": {
      if (typeof rawValue === "boolean") return rawValue;
      const s = String(rawValue).trim().toLowerCase();
      return ["yes", "y", "true", "1"].includes(s);
    }
    case "date": {
      if (rawValue instanceof Date) return rawValue;
      const d = new Date(String(rawValue));
      return Number.isNaN(d.getTime()) ? null : d;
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
    data[field.key] = coerceFieldValue(field.type, input[field.key]);
  }
  return data;
}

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
