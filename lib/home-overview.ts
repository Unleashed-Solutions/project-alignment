import { prisma } from "@/lib/prisma";
import { getFlaggedItems, getAssetCostTotals, getBrilliantBasics } from "@/lib/flagged-items";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { CYBER_QUESTIONNAIRE, QUESTIONNAIRE_SECTIONS } from "@/lib/cyber-questionnaire";


/**
 * Buckets a raw flag-reason string (from the assessment engine, see
 * lib/assessment.ts) into a small set of human-friendly "why is this
 * flagged" groups, so the home page can show a breakdown instead of a raw
 * reason-per-line list. Order matters - first match wins.
 */
const REASON_BUCKETS: { label: string; test: (r: string) => boolean }[] = [
  { label: "Warranty expired", test: (r) => r.startsWith("Warranty expired") },
  { label: "End of Support", test: (r) => r.includes("End of Support") },
  { label: "End of Service Life", test: (r) => r.includes("End of Service Life") },
  { label: "Contract/renewal due", test: (r) => r.includes("Contract/renewal") },
  { label: "Renewal/expiry due", test: (r) => r.includes("Renewal/expiry") },
  { label: "Cyber control missing", test: (r) => r.includes("Cyber control not installed") },
  { label: "High/Critical risk rating", test: (r) => r.includes("Risk rating is") },
  { label: "Status expired", test: (r) => r.includes("Status is Expired") || r.includes("Status is Blocked") },
  { label: "Replacement priority", test: (r) => r.includes("Replacement priority") },
  { label: "Migration issue", test: (r) => r.includes("Migration issue") || r.includes("Migration in progress") },
  { label: "Target date passed", test: (r) => r.includes("Target date has passed") },
];

function bucketReason(reason: string): string {
  return REASON_BUCKETS.find((b) => b.test(reason))?.label ?? "Other";
}

export interface ReasonBreakdownEntry {
  label: string;
  count: number;
}

export interface ContributorBreakdownEntry {
  clientId: string;
  clientName: string;
  siteId: string | null;
  siteName: string | null;
  count: number;
}

export interface CategoryFlaggedBreakdown {
  category: AssetCategorySlug;
  categoryLabel: string;
  flaggedCount: number;
  reasons: ReasonBreakdownEntry[];
  /** Top clients/sites contributing flagged items to this category, highest-first, for drill-down links. */
  topContributors: ContributorBreakdownEntry[];
}

/**
 * Breaks down flagged items per asset category by *why* they're flagged
 * (warranty/support/service-life/cyber/risk/etc.), across every client -
 * this is the data behind the Home page's category flag-reason widgets, and
 * intentionally avoids listing individual assets since the CEO cares about
 * the shape of the risk, not the asset list. Also surfaces which
 * client/site is contributing those flagged items, so each bucket can be
 * clicked through to drill into that client/site's own dashboard.
 */
export async function getFlaggedItemsBreakdownByCategory(clientIds?: string[]): Promise<CategoryFlaggedBreakdown[]> {
  const [items, clients, sites] = await Promise.all([
    getFlaggedItems(),
    prisma.client.findMany({ where: clientIds ? { id: { in: clientIds } } : undefined, select: { id: true, name: true } }),
    prisma.site.findMany({ where: clientIds ? { clientId: { in: clientIds } } : undefined, select: { id: true, name: true, clientId: true } }),
  ]);
  const filteredItems = clientIds ? items.filter((item) => clientIds.includes(item.clientId)) : items;
  const clientNameById = new Map(clients.map((c) => [c.id, c.name]));
  const siteNameById = new Map(sites.map((s) => [s.id, s.name]));

  return Object.values(ASSET_CATEGORIES).map((cfg) => {
    const categoryItems = filteredItems.filter((i) => i.category === cfg.slug);
    const reasonCounts = new Map<string, number>();
    const contributorCounts = new Map<string, ContributorBreakdownEntry>();
    for (const item of categoryItems) {
      for (const reason of item.reasons) {
        const bucket = bucketReason(reason);
        reasonCounts.set(bucket, (reasonCounts.get(bucket) ?? 0) + 1);
      }
      const key = `${item.clientId}:${item.siteId ?? ""}`;
      const existing = contributorCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        contributorCounts.set(key, {
          clientId: item.clientId,
          clientName: clientNameById.get(item.clientId) ?? "Unknown client",
          siteId: item.siteId,
          siteName: item.siteId ? siteNameById.get(item.siteId) ?? null : null,
          count: 1,
        });
      }
    }
    const reasons = Array.from(reasonCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
    const topContributors = Array.from(contributorCounts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      category: cfg.slug,
      categoryLabel: cfg.label,
      flaggedCount: categoryItems.length,
      reasons,
      topContributors,
    };
  });
}

export interface ClientCostRanking {
  clientId: string;
  clientName: string;
  hardwareCost: number;
  softwareCost: number;
  monthlyCost: number;
  totalCapEx: number;
}

/**
 * Per-client asset cost totals (hardware/software CapEx + monthly running
 * cost), ranked highest-first, for the CEO home page's "highest asset
 * costs" widget - shows which clients represent the biggest estate spend.
 */
export async function getClientCostRankings(clientIds?: string[]): Promise<ClientCostRanking[]> {
  const clients = await prisma.client.findMany({
    where: clientIds ? { id: { in: clientIds } } : undefined,
    select: { id: true, name: true },
  });

  const results = await Promise.all(
    clients.map(async (c) => {
      const totals = await getAssetCostTotals(c.id);
      return {
        clientId: c.id,
        clientName: c.name,
        hardwareCost: totals.hardwareCost,
        softwareCost: totals.softwareCost,
        monthlyCost: totals.monthlyCost,
        totalCapEx: totals.hardwareCost + totals.softwareCost,
      };
    })
  );

  return results.sort((a, b) => b.totalCapEx - a.totalCapEx);
}

export interface TopCostProject {
  id: string;
  name: string;
  clientName: string | null;
  status: string;
  priority: string;
  oldCapEx: number;
  newCapEx: number;
  oldMonthly: number;
  newMonthly: number;
}

/**
 * Every project's cost footprint (existing task/project cost fields rolled
 * up, same maths as the Roadmap page's budget export), ranked by proposed
 * CapEx highest-first - for the CEO home page's "highest cost projects"
 * widget, across every client.
 */
export async function getTopCostProjects(limit = 10, clientIds?: string[]): Promise<TopCostProject[]> {
  const projects = await prisma.project.findMany({
    where: clientIds ? { clientId: { in: clientIds } } : undefined,
    include: { client: true, tasks: true },
  });

  const withCosts = projects.map((p) => {
    const totals = p.tasks.reduce(
      (acc, t) => {
        const oldQty = t.oldQuantity ?? 1;
        const newQty = t.newQuantity ?? 1;
        acc.oldCapEx += ((t.oldHardwareCost ?? 0) + (t.oldSoftwareCost ?? 0) + (t.oldSupportCost ?? 0)) * oldQty;
        acc.newCapEx += ((t.newHardwareCost ?? 0) + (t.newSoftwareCost ?? 0) + (t.newSupportCost ?? 0)) * newQty;
        acc.oldMonthly += (t.oldMonthlyCost ?? 0) * oldQty;
        acc.newMonthly += (t.newMonthlyCost ?? 0) * newQty;
        return acc;
      },
      { oldCapEx: 0, newCapEx: 0, oldMonthly: 0, newMonthly: 0 }
    );
    return {
      id: p.id,
      name: p.name,
      clientName: p.client?.name ?? null,
      status: p.status,
      priority: p.priority,
      oldCapEx: totals.oldCapEx,
      newCapEx: totals.newCapEx + (p.capExCost ?? 0),
      oldMonthly: totals.oldMonthly,
      newMonthly: totals.newMonthly + (p.monthlyCost ?? 0),
    };
  });

  return withCosts.sort((a, b) => b.newCapEx - a.newCapEx).slice(0, limit);
}

export interface ProjectStatusBoardEntry {
  status: string;
  count: number;
}

/** Counts of every project across all clients, grouped by status, for a simple board-style summary tile. */
export async function getProjectStatusBoard(clientIds?: string[]): Promise<ProjectStatusBoardEntry[]> {
  const grouped = await prisma.project.groupBy({
    where: clientIds ? { clientId: { in: clientIds } } : undefined,
    by: ["status"],
    _count: { _all: true },
  });
  const byStatus = new Map<string, number>(grouped.map((g) => [g.status as string, g._count._all]));
  return ["PLANNED", "ACTIVE", "ON_HOLD", "COMPLETE"].map((status) => ({
    status,
    count: byStatus.get(status) ?? 0,
  }));
}

export interface RecentProjectSummary {
  id: string;
  name: string;
  clientName: string | null;
  status: string;
  priority: string;
  taskCount: number;
  doneCount: number;
  endDate: string | null;
}

/** Most recently created projects across every client, for the Home page's "All projects" list. */
export async function getRecentProjectsAcrossClients(limit = 8, clientIds?: string[]): Promise<RecentProjectSummary[]> {
  const projects = await prisma.project.findMany({
    where: clientIds ? { clientId: { in: clientIds } } : undefined,
    include: { client: true, tasks: true },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    clientName: p.client?.name ?? null,
    status: p.status,
    priority: p.priority,
    taskCount: p.tasks.length,
    doneCount: p.tasks.filter((t) => t.status === "DONE").length,
    endDate: p.endDate ? p.endDate.toISOString() : null,
  }));
}

export interface RoadmapProjectSummary {
  id: string;
  name: string;
  status: string;
  priority: string;
  clientName: string | null;
  startDate: string | null;
  endDate: string | null;
  taskCount: number;
  doneCount: number;
}

/**
 * Every project across every client, shaped for the RoadmapTimeline
 * component - powers the Home page's cross-client 12mo/Year 2/Year 3
 * roadmap view (as opposed to /roadmap, which is scoped to a single
 * active client).
 */
export async function getAllProjectsForRoadmap(clientIds?: string[]): Promise<RoadmapProjectSummary[]> {
  const projects = await prisma.project.findMany({
    where: clientIds ? { clientId: { in: clientIds } } : undefined,
    include: { client: true, tasks: true },
    orderBy: { startDate: "asc" },
  });
  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    priority: p.priority,
    clientName: p.client?.name ?? null,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    endDate: p.endDate ? p.endDate.toISOString() : null,
    taskCount: p.tasks.length,
    doneCount: p.tasks.filter((t) => t.status === "DONE").length,
  }));
}

export interface BrilliantBasicsClientGap {
  clientId: string;
  clientName: string;
  missingCount: number;
}

export interface BrilliantBasicsCoverage {
  key: string;
  label: string;
  metCount: number;
  missingCount: number;
  unknownCount: number;
}

export interface HomeBrilliantBasicsSummary {
  totalClients: number;
  fullyMeetingCount: number;
  withGapsCount: number;
  coverage: BrilliantBasicsCoverage[];
  topGapClients: BrilliantBasicsClientGap[];
  leaderboard: BrilliantBasicsLeaderboardEntry[];
}

export interface BrilliantBasicsLeaderboardControl {
  key: string;
  label: string;
  status: "met" | "missing" | "unknown";
}

export interface BrilliantBasicsLeaderboardEntry {
  clientId: string;
  clientName: string;
  metCount: number;
  missingCount: number;
  unknownCount: number;
  controls: BrilliantBasicsLeaderboardControl[];
}

export async function getHomeBrilliantBasicsSummary(clientIds?: string[]): Promise<HomeBrilliantBasicsSummary> {
  const clients = await prisma.client.findMany({
    where: clientIds ? { id: { in: clientIds } } : undefined,
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  if (clients.length === 0) {
    return {
      totalClients: 0,
      fullyMeetingCount: 0,
      withGapsCount: 0,
      coverage: [],
      topGapClients: [],
      leaderboard: [],
    };
  }

  const basicsByClient = await Promise.all(
    clients.map(async (client) => ({
      clientId: client.id,
      clientName: client.name,
      basics: await getBrilliantBasics(client.id),
    }))
  );

  const template = basicsByClient[0]?.basics ?? [];
  const coverage = template.map((basic) => {
    let metCount = 0;
    let missingCount = 0;
    let unknownCount = 0;

    for (const client of basicsByClient) {
      const match = client.basics.find((item) => item.key === basic.key);
      if (!match) continue;
      if (match.implementation === "installed") {
        metCount += 1;
      } else if (match.implementation === "missing" || match.implementation === "not-audited") {
        missingCount += 1;
      } else {
        unknownCount += 1;
      }
    }

    return {
      key: basic.key,
      label: basic.label,
      metCount,
      missingCount,
      unknownCount,
    };
  });

  const topGapClients = basicsByClient
    .map((client) => ({
      clientId: client.clientId,
      clientName: client.clientName,
      missingCount: client.basics.filter((basic) => basic.implementation !== "installed").length,
    }))
    .filter((client) => client.missingCount > 0)
    .sort((a, b) => b.missingCount - a.missingCount || a.clientName.localeCompare(b.clientName))
    .slice(0, 8);

  const fullyMeetingCount = basicsByClient.filter((client) =>
    client.basics.every((basic) => basic.implementation === "installed")
  ).length;

  const leaderboard = basicsByClient
    .map((client) => {
      const metCount = client.basics.filter((basic) => basic.implementation === "installed").length;
      const missingCount = client.basics.filter((basic) => basic.implementation === "missing" || basic.implementation === "not-audited").length;
      const unknownCount = client.basics.length - metCount - missingCount;

      return {
        clientId: client.clientId,
        clientName: client.clientName,
        metCount,
        missingCount,
        unknownCount,
        controls: client.basics.map((basic) => ({
          key: basic.key,
          label: basic.label,
          status: basic.implementation === "installed"
            ? ("met" as const)
            : basic.implementation === "missing" || basic.implementation === "not-audited"
              ? ("missing" as const)
              : ("unknown" as const),
        })),
      };
    })
    .sort(
      (a, b) =>
        b.missingCount - a.missingCount ||
        b.unknownCount - a.unknownCount ||
        a.metCount - b.metCount ||
        a.clientName.localeCompare(b.clientName)
    );

  return {
    totalClients: clients.length,
    fullyMeetingCount,
    withGapsCount: clients.length - fullyMeetingCount,
    coverage,
    topGapClients,
    leaderboard,
  };
}

export type ExecutiveConcernAreaKey =
  | "data-infra"
  | "network"
  | "client-compute"
  | "cyber"
  | "migration"
  | "cyber-questionnaire";

export interface ExecutiveConcernClient {
  clientId: string;
  clientName: string;
  concernCount: number;
  items: ExecutiveConcernItem[];
}

export interface ExecutiveConcernItem {
  id: string;
  title: string;
  detail: string | null;
}

export interface ExecutiveConcernArea {
  key: ExecutiveConcernAreaKey;
  label: string;
  description: string;
  totalConcerns: number;
  topClients: ExecutiveConcernClient[];
}

const EXECUTIVE_AREA_META: Record<
  ExecutiveConcernAreaKey,
  { label: string; description: string }
> = {
  "data-infra": {
    label: "Data Infrastructure",
    description: "Servers, hosts, and platform estate items needing lifecycle attention.",
  },
  network: {
    label: "Networks & WiFi",
    description: "Switching, firewall, and wireless concerns across school environments.",
  },
  "client-compute": {
    label: "Client Compute",
    description: "Endpoint and device concerns affecting user estate health.",
  },
  cyber: {
    label: "Cyber Security Controls",
    description: "Missing, weak, or expired control coverage requiring remediation.",
  },
  migration: {
    label: "Migration Readiness",
    description: "Readiness gaps, blockers, and remediation needs for planned migrations.",
  },
  "cyber-questionnaire": {
    label: "Unleashed Benchmark Questionnaire",
    description: "Low-scoring questionnaire answers signalling cyber maturity gaps.",
  },
};

/**
 * Executive home-page rankings showing which clients contribute the greatest
 * number of concerns in the major report areas. This stays at client level
 * even when the underlying data was captured per-site.
 */
export async function getExecutiveConcernAreas(clientIds?: string[]): Promise<ExecutiveConcernArea[]> {
  const [flaggedItems, clients, sites, questionnaireAnswers] = await Promise.all([
    getFlaggedItems(),
    prisma.client.findMany({ where: clientIds ? { id: { in: clientIds } } : undefined, select: { id: true, name: true } }),
    prisma.site.findMany({ where: clientIds ? { clientId: { in: clientIds } } : undefined, select: { id: true, clientId: true } }),
    prisma.cyberAssessmentAnswer.findMany({
      where: {
        score: { lte: 3 },
        ...(clientIds ? { OR: [{ clientId: { in: clientIds } }, { site: { clientId: { in: clientIds } } }] } : {}),
      },
      select: { scopeId: true, questionKey: true, score: true },
    }),
  ]);
  const filteredFlaggedItems = clientIds ? flaggedItems.filter((item) => clientIds.includes(item.clientId)) : flaggedItems;

  const clientNameById = new Map(clients.map((client) => [client.id, client.name]));
  const siteClientById = new Map(sites.map((site) => [site.id, site.clientId]));
  const questionnaireByKey = new Map(CYBER_QUESTIONNAIRE.map((question) => [question.key, question]));
  const sectionLabelBySlug = new Map(QUESTIONNAIRE_SECTIONS.map((section) => [section.slug, section.label]));

  const requestedAreas: ExecutiveConcernAreaKey[] = [
    "cyber",
    "data-infra",
    "network",
    "client-compute",
    "migration",
    "cyber-questionnaire",
  ];

  const assetAreas = requestedAreas.filter(
    (area): area is Exclude<ExecutiveConcernAreaKey, "cyber-questionnaire"> =>
      area !== "cyber-questionnaire"
  );

  const assetCountsByArea = new Map<
    ExecutiveConcernAreaKey,
    Map<string, { concernCount: number; items: ExecutiveConcernItem[] }>
  >(
    assetAreas.map((area) => [area, new Map<string, { concernCount: number; items: ExecutiveConcernItem[] }>()])
  );

  for (const item of filteredFlaggedItems) {
    if (!assetCountsByArea.has(item.category as ExecutiveConcernAreaKey)) continue;
    const counts = assetCountsByArea.get(item.category as ExecutiveConcernAreaKey);
    if (!counts) continue;
    const existing = counts.get(item.clientId) ?? { concernCount: 0, items: [] };
    existing.concernCount += 1;
    if (existing.items.length < 5) {
      existing.items.push({
        id: item.id,
        title: item.title,
        detail: (item.subtitle ?? item.reasons.join("; ")) || item.riskRating || null,
      });
    }
    counts.set(item.clientId, existing);
  }

  const questionnaireCounts = new Map<string, { concernCount: number; items: ExecutiveConcernItem[] }>();
  for (const answer of questionnaireAnswers) {
    const clientId = clientNameById.has(answer.scopeId)
      ? answer.scopeId
      : siteClientById.get(answer.scopeId) ?? null;
    if (!clientId) continue;
    const existing = questionnaireCounts.get(clientId) ?? { concernCount: 0, items: [] };
    existing.concernCount += 1;
    const questionnaireAnswer = questionnaireByKey.get(answer.questionKey);
    if (existing.items.length < 5 && questionnaireAnswer) {
      existing.items.push({
        id: questionnaireAnswer.key,
        title: questionnaireAnswer.question,
        detail: `${sectionLabelBySlug.get(questionnaireAnswer.section) ?? questionnaireAnswer.section} · Score ${answer.score ?? "—"}/5`,
      });
    }
    questionnaireCounts.set(clientId, existing);
  }

  assetCountsByArea.set("cyber-questionnaire", questionnaireCounts);

  return requestedAreas.map((area) => {
    const counts =
      assetCountsByArea.get(area) ?? new Map<string, { concernCount: number; items: ExecutiveConcernItem[] }>();
    const totalConcerns = Array.from(counts.values()).reduce((sum, entry) => sum + entry.concernCount, 0);
    const topClients = Array.from(counts.entries())
      .map(([clientId, entry]) => ({
        clientId,
        clientName: clientNameById.get(clientId) ?? "Unknown client",
        concernCount: entry.concernCount,
        items: entry.items,
      }))
      .sort((a, b) => b.concernCount - a.concernCount)
      .slice(0, 12);

    return {
      key: area,
      label: EXECUTIVE_AREA_META[area].label,
      description: EXECUTIVE_AREA_META[area].description,
      totalConcerns,
      topClients,
    };
  });
}
