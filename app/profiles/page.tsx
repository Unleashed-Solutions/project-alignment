import { ProfilesManager } from "@/components/profiles/profiles-manager";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getCurrentProfile } from "@/lib/current-profile";

export default async function ProfilesPage() {
  const currentProfile = await getCurrentProfile();

  if (!canManageProfiles(currentProfile)) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
        <h1 className="text-2xl font-semibold">Profiles are restricted</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Only CEO profiles can manage user portfolios and account ownership.
        </p>
      </div>
    );
  }

  const profiles = await prisma.userProfile.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    include: { _count: { select: { assignedClients: true } } },
  });

  return (
    <ProfilesManager
      currentProfileId={currentProfile?.id ?? null}
      profiles={profiles.map((profile) => ({
        id: profile.id,
        name: profile.name,
        email: profile.email,
        role: profile.role,
        assignedClientCount: profile._count.assignedClients,
      }))}
    />
  );
}
