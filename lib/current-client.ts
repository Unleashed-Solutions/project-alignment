import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getClientScopeWhere, getCurrentProfile, getVisibleClients } from "@/lib/current-profile";

export const CURRENT_CLIENT_COOKIE = "currentClientId";
export const ALL_CLIENTS_COOKIE_VALUE = "__all__";
export const CURRENT_SITE_COOKIE = "currentSiteId";

/**
 * Resolves the "active" client for the current request. Senior Management
 * can intentionally have no active client selected, which keeps the app in
 * the parent-wide "All clients" posture.
 */
export async function getCurrentClient() {
  const cookieStore = await cookies();
  const clientCookieValues = cookieStore.getAll(CURRENT_CLIENT_COOKIE).map((cookie) => cookie.value);
  if (clientCookieValues.includes(ALL_CLIENTS_COOKIE_VALUE)) return null;
  const cookieClientId = clientCookieValues[0];

  const currentProfile = await getCurrentProfile();
  const clientWhere = getClientScopeWhere(currentProfile);

  if (cookieClientId) {
    const client = await prisma.client.findFirst({ where: { id: cookieClientId, ...clientWhere } });
    if (client) return client;
  }

  return null;
}

export async function getAllClients() {
  return getVisibleClients();
}

/**
 * Resolves the "active" site for a multi-site client, or null (meaning
 * "all sites" / the master/aggregate view) for single-site clients, or when
 * the "All sites" option is explicitly selected. Ignores/clears a stale
 * siteId that doesn't belong to the given client (e.g. left over from
 * switching to a different client).
 */
export async function getCurrentSite(clientId: string) {
  const cookieStore = await cookies();
  const cookieSiteId = cookieStore.get(CURRENT_SITE_COOKIE)?.value;
  if (!cookieSiteId) return null;
  const site = await prisma.site.findUnique({ where: { id: cookieSiteId } });
  if (!site || site.clientId !== clientId) return null;
  return site;
}

export async function getSitesForClient(clientId: string) {
  return prisma.site.findMany({ where: { clientId }, orderBy: { name: "asc" } });
}
