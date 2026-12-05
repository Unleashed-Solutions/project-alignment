import { ActionCentre } from "@/components/actions/action-centre";
import { getAllClients } from "@/lib/current-client";
import { getFlaggedItemsWithAllocation } from "@/lib/flagged-items";
import { prisma } from "@/lib/prisma";

export default async function ActionCentrePage() {
  const clients = await getAllClients();

  if (clients.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">Action Centre</h1>
        <p className="max-w-md text-muted-foreground">
          Add a client and import audit data to start tracking flagged items that need attention.
        </p>
      </div>
    );
  }

  const clientIds = clients.map((client) => client.id);
  const [sites, flaggedByClient] = await Promise.all([
    prisma.site.findMany({
      where: { clientId: { in: clientIds } },
      select: { id: true, name: true },
    }),
    Promise.all(clients.map((client) => getFlaggedItemsWithAllocation(client.id))),
  ]);

  const clientNameById = new Map(clients.map((client) => [client.id, client.name]));
  const siteNameById = new Map(sites.map((site) => [site.id, site.name]));

  const items = flaggedByClient
    .flat()
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
    .map((item) => ({
      ...item,
      clientName: clientNameById.get(item.clientId) ?? "Unknown client",
      siteName: item.siteId ? siteNameById.get(item.siteId) ?? null : null,
    }));

  return <ActionCentre items={items} clients={clients.map((client) => ({ id: client.id, name: client.name }))} />;
}
