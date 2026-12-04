import { AssetCategoryPage } from "@/components/assets/asset-category-page";
import type { MigrationPlatformFilter } from "@/lib/migration-readiness";

function validPlatform(value: string | undefined): "all" | MigrationPlatformFilter {
  if (value === "microsoft" || value === "google" || value === "other") return value;
  return "all";
}

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ platform?: string }>;
}) {
  const params = (await searchParams) ?? {};
  return <AssetCategoryPage slug="migration" initialMigrationView={validPlatform(params.platform)} />;
}
