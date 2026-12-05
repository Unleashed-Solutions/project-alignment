import { AssetCategoryPage } from "@/components/assets/asset-category-page";

function validView(value: string | undefined): "all" | "unmanaged" {
  return value === "unmanaged" ? "unmanaged" : "all";
}

export default async function Page({
  searchParams,
}: {
  searchParams?: Promise<{ view?: string }>;
}) {
  const params = (await searchParams) ?? {};
  return <AssetCategoryPage slug="client-compute" initialClientComputeView={validView(params.view)} />;
}
