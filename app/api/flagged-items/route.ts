import { NextResponse } from "next/server";
import { getFlaggedItems } from "@/lib/flagged-items";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId") || undefined;
  const items = await getFlaggedItems(clientId);
  return NextResponse.json(items);
}
