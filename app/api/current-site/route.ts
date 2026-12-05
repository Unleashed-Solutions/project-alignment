import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CURRENT_SITE_COOKIE } from "@/lib/current-client";

export async function POST(request: Request) {
  const { siteId } = await request.json();
  const cookieStore = await cookies();
  if (!siteId) {
    cookieStore.delete(CURRENT_SITE_COOKIE);
  } else {
    cookieStore.set(CURRENT_SITE_COOKIE, siteId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return NextResponse.json({ ok: true });
}
