import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { CURRENT_CLIENT_COOKIE, CURRENT_SITE_COOKIE } from "@/lib/current-client";
import { getCurrentProfile, getVisibleClientIds } from "@/lib/current-profile";
import { prisma } from "@/lib/prisma";
import { CURRENT_PARENT_ACCOUNT_COOKIE } from "@/lib/current-parent-account";

export async function POST(request: Request) {
  const { clientId, siteId } = await request.json();
  const currentProfile = await getCurrentProfile();
  const visibleClientIds = await getVisibleClientIds(currentProfile);
  if (!visibleClientIds.includes(clientId)) {
    return NextResponse.json({ error: "Client not available for this profile" }, { status: 403 });
  }
  const client = await prisma.client.findFirst({ where: { id: clientId, AND: { id: { in: visibleClientIds } } }, select: { parentAccountId: true } });
  if (!client) return NextResponse.json({ error: "Client not available for this profile" }, { status: 403 });
  const cookieStore = await cookies();
  cookieStore.set(CURRENT_CLIENT_COOKIE, clientId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  if (client.parentAccountId) cookieStore.set(CURRENT_PARENT_ACCOUNT_COOKIE,client.parentAccountId,{path:"/",maxAge:60*60*24*365});
  // Switching client invalidates any previously-selected site by default -
  // the site switcher defaults back to "All sites" for the newly active
  // client. Callers that already know which site to drill into (e.g. the
  // Home page's per-site breakdown links) can pass siteId to jump straight
  // there instead.
  if (siteId) {
    cookieStore.set(CURRENT_SITE_COOKIE, siteId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  } else {
    cookieStore.delete(CURRENT_SITE_COOKIE);
  }
  return NextResponse.json({ ok: true });
}
