import { NextResponse } from "next/server";
import { isAssetCategorySlug } from "@/lib/asset-config";
import { listAssets, createAsset } from "@/lib/asset-db";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ category: string }> }
) {
  const { category } = await params;
  if (!isAssetCategorySlug(category)) {
    return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  }
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }
  const rows = await listAssets(category, clientId);
  return NextResponse.json(rows);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ category: string }> }
) {
  const { category } = await params;
  if (!isAssetCategorySlug(category)) {
    return NextResponse.json({ error: "Unknown category" }, { status: 400 });
  }
  const body = await request.json();
  const { clientId, siteId, ...input } = body;
  if (!clientId) {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }
  const row = await createAsset(category, clientId, input, siteId ?? null);
  return NextResponse.json(row, { status: 201 });
}
