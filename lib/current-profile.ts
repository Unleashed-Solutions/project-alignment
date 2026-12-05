import { prisma } from "@/lib/prisma";
import type { Prisma, UserProfile } from "@prisma/client";

export { getWorkspaceIdentity, getWorkspacePeople } from "@/lib/workspace-identity.server";

export const CURRENT_PROFILE_COOKIE = "currentProfileId";

export async function getAllProfiles() {
  return prisma.userProfile.findMany({ orderBy: [{ role: "asc" }, { name: "asc" }] });
}

export async function getCurrentProfile() {
  return (
    (await prisma.userProfile.findFirst({
      where: { role: "CEO" },
      orderBy: { createdAt: "asc" },
    })) ??
    prisma.userProfile.findFirst({
      orderBy: { createdAt: "asc" },
    })
  );
}

export function getClientScopeWhere(profile: Pick<UserProfile, "id" | "role"> | null | undefined): Prisma.ClientWhereInput {
  if (!profile || profile.role === "CEO") return {};
  return { accountManagerId: profile.id };
}

export async function getVisibleClients(profile?: Pick<UserProfile, "id" | "role"> | null) {
  const resolvedProfile = profile ?? (await getCurrentProfile());
  return prisma.client.findMany({
    where: getClientScopeWhere(resolvedProfile),
    orderBy: { name: "asc" },
  });
}

export async function getVisibleClientIds(profile?: Pick<UserProfile, "id" | "role"> | null) {
  const clients = await getVisibleClients(profile);
  return clients.map((client) => client.id);
}

export function canManageProfiles(profile: Pick<UserProfile, "role"> | null | undefined) {
  return profile?.role === "CEO";
}
