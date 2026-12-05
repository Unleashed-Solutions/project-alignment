import { getCurrentClient, getCurrentSite } from "@/lib/current-client";

export async function getFocusedDashboardScope() {
  const client = await getCurrentClient();
  if (!client) return null;
  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  const siteId = site?.id ?? null;
  return {
    client,
    site,
    siteId,
    scopeId: site?.id ?? client.id,
    scopeName: site ? `${client.name} - ${site.name}` : client.name,
    where: siteId ? { clientId: client.id, siteId } : { clientId: client.id },
  };
}
