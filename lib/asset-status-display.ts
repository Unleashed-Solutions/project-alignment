import type { AssetCategorySlug } from "@/lib/asset-config";
import {
  STATUS_LABELS,
  SUPPORT_STATUS_LABELS,
  WARRANTY_STATUS_LABELS,
} from "@/lib/enums";
import {
  getMigrationStatusLabel,
  isAnalysisRemediationStatus,
} from "@/lib/migration-status";

const STATUS_LABEL_MAP: Record<AssetCategorySlug, Record<string, string>> = {
  "data-infra": WARRANTY_STATUS_LABELS,
  network: WARRANTY_STATUS_LABELS,
  "client-compute": WARRANTY_STATUS_LABELS,
  software: SUPPORT_STATUS_LABELS,
  cyber: STATUS_LABELS,
  migration: {},
};

export function getAssetStatusLabel(
  category: AssetCategorySlug,
  status: string | null | undefined,
): string {
  if (!status) return "—";
  if (category === "migration") return getMigrationStatusLabel(status);
  return STATUS_LABEL_MAP[category][status] ?? status.replace(/_/g, " ");
}

export { isAnalysisRemediationStatus };
