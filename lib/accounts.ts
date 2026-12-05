import { prisma } from "@/lib/prisma";
import { SERVICES } from "@/lib/platform-constants";
import { getPipeline, summarisePipeline, type PipelineRow } from "@/lib/pipeline";
import { getVisibilityOverview, type ClientVisibility } from "@/lib/visibility";
import { getClientServiceStates } from "@/lib/client-services.server";
import { managedProvision, type ServiceState } from "@/lib/client-service-state";

export type ServiceCoverage = {
  ctoDone: number;
  ctoActive: number;
  ctoTotal: number;
  cisoDone: number;
  cisoActive: number;
  cisoTotal: number;
  managedByUs: number;
  managedElsewhere: number;
  managedMissing: number;
  managedTotal: number;
  /** Managed services not provided by Unleashed: the sales whitespace. */
  gaps: { key: string; label: string; status: string; vendor: string | null }[];
};

export type AccountSummary = {
  id: string;
  name: string;
  address: string | null;
  parentName: string | null;
  accountManager: string | null;
  userCount: number | null;
  primaryContact: { name: string; jobTitle: string | null; email: string | null } | null;
  contactCount: number;
  services: ServiceState[];
  coverage: ServiceCoverage;
  licenceSeats: { platform: string; seats: number }[];
  flaggedItems: number;
  pipeline: ReturnType<typeof summarisePipeline>;
  visibility: ClientVisibility | null;
  lastActivity: { subject: string; type: string; occurredAt: string } | null;
};

const CTO = SERVICES.filter((s) => s.category === "FRACTIONAL_CTO");
const CISO = SERVICES.filter((s) => s.category === "FRACTIONAL_CISO");
const MANAGED = SERVICES.filter((s) => s.category === "MANAGED_IT");

export function computeCoverage(rows: { serviceKey: string; status: string; vendor: string | null; providedByUnleashed?: boolean | null }[]): ServiceCoverage {
  const byKey = new Map(rows.map((r) => [r.serviceKey, r]));
  const status = (key: string) => byKey.get(key)?.status ?? "UNKNOWN";
  const provision = (key: string) => managedProvision(byKey.get(key));
  const gaps = MANAGED.filter((s) => provision(s.key) === false).map((s) => ({
    key: s.key,
    label: s.label,
    status: status(s.key),
    vendor: byKey.get(s.key)?.vendor ?? null,
  }));
  return {
    ctoDone: CTO.filter((s) => status(s.key) === "COMPLETE").length,
    ctoActive: CTO.filter((s) => ["PLANNED", "IN_PROGRESS"].includes(status(s.key))).length,
    ctoTotal: CTO.length,
    cisoDone: CISO.filter((s) => status(s.key) === "COMPLETE").length,
    cisoActive: CISO.filter((s) => ["PLANNED", "IN_PROGRESS"].includes(status(s.key))).length,
    cisoTotal: CISO.length,
    managedByUs: MANAGED.filter((s) => provision(s.key) === true).length,
    managedElsewhere: MANAGED.filter((s) => provision(s.key) === false && ["PRESENT", "THIRD_PARTY", "IN_HOUSE"].includes(status(s.key))).length,
    managedMissing: MANAGED.filter((s) => ["ABSENT", "NONE"].includes(status(s.key))).length,
    managedTotal: MANAGED.length,
    gaps,
  };
}

export async function flaggedCounts(clientIds: string[]) {
  const where = { clientId: { in: clientIds }, flagged: true };
  const groups = await Promise.all([
    prisma.dataInfraAsset.groupBy({ by: ["clientId"], where, _count: true }),
    prisma.networkAsset.groupBy({ by: ["clientId"], where, _count: true }),
    prisma.clientComputeAsset.groupBy({ by: ["clientId"], where, _count: true }),
    prisma.softwareAsset.groupBy({ by: ["clientId"], where, _count: true }),
    prisma.cyberControl.groupBy({ by: ["clientId"], where, _count: true }),
  ]);
  const totals = new Map<string, number>();
  for (const g of groups.flat()) totals.set(g.clientId, (totals.get(g.clientId) ?? 0) + g._count);
  return totals;
}

export async function getAccountSummaries(clientIds: string[]): Promise<{ accounts: AccountSummary[]; pipeline: PipelineRow[] }> {
  const [clients, contacts, services, licences, flagged, pipeline, visibility, activities] = await Promise.all([
    prisma.client.findMany({
      where: { id: { in: clientIds } },
      include: { parentAccount: { select: { name: true } }, accountManager: { select: { name: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.contact.findMany({ where: { clientId: { in: clientIds } }, orderBy: [{ isPrimary: "desc" }, { lastName: "asc" }] }),
    getClientServiceStates(clientIds),
    prisma.clientLicence.findMany({ where: { clientId: { in: clientIds } } }),
    flaggedCounts(clientIds),
    getPipeline(clientIds),
    getVisibilityOverview(clientIds),
    prisma.activity.findMany({ where: { clientId: { in: clientIds } }, orderBy: { occurredAt: "desc" } }),
  ]);

  const accounts = clients.map((c) => {
    const cContacts = contacts.filter((x) => x.clientId === c.id);
    const primary = cContacts[0];
    const seats = new Map<string, number>();
    for (const l of licences.filter((x) => x.clientId === c.id)) seats.set(l.platform, (seats.get(l.platform) ?? 0) + l.quantity);
    const last = activities.find((a) => a.clientId === c.id);
    return {
      id: c.id,
      name: c.name,
      address: c.address,
      parentName: c.parentAccount?.name ?? null,
      accountManager: c.accountManager?.name ?? null,
      userCount: c.userCount,
      primaryContact: primary ? { name: `${primary.firstName} ${primary.lastName}`, jobTitle: primary.jobTitle, email: primary.email } : null,
      contactCount: cContacts.length,
      services: services.get(c.id) ?? [],
      coverage: computeCoverage(services.get(c.id) ?? []),
      licenceSeats: [...seats.entries()].map(([platform, n]) => ({ platform, seats: n })),
      flaggedItems: flagged.get(c.id) ?? 0,
      pipeline: summarisePipeline(pipeline.filter((p) => p.clientId === c.id)),
      visibility: visibility.find((v) => v.clientId === c.id) ?? null,
      lastActivity: last ? { subject: last.subject, type: last.type, occurredAt: last.occurredAt.toISOString() } : null,
    };
  });
  return { accounts, pipeline };
}
