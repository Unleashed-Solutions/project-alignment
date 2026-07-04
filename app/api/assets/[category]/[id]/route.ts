import { NextResponse } from "next/server";
import { isAssetCategorySlug } from "@/lib/asset-config";
import { updateAsset, deleteAsset } from "@/lib/asset-db";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ category: string; id: string }> }
) {
  const { category, id } = await params;
  if (!isAssetCategorySlug(category)) {
    return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  }
  const input = await request.json();
  const row = await updateAsset(category, id, input);
  return NextResponse.json(row);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ category: string; id: string }> }
) {
  const { category, id } = await params;
  if (!isAssetCategorySlug(category)) {
    return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  }
  await deleteAsset(category, id);
  return NextResponse.json({ ok: true });
}
