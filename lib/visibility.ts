import { prisma } from "@/lib/prisma";
import { assessHealth, rollupStatus } from "@/lib/integrations/health";
import { VENDOR_ORDER } from "@/lib/integrations/registry";
import type { HealthStatus, VendorKey, VendorMetrics } from "@/lib/integrations/types";

export type VendorReading = {
  vendor: VendorKey;
  status: HealthStatus;
  score: number | null;
  capturedAt: string;
  isDemo: boolean;
  headline: string[];
  metrics: VendorMetrics[VendorKey];
};

export type ClientVisibility = {
  clientId: string;
  clientName: string;
  overall: HealthStatus;
  overallScore: number | null;
  readings: Partial<Record<VendorKey, VendorReading>>;
  hasDemoData: boolean;
};

function toReading(row: { vendor: string; status: string; score: number | null; capturedAt: Date; isDemo: boolean; metrics: string }): VendorReading {
  const vendor = row.vendor as VendorKey;
  const metrics = JSON.parse(row.metrics) as VendorMetrics[VendorKey];
  const health = assessHealth(vendor, metrics);
  return {
    vendor,
    status: row.status as HealthStatus,
    score: row.score,
    capturedAt: row.capturedAt.toISOString(),
    isDemo: row.isDemo,
    headline: health.headline,
    metrics,
  };
}

/** Latest reading per vendor for each client in scope. */
export async function getVisibilityOverview(clientIds: string[]): Promise<ClientVisibility[]> {
  const [clients, snapshots] = await Promise.all([
    prisma.client.findMany({ where: { id: { in: clientIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.integrationSnapshot.findMany({
      where: { clientId: { in: clientIds } },
      orderBy: { capturedAt: "desc" },
    }),
  ]);

  const latest = new Map<string, (typeof snapshots)[number]>();
  for (const s of snapshots) {
    const key = `${s.clientId}:${s.vendor}`;
    if (!latest.has(key)) latest.set(key, s);
  }

  return clients.map((client) => {
    const readings: Partial<Record<VendorKey, VendorReading>> = {};
    for (const vendor of VENDOR_ORDER) {
      const row = latest.get(`${client.id}:${vendor}`);
      if (row) readings[vendor] = toReading(row);
    }
    const list = Object.values(readings);
    const scores = list.map((r) => r.score).filter((s): s is number => s !== null);
    return {
      clientId: client.id,
      clientName: client.name,
      overall: rollupStatus(list.map((r) => r.status)),
      overallScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      readings,
      hasDemoData: list.some((r) => r.isDemo),
    };
  });
}

/** Score history per vendor for one client (oldest first), for trend charts. */
export async function getVisibilityHistory(clientId: string, days = 90) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await prisma.integrationSnapshot.findMany({
    where: { clientId, capturedAt: { gte: since } },
    orderBy: { capturedAt: "asc" },
  });
  const byDay = new Map<string, Record<string, number | string>>();
  for (const row of rows) {
    const day = row.capturedAt.toISOString().slice(0, 10);
    const entry = byDay.get(day) ?? { day };
    if (row.score !== null) entry[row.vendor] = row.score;
    byDay.set(day, entry);
  }
  return { points: [...byDay.values()], latest: rows.length ? toReading(rows[rows.length - 1]) : null };
}
