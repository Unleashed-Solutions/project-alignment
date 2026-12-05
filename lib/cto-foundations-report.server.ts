import "server-only";
import { prisma } from "@/lib/prisma";
import { getClientScopeWhere, getCurrentProfile } from "@/lib/current-profile";
import { getBrilliantBasics } from "@/lib/flagged-items";
import { getBackupDrStatuses } from "@/lib/backup-dr";
import { buildFoundationComponents, type FoundationReportScope } from "@/lib/cto-foundations-report";

export async function getFoundationReportScopes(clientIds: string[]): Promise<FoundationReportScope[]> {
  const ids = [...new Set(clientIds)];
  const profile = await getCurrentProfile();
  const clients = await prisma.client.findMany({
    where: { ...getClientScopeWhere(profile), id: { in: ids } },
    select: { id: true, name: true, isMultiSite: true, sites: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
    orderBy: { name: "asc" },
  });
  if (clients.length !== ids.length) throw new Error("A requested Client is unavailable in the permitted scope.");
  return (await Promise.all(clients.map(async client => {
    const sites = client.isMultiSite && client.sites.length ? client.sites : [{ id: null, name: "" }];
    return Promise.all(sites.map(async site => {
      const scopeId = site.id ?? client.id;
      const [answers, basics, backup] = await Promise.all([
        prisma.cyberAssessmentAnswer.findMany({ where: { clientId: client.id, scopeId }, select: { questionKey: true, score: true, notes: true } }),
        getBrilliantBasics(client.id, site.id),
        getBackupDrStatuses(client.id, site.id, scopeId),
      ]);
      return { clientId: client.id, siteId: site.id, name: site.id ? `${client.name} - ${site.name}` : client.name, components: buildFoundationComponents(answers, basics, backup) };
    }));
  }))).flat();
}
