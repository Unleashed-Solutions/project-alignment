import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { ConnectorsPanel } from "@/components/platform/connectors-panel";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { CONNECTORS, VENDOR_ORDER } from "@/lib/integrations/registry";
import { missingSettings } from "@/lib/integrations/connector";

export default async function ConnectionsPage() {
  const scope = await getPlatformScope();
  const [clients, connections] = await Promise.all([
    prisma.client.findMany({ where: { id: { in: scope.clientIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.integrationConnection.findMany({ where: scope.clientWhere }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Service reporting"
        title="Connections"
        accent="pink"
        description="Link each client to its record in each platform, then sync. API keys are read from server settings (Azure Key Vault in production). They are never typed in here or stored in the database."
      />
      <ConnectorsPanel
        vendors={VENDOR_ORDER.map((v) => {
          const c = CONNECTORS[v];
          return {
            vendor: v,
            label: c.label,
            description: c.description,
            externalIdLabel: c.externalIdLabel,
            docsHint: c.docsHint,
            requiredSettings: c.requiredSettings,
            missing: missingSettings(c.requiredSettings),
          };
        })}
        clients={clients}
        connections={connections.map((c) => ({
          vendor: c.vendor,
          clientId: c.clientId,
          externalId: c.externalId,
          lastSyncAt: c.lastSyncAt?.toISOString() ?? null,
          lastSyncStatus: c.lastSyncStatus,
        }))}
      />
    </div>
  );
}
