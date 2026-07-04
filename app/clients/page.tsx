import { prisma } from "@/lib/prisma";
import { ClientsManager } from "@/components/clients/clients-manager";

export default async function ClientsPage() {
  const clients = await prisma.client.findMany({ orderBy: { name: "asc" } });
  const serialized = clients.map((c) => ({
    id: c.id,
    name: c.name,
    contact: c.contact,
    auditor: c.auditor,
    auditDate: c.auditDate ? c.auditDate.toISOString() : null,
    notes: c.notes,
  }));

  return <ClientsManager clients={serialized} />;
}
