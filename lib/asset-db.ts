import { prisma } from "@/lib/prisma";
import { recomputeAllAssessments, recomputeAssessment } from "@/lib/assessment";
import { ASSET_CATEGORIES, type AssetCategorySlug, type AssetFieldConfig } from "@/lib/asset-config";
import { LIFECYCLE_NOT_ANNOUNCED_DATE, parseFlexibleDate } from "@/lib/parse-date";
import { normalizeSelectValue } from "@/lib/enum-normalize";
import { dataInfraReplacementRecommendation, networkReplacementRecommendation } from "@/lib/replacement-recommendations";

/**
 * Thin generic data-access layer over the six Prisma asset models so that
 * API routes and UI can operate on "category slug + id" without a giant
 * switch statement at every call site.
 */

type Delegate = {
  findMany: (args: Record<string, unknown>) => Promise<Record<string, unknown>[]>;
  findUnique: (args: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
  create: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  createMany: (args: Record<string, unknown>) => Promise<{ count: number }>;
  update: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  delete: (args: Record<string, unknown>) => Promise<Record<string, unknown>>;
  deleteMany: (args: Record<string, unknown>) => Promise<{ count: number }>;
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
    if (type === "boolean") return null;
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
      if (["yes", "y", "true", "1"].includes(s) || s.startsWith("yes")) return true;
      if (["no", "n", "false", "0"].includes(s) || s.startsWith("no")) return false;
      // Anything else (partial, multiple, being implemented, custom text) → null = amber
      return null;
    }
    case "date": {
      return parseFlexibleDate(rawValue);
    }
    case "select": {
      if (options) {
        // Omit unknown free-text values so non-nullable Prisma enums use their
        // schema defaults instead of receiving an invalid value.
        return normalizeSelectValue(rawValue, options) ?? undefined;
      }
      return String(rawValue);
    }
    default:
      return String(rawValue);
  }
}

function coerceLifecycleFieldValue(fieldKey: string, rawValue: unknown): Date | null {
  const normalized = String(rawValue ?? "").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();
  if ((fieldKey === "endOfSupport" || fieldKey === "endOfServiceLife") && (normalized === "n a" || normalized === "na")) {
    return LIFECYCLE_NOT_ANNOUNCED_DATE;
  }
  return parseFlexibleDate(rawValue);
}

export function buildDataForCategory(
  slug: AssetCategorySlug,
  input: Record<string, unknown>
): Record<string, unknown> {
  const config = ASSET_CATEGORIES[slug];
  const data: Record<string, unknown> = {};
  for (const field of config.fields) {
    if (!(field.key in input)) continue;
    if (slug === "client-compute" && field.key === "quantity") {
      const quantity = coerceFieldValue(field.type, input[field.key], field.options);
      data[field.key] =
        typeof quantity === "number" && Number.isFinite(quantity) && quantity > 0
          ? Math.round(quantity)
          : 1;
      continue;
    }
    data[field.key] =
      field.type === "date"
        ? coerceLifecycleFieldValue(field.key, input[field.key])
        : coerceFieldValue(field.type, input[field.key], field.options);
  }
  if (slug === "data-infra" && "sourceSection" in input) {
    data.sourceSection =
      input.sourceSection === undefined || input.sourceSection === null || input.sourceSection === ""
        ? null
        : String(input.sourceSection);
  }
  return data;
}

export type { AssetFieldConfig };

export async function listAssets(slug: AssetCategorySlug, clientId: string, siteId?: string | null) {
  const delegate = getDelegate(slug);
  return delegate.findMany({ where: siteId ? { clientId, siteId } : { clientId }, orderBy: { createdAt: "asc" } });
}

export async function createAsset(
  slug: AssetCategorySlug,
  clientId: string,
  input: Record<string, unknown>,
  siteId?: string | null
) {
  const delegate = getDelegate(slug);
  const data = buildDataForCategory(slug, input);
  const created = await delegate.create({ data: { ...data, clientId, ...(siteId ? { siteId } : {}) } });
  if (slug === "network") {
    await recomputeAllAssessments(clientId);
  } else {
    await recomputeAssessment(ASSET_CATEGORIES[slug].assessCategory, created.id as string);
  }
  return delegate.findUnique({ where: { id: created.id } });
}

export async function updateAsset(
  slug: AssetCategorySlug,
  id: string,
  input: Record<string, unknown>
) {
  const delegate = getDelegate(slug);
  const data = buildDataForCategory(slug, input);
  const updated = await delegate.update({ where: { id }, data });
  if (slug === "network") {
    await recomputeAllAssessments(updated.clientId as string);
  } else {
    await recomputeAssessment(ASSET_CATEGORIES[slug].assessCategory, id);
  }
  return delegate.findUnique({ where: { id } });
}

export async function deleteAsset(slug: AssetCategorySlug, id: string) {
  const delegate = getDelegate(slug);
  const deleted = await delegate.delete({ where: { id } });
  if (slug === "network") {
    await recomputeAllAssessments(deleted.clientId as string);
  }
  return deleted;
}

export async function deleteAssetsForScope(slug: AssetCategorySlug, clientId: string, siteId?: string | null) {
  const delegate = getDelegate(slug);
  return delegate.deleteMany({ where: siteId ? { clientId, siteId } : { clientId, siteId: null } });
}

/** Reverse of AssetCategoryConfig.assessCategory -> slug, for looking up a source asset from a ProjectTask. */
const ASSESS_CATEGORY_TO_SLUG: Record<string, AssetCategorySlug> = Object.fromEntries(
  Object.values(ASSET_CATEGORIES).map((c) => [c.assessCategory, c.slug])
) as Record<string, AssetCategorySlug>;

export interface SourceAssetSnapshot {
  title: string;
  manufacturer: string | null;
  model: string | null;
  identityLabel: string | null;
  /** Best-guess "replace/renew by" date sourced from the asset's warranty/support/contract fields. */
  expiryDate: Date | null;
  hardwareCost: number | null;
  softwareCost: number | null;
  supportCost: number | null;
  monthlyCost: number | null;
  quantity: number | null;
  newHardwareCost: number | null;
  newSoftwareCost: number | null;
  newSupportCost: number | null;
  newMonthlyCost: number | null;
  newQuantity: number | null;
  replacementDescription: string | null;
  replacementHardwareCost: number | null;
  replacementQuantity: number | null;
}

function earliest(...dates: (Date | null | undefined)[]): Date | null {
  const valid = dates.filter((d): d is Date => !!d);
  if (valid.length === 0) return null;
  return valid.reduce((a, b) => (a < b ? a : b));
}

function text(value: unknown): string | null {
  const clean = String(value ?? "").replace(/\s+/g, " ").trim();
  return clean || null;
}

function titleForSourceAsset(slug: AssetCategorySlug, asset: Record<string, unknown>): string {
  return (
    text(slug === "data-infra" ? asset.serverName : slug === "network" ? asset.name : slug === "client-compute" ? asset.deviceCategory : slug === "software" ? asset.softwareSystem : slug === "cyber" ? asset.controlArea : slug === "migration" ? asset.area : null) ??
    "Imported item"
  );
}

function assetIdentityLabel(manufacturer: string | null, model: string | null): string | null {
  const identity = [manufacturer, model].filter(Boolean).join(" ");
  return identity || null;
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

  const manufacturer = text((asset as Record<string, unknown>).manufacturer);
  const model = text((asset as Record<string, unknown>).model);
  const title = titleForSourceAsset(slug, asset as Record<string, unknown>);
  const identityLabel = assetIdentityLabel(manufacturer, model);
  const hardwareCost = (asset.currentHardwareCost as number | null) ?? null;
  const softwareCost = (asset.currentSoftwareCost as number | null) ?? null;
  const supportCost = (asset.currentSupportCost as number | null) ?? null;
  const monthlyCost = (asset.currentMonthlyCost as number | null) ?? null;
  const quantity =
    slug === "client-compute"
      ? ((asset.quantity as number | null) ?? null)
      : ((asset.currentQuantity as number | null) ?? null);
  const newHardwareCost = (asset.newHardwareCost as number | null) ?? null;
  const newSoftwareCost = (asset.newSoftwareCost as number | null) ?? null;
  const newSupportCost = (asset.newSupportCost as number | null) ?? null;
  const newMonthlyCost = (asset.newMonthlyCost as number | null) ?? null;
  const newQuantity = (asset.newQuantity as number | null) ?? null;
  let replacement: ReturnType<typeof dataInfraReplacementRecommendation> | ReturnType<typeof networkReplacementRecommendation> = null;

  if (slug === "data-infra") {
    replacement = dataInfraReplacementRecommendation({
      serverName: asset.serverName as string,
      physicalVirtual: (asset.physicalVirtual as string | null) ?? null,
      manufacturer: (asset.manufacturer as string | null) ?? null,
      model: (asset.model as string | null) ?? null,
      roleWorkload: (asset.roleWorkload as string | null) ?? null,
      sourceSection: (asset.sourceSection as string | null) ?? null,
    });
  } else if (slug === "network") {
    const firewallCount =
      asset.assetType === "FIREWALL"
        ? await prisma.networkAsset.count({
            where: {
              clientId: asset.clientId as string,
              siteId: (asset.siteId as string | null) ?? null,
              assetType: "FIREWALL",
            },
          })
        : undefined;
    replacement = networkReplacementRecommendation(
      {
        assetType: asset.assetType as string,
        name: asset.name as string,
        manufacturer: (asset.manufacturer as string | null) ?? null,
        model: (asset.model as string | null) ?? null,
        portCount: (asset.portCount as number | null) ?? null,
      },
      { firewallCount }
    );
  }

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
      expiryDate = earliest(
        asset.endOfServiceLife as Date | null,
        asset.endOfSupport as Date | null,
        asset.warrantyExpiry as Date | null
      );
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

  return {
    title,
    manufacturer,
    model,
    identityLabel,
    expiryDate,
    hardwareCost,
    softwareCost,
    supportCost,
    monthlyCost,
    quantity,
    newHardwareCost,
    newSoftwareCost,
    newSupportCost,
    newMonthlyCost,
    newQuantity,
    replacementDescription: replacement?.description ?? null,
    replacementHardwareCost: replacement?.unitPrice ?? null,
    replacementQuantity: replacement && quantity ? quantity * replacement.quantityMultiplier : null,
  };
}

/**
 * When a project is marked Complete, the "new" (proposed/replacement) cost
 * figures on each of its source line items become the new "current" reality
 * - the estate has been upgraded, so those figures should now be the baseline
 * for costing, and the "new" fields are cleared ready for the next refresh
 * cycle. Safe to call multiple times: once promoted, the new fields are null
 * so a repeat call is a no-op for that item.
 */
export async function promoteProjectCostsToActuals(projectId: string) {
  const tasks = await prisma.projectTask.findMany({
    where: { projectId },
    select: { sourceCategory: true, sourceItemId: true },
  });

  const promoted: { slug: AssetCategorySlug; id: string }[] = [];

  for (const task of tasks) {
    if (!task.sourceCategory || !task.sourceItemId) continue;
    const slug = ASSESS_CATEGORY_TO_SLUG[task.sourceCategory];
    if (!slug) continue;

    const delegate = getDelegate(slug);
    const asset = await delegate.findUnique({ where: { id: task.sourceItemId } });
    if (!asset) continue;

    const hasNewFigures =
      asset.newHardwareCost != null ||
      asset.newSoftwareCost != null ||
      asset.newSupportCost != null ||
      asset.newMonthlyCost != null ||
      asset.newQuantity != null;
    if (!hasNewFigures) continue;

    const data: Record<string, unknown> = {
      currentHardwareCost: asset.newHardwareCost ?? asset.currentHardwareCost ?? null,
      currentSoftwareCost: asset.newSoftwareCost ?? asset.currentSoftwareCost ?? null,
      currentSupportCost: asset.newSupportCost ?? asset.currentSupportCost ?? null,
      currentMonthlyCost: asset.newMonthlyCost ?? asset.currentMonthlyCost ?? null,
      newHardwareCost: null,
      newSoftwareCost: null,
      newSupportCost: null,
      newMonthlyCost: null,
      newQuantity: null,
    };

    // client-compute tracks its "current" quantity in a plain required
    // `quantity` field rather than `currentQuantity`.
    if (slug === "client-compute") {
      if (asset.newQuantity != null) data.quantity = asset.newQuantity;
    } else {
      data.currentQuantity = asset.newQuantity ?? asset.currentQuantity ?? null;
    }

    await delegate.update({ where: { id: task.sourceItemId }, data });
    promoted.push({ slug, id: task.sourceItemId });
  }

  for (const { slug, id } of promoted) {
    await recomputeAssessment(ASSET_CATEGORIES[slug].assessCategory, id);
  }

  return promoted.length;
}
