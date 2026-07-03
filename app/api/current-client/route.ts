import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CURRENT_CLIENT_COOKIE } from "@/lib/current-client";

export async function POST(request: Request) {
  const { clientId } = await request.json();
  const cookieStore = await cookies();
  cookieStore.set(CURRENT_CLIENT_COOKIE, clientId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return NextResponse.json({ ok: true });
}
