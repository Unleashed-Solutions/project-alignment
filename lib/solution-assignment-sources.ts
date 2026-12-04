import { CYBER_QUESTIONNAIRE } from "@/lib/cyber-questionnaire";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { getDelegate } from "@/lib/asset-db";

export type SolutionAssignmentSource =
  | "CYBER_CONTROL"
  | "VCTO_QUESTIONNAIRE"
  | "DATA_INFRA"
  | "NETWORK"
  | "CLIENT_COMPUTE"
  | "SOFTWARE"
  | "MIGRATION";

export const SOLUTION_ASSIGNMENT_SOURCES = new Set<SolutionAssignmentSource>([
  "CYBER_CONTROL",
  "VCTO_QUESTIONNAIRE",
  "DATA_INFRA",
  "NETWORK",
  "CLIENT_COMPUTE",
  "SOFTWARE",
  "MIGRATION",
]);

export const ASSESS_CATEGORY_TO_ASSIGNMENT_SOURCE: Record<string, SolutionAssignmentSource> = {
  DATA_INFRA: "DATA_INFRA",
  NETWORK: "NETWORK",
  CLIENT_COMPUTE: "CLIENT_COMPUTE",
  SOFTWARE: "SOFTWARE",
  CYBER: "CYBER_CONTROL",
  MIGRATION: "MIGRATION",
};

export const ASSIGNMENT_SOURCE_TO_SLUG: Partial<Record<SolutionAssignmentSource, AssetCategorySlug>> = {
  DATA_INFRA: "data-infra",
  NETWORK: "network",
  CLIENT_COMPUTE: "client-compute",
  SOFTWARE: "software",
  CYBER_CONTROL: "cyber",
  MIGRATION: "migration",
};

export function sourceLabel(sourceType: SolutionAssignmentSource) {
  if (sourceType === "VCTO_QUESTIONNAIRE") return "vCTO Questionnaire";
  const slug = ASSIGNMENT_SOURCE_TO_SLUG[sourceType];
  return slug ? ASSET_CATEGORIES[slug].label : sourceType;
}

export function titleForAsset(slug: AssetCategorySlug, asset: Record<string, unknown>) {
  const field = ASSET_CATEGORIES[slug].titleField;
  return String(asset[field] ?? asset.name ?? asset.assetId ?? "Untitled item");
}

export function detailForAsset(slug: AssetCategorySlug, asset: Record<string, unknown>) {
  const fields = ASSET_CATEGORIES[slug].fields
    .filter((field) => field.key !== ASSET_CATEGORIES[slug].titleField)
    .map((field) => {
      const value = asset[field.key];
      if (value === null || value === undefined || value === "") return null;
      const rendered = value instanceof Date ? value.toLocaleDateString("en-GB") : String(value);
      return `${field.label}: ${rendered}`;
    })
    .filter(Boolean);
  return fields.slice(0, 4).join(" | ") || "No supporting detail recorded.";
}

export function statusForAsset(slug: AssetCategorySlug, asset: Record<string, unknown>) {
  if (slug === "cyber") {
    const installed = asset.installed === true ? "Implemented" : asset.installed === false ? "Not implemented" : "Partial / unknown";
    return [installed, asset.status, asset.riskRating].filter(Boolean).join(" · ");
  }
  return [asset.status, asset.riskRating, asset.warrantyStatus, asset.supportStatus, asset.replacementPriority]
    .filter((value) => value !== null && value !== undefined && value !== "")
    .map(String)
    .join(" · ") || "Review";
}

export async function findAssignmentSourceItem({
  clientId,
  scopeId,
  sourceType,
  sourceId,
}: {
  clientId: string;
  scopeId: string;
  sourceType: SolutionAssignmentSource;
  sourceId: string;
}) {
  if (sourceType === "VCTO_QUESTIONNAIRE") {
    const question = CYBER_QUESTIONNAIRE.find((item) => item.key === sourceId);
    if (!question) return null;
    return {
      scopeId,
      siteId: scopeId === clientId ? null : scopeId,
      sourceType,
      sourceId,
      source: sourceLabel(sourceType),
      label: question.question,
      detail: question.description,
      status: "Questionnaire item",
      raw: question,
    };
  }

  const slug = ASSIGNMENT_SOURCE_TO_SLUG[sourceType];
  if (!slug) return null;
  const asset = await getDelegate(slug).findUnique({ where: { id: sourceId } });
  if (!asset || asset.clientId !== clientId || (asset.siteId ?? clientId) !== scopeId) return null;

  return {
    scopeId,
    siteId: (asset.siteId as string | null | undefined) ?? null,
    sourceType,
    sourceId,
    source: sourceLabel(sourceType),
    label: titleForAsset(slug, asset),
    detail: detailForAsset(slug, asset),
    status: statusForAsset(slug, asset),
    raw: asset,
  };
}
