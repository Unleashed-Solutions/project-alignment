import { getCurrentProfile, getVisibleClientIds } from "@/lib/current-profile";

/**
 * The ONE place the platform modules (contacts, workshops, marketing, CRM,
 * visibility) decide which clients the current user may see or change.
 *
 * Today this rides on the local profile picker. When Entra ID sign-in is
 * added, swap the internals here (session user + app roles) and every
 * module follows. Don't filter by client anywhere else.
 */
export async function getPlatformScope() {
  const profile = await getCurrentProfile();
  const clientIds = await getVisibleClientIds(profile);
  return {
    profile,
    clientIds,
    /** Prisma `where` fragment for any model with a `clientId` column. */
    clientWhere: { clientId: { in: clientIds } },
    actorName: profile?.name ?? "Unknown user",
  };
}

export class ClientAccessError extends Error {
  constructor() {
    super("You don't have access to this client.");
    this.name = "ClientAccessError";
  }
}

/** Throws unless the current user may act on this client. Call in every mutation. */
export async function assertClientAccess(clientId: string | null | undefined) {
  if (!clientId) throw new ClientAccessError();
  const { clientIds } = await getPlatformScope();
  if (!clientIds.includes(clientId)) throw new ClientAccessError();
}
