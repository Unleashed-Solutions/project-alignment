import { prisma } from "@/lib/prisma";
import { assessHealth } from "./health";
import { CONNECTORS } from "./registry";
import { isConfigured, missingSettings } from "./connector";
import type { VendorKey } from "./types";

export type SyncSummary = {
  vendor: VendorKey;
  configured: boolean;
  missing: string[];
  attempted: number;
  succeeded: number;
  errors: string[];
};

/**
 * Pulls a fresh snapshot for every enabled connection of one vendor, limited
 * to the given clients. Runs from the UI today; in Azure this becomes a timer
 * Function calling the same code.
 */
export async function syncVendor(vendor: VendorKey, clientIds: string[]): Promise<SyncSummary> {
  const connector = CONNECTORS[vendor];
  const summary: SyncSummary = {
    vendor,
    configured: isConfigured(connector),
    missing: missingSettings(connector.requiredSettings),
    attempted: 0,
    succeeded: 0,
    errors: [],
  };
  if (!summary.configured) return summary;

  const connections = await prisma.integrationConnection.findMany({
    where: { vendor, enabled: true, clientId: { in: clientIds }, externalId: { not: null } },
  });

  for (const connection of connections) {
    summary.attempted++;
    try {
      const result = await connector.fetchSnapshot(connection.externalId!);
      const health = assessHealth(vendor, result.metrics);
      await prisma.integrationSnapshot.create({
        data: {
          vendor,
          clientId: connection.clientId,
          status: health.status,
          score: health.score,
          metrics: JSON.stringify(result.metrics),
        },
      });
      await prisma.integrationConnection.update({
        where: { id: connection.id },
        data: { lastSyncAt: new Date(), lastSyncStatus: "OK" },
      });
      summary.succeeded++;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      summary.errors.push(message);
      await prisma.integrationConnection.update({
        where: { id: connection.id },
        data: { lastSyncAt: new Date(), lastSyncStatus: message.slice(0, 200) },
      });
    }
  }
  return summary;
}
