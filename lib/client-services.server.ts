import "server-only";
import { prisma } from "@/lib/prisma";
import { ClientAccessError, getPlatformScope } from "@/lib/platform-scope";
import { deriveClientServices } from "@/lib/client-service-state";

function storedChoice(value: number | null): boolean | null {
  if (value === null) return null;
  if (value !== 0 && value !== 1) throw new Error("Invalid stored client service choice.");
  return value === 1;
}

export async function getClientServiceStates(clientIds: string[]) {
  const scope = await getPlatformScope();
  if (clientIds.some((id) => !scope.clientIds.includes(id))) throw new ClientAccessError();
  const where = { clientId: { in: clientIds } };
  const [clients, stored, controls, answers] = await Promise.all([
    prisma.client.findMany({ where: { id: { in: clientIds } }, select: { id: true, isMultiSite: true, sites: { select: { id: true } } } }),
    prisma.clientService.findMany({ where }),
    prisma.cyberControl.findMany({ where, select: { clientId: true, siteId: true, controlArea: true, installed: true, solutionSupplier: true } }),
    prisma.cyberAssessmentAnswer.findMany({ where, select: { clientId: true, siteId: true, scopeId: true, questionKey: true, score: true } }),
  ]);
  return new Map(clients.map((client) => [
    client.id,
    deriveClientServices({ ...client, siteIds: client.sites.map((site) => site.id) },
      stored.map((row) => ({
        ...row, renewalDate: row.renewalDate?.toISOString() ?? null,
        presenceOverride: storedChoice(row.presenceOverride),
        providedByUnleashed: storedChoice(row.providedByUnleashed),
      })), controls, answers),
  ]));
}
