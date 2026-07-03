import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const CURRENT_CLIENT_COOKIE = "currentClientId";

/**
 * Resolves the "active" client for the current request. Falls back to the
 * first client in the database (by creation date) if no cookie is set or
 * the cookie references a client that no longer exists.
 */
export async function getCurrentClient() {
  const cookieStore = await cookies();
  const cookieClientId = cookieStore.get(CURRENT_CLIENT_COOKIE)?.value;

  if (cookieClientId) {
    const client = await prisma.client.findUnique({ where: { id: cookieClientId } });
    if (client) return client;
  }

  return prisma.client.findFirst({ orderBy: { createdAt: "asc" } });
}

export async function getAllClients() {
  return prisma.client.findMany({ orderBy: { name: "asc" } });
}
