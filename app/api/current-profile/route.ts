import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { CURRENT_PROFILE_COOKIE } from "@/lib/current-profile";
import { CURRENT_CLIENT_COOKIE, CURRENT_SITE_COOKIE } from "@/lib/current-client";

export async function POST(request: Request) {
  const { profileId } = await request.json();
  const cookieStore = await cookies();

  const profile = await prisma.userProfile.findUnique({ where: { id: profileId } });
  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  cookieStore.set(CURRENT_PROFILE_COOKIE, profileId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  cookieStore.delete(CURRENT_CLIENT_COOKIE);
  cookieStore.delete(CURRENT_SITE_COOKIE);

  return NextResponse.json({ ok: true });
}
