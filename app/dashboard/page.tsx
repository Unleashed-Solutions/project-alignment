import Link from "next/link";
import { getCurrentClient, getCurrentSite, getSitesForClient } from "@/lib/current-client";
import {
  getDashboardSummary,
  getFlaggedItemsWithAllocation,
  getAssetCostTotals,
  getBrilliantBasics,
  getAllAssetItems,
  type FlaggedItemWithAllocation,
} from "@/lib/flagged-items";
import { prisma } from "@/lib/prisma";
import { CategorySummaryCard } from "@/components/dashboard/category-summary-card";
import { DashboardChart } from "@/components/dashboard/dashboard-chart";
import { DashboardHero } from "@/components/dashboard/dashboard-hero";
import { DashboardLinkCard } from "@/components/dashboard/focused-dashboard";
import { AssetInvestmentSummary } from "@/components/dashboard/asset-investment-summary";
import { AssetOverviewCard } from "@/components/dashboard/asset-overview-card";
import { AssetCompositionChart } from "@/components/dashboard/asset-composition-chart";
import { InventoryBreakdownCard } from "@/components/dashboard/inventory-breakdown-card";
import { BrilliantBasicsCard } from "@/components/dashboard/brilliant-basics-card";
import { FlaggedCategoryGroup } from "@/components/dashboard/flagged-category-group";
import { LiveProjectsCard } from "@/components/dashboard/live-projects-card";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { ASSET_CATEGORIES, ASSET_CATEGORY_SLUGS } from "@/lib/asset-config";
import { CyberScoreCard } from "@/components/dashboard/cyber-score-card";
import { CyberEssentialsReadinessCard } from "@/components/dashboard/cyber-essentials-readiness-card";
import { computeQuestionnaireScore, aggregateQuestionnaireScores } from "@/lib/cyber-score";
import type { ReportSiteRollup } from "@/lib/full-audit-report-types";
import { ImportDialog } from "@/components/assets/import-dialog";
import { GenerateRecommendedProjectsButton } from "@/components/dashboard/generate-recommended-projects-button";
import { getAssetStatusLabel } from "@/lib/asset-status-display";
import { detectMigrationPlatform, getMigrationReadinessHeadlines } from "@/lib/migration-readiness";
import {
  analyzeNetworkStrategy,
} from "@/lib/vcto-analysis";
import { dataInfraEndOfLifeOsReason, isUnmanagedDeviceCategory } from "@/lib/assessment";
import { getCyberEssentialsReadiness } from "@/lib/cyber-essentials-readiness";
import { buildInventoryBreakdownGroups } from "@/lib/inventory-breakdown";
import { getAcronisProjectReport } from "@/lib/acronis-project";
import { getMicrosoftProjectReport } from "@/lib/microsoft-project";
import { getBudgetReport } from "@/lib/budget-report";
import { AcronisProjectCard } from "@/components/dashboard/acronis-project-card";
import { getBackupDrStatuses } from "@/lib/backup-dr";
import { BackupDrCard } from "@/components/dashboard/backup-dr-card";
import { assessNetworkCapability } from "@/lib/network-capabilities";
import { getUsedDataCapacityTb } from "@/lib/data-infra-capacity";
import { getCurrentParentAccount } from "@/lib/current-parent-account";
import { ParentAccountDashboard } from "@/components/dashboard/parent-account-dashboard";

const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
const DASHBOARD_FLAGGED_PREVIEW_LIMIT = 0;

function renderFlaggedItemDetails(item: FlaggedItemWithAllocation) {
  if (item.category !== "migration") {
    return <p className="text-xs text-muted-foreground truncate">{item.reasons.join(", ")}</p>;
  }

  return (
    <div className="space-y-1 text-xs text-muted-foreground">
      <p className="truncate">
        <span className="font-medium text-foreground/80">Check:</span> {item.subtitle ?? "—"}
      </p>
      <p className="truncate">
        <span className="font-medium text-foreground/80">Required Evidence:</span> {item.requiredEvidence ?? "—"}
      </p>
      <p className="truncate">
        <span className="font-medium text-foreground/80">Status:</span> {getAssetStatusLabel(item.category, item.status)}
      </p>
      <p className="truncate">
        <span className="font-medium text-foreground/80">Issue/Finding:</span> {item.issueFinding ?? "—"}
      </p>
      <p className="truncate">
        <span className="font-medium text-foreground/80">Remediation:</span> {item.remediationRequired ?? "—"}
      </p>
    </div>
  );
}

export default async function DashboardPage() {
  const client = await getCurrentClient();

  if (!client) {
    const parent = await getCurrentParentAccount();
    if (parent) {
      const children = await Promise.all(
        parent.clients.map(async (child) => {
          const where = { clientId: child.id };
          const [
            dataInfra,
            network,
            clientCompute,
            software,
            cyber,
            migration,
            flaggedDataInfra,
            flaggedNetwork,
            flaggedClientCompute,
            flaggedSoftware,
            flaggedCyber,
            flaggedMigration,
            projects,
            cyberAnswers,
            serviceAnswers,
          ] = await Promise.all([
            prisma.dataInfraAsset.count({ where }),
            prisma.networkAsset.count({ where }),
            prisma.clientComputeAsset.count({ where }),
            prisma.softwareAsset.count({ where }),
            prisma.cyberControl.count({ where }),
            prisma.migrationReadinessItem.count({ where }),
            prisma.dataInfraAsset.count({ where: { ...where, flagged: true } }),
            prisma.networkAsset.count({ where: { ...where, flagged: true } }),
            prisma.clientComputeAsset.count({ where: { ...where, flagged: true } }),
            prisma.softwareAsset.count({ where: { ...where, flagged: true } }),
            prisma.cyberControl.count({ where: { ...where, flagged: true } }),
            prisma.migrationReadinessItem.count({ where: { ...where, flagged: true } }),
            prisma.project.count({ where }),
            prisma.cyberAssessmentAnswer.count({ where }),
            prisma.serviceAssessmentAnswer.count({ where }),
          ]);
          return {
            id: child.id,
            name: child.name,
            assets: dataInfra + network + clientCompute + software + cyber + migration,
            flagged: flaggedDataInfra + flaggedNetwork + flaggedClientCompute + flaggedSoftware + flaggedCyber + flaggedMigration,
            projects,
            assessments: cyberAnswers + serviceAnswers,
          };
        }),
      );
      return <ParentAccountDashboard parentName={parent.name} children={children} />;
    }

    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">Welcome to Project Alignment</h1>
        <p className="text-muted-foreground max-w-md">Add a parent and its clients to begin.</p>
        <Button render={<Link href="/clients" />}>Manage accounts</Button>
      </div>
    );
  }

  // "All sites" (site === null) gives the parent company's master/aggregate
  // dashboard for free, since every asset carries the same clientId
  // regardless of which site it was audited under - only a specific site
  // selection narrows things down with an additional siteId filter.
  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  const sites = client.isMultiSite ? await getSitesForClient(client.id) : [];
  const isAggregateView = client.isMultiSite && !site;
  const siteId = site?.id ?? null;
  const scopeId = site?.id ?? client.id;
  const dashboardName = site ? `${client.name} — ${site.name}` : client.name;
  const clientProfile = await prisma.client.findUnique({
    where: { id: client.id },
    select: {
      contact: true,
      contactEmail: true,
      contactPhone: true,
      address: true,
      userCount: true,
      mailboxCount: true,
      staffCount: true,
      studentCount: true,
      deviceCount: true,
      totalLocalDataTb: true,
      accountManager: { select: { name: true } },
    },
  });
  const siteProfile = site
    ? await prisma.site.findUnique({
        where: { id: site.id },
        select: {
          contact: true,
          contactEmail: true,
          contactPhone: true,
          address: true,
          staffCount: true,
          studentCount: true,
          deviceCount: true,
          totalLocalDataTb: true,
        },
      })
    : null;
  const profileLocalDataTb = isAggregateView
    ? sites.some((s) => s.totalLocalDataTb != null)
      ? sites.reduce((sum, s) => sum + (s.totalLocalDataTb ?? 0), 0)
      : null
    : siteProfile?.totalLocalDataTb ?? clientProfile?.totalLocalDataTb ?? null;

  const projectWhere = siteId ? { clientId: client.id, siteId } : { clientId: client.id };
  const [summary, flaggedItems, clientProjects, assetCostTotals, brilliantBasics, allAssetItems, acronisProject, microsoftProject, budgetReport, usedDataCapacityTb] =
    await Promise.all([
      getDashboardSummary(client.id, siteId),
      getFlaggedItemsWithAllocation(client.id, siteId),
      prisma.project.findMany({
        where: projectWhere,
        include: { site: true, tasks: true },
        orderBy: { createdAt: "desc" },
      }),
      getAssetCostTotals(client.id, siteId),
      getBrilliantBasics(client.id, siteId),
      getAllAssetItems(client.id, siteId),
      getAcronisProjectReport(client.id, siteId),
      getMicrosoftProjectReport(client.id, siteId),
      getBudgetReport(client.id, siteId),
      getUsedDataCapacityTb(client.id, siteId),
    ]);
  const totalLocalDataTb = usedDataCapacityTb ?? profileLocalDataTb;

  const strategyWhere = siteId ? { clientId: client.id, siteId } : { clientId: client.id };
  const [strategyNetworkAssets, strategyDataInfraAssets, strategyClientComputeAssets] =
    await Promise.all([
      prisma.networkAsset.findMany({
        where: strategyWhere,
        select: { assetType: true, name: true, manufacturer: true, model: true, firmwareVersion: true, wifiStandard: true, currentQuantity: true },
      }),
      prisma.dataInfraAsset.findMany({
        where: strategyWhere,
        select: { serverName: true, physicalVirtual: true, manufacturer: true, model: true, roleWorkload: true, sourceSection: true, currentQuantity: true },
      }),
      prisma.clientComputeAsset.findMany({
        where: strategyWhere,
        select: { deviceCategory: true, operatingSystem: true, warrantyStatus: true, quantity: true },
      }),
    ]);

  const inventoryBreakdownGroups = buildInventoryBreakdownGroups(
    strategyDataInfraAssets,
    strategyNetworkAssets,
    strategyClientComputeAssets
  );

  // For a multi-site client's aggregate ("all sites") view, there's no
  // single shared questionnaire answered under the parent client - each
  // site answers its own copy independently (scopeId = siteId), same as the
  // /assessments/cyber page's per-site rollup. Sum each site's own score
  // into an estate-wide total rather than looking up scopeId = client.id,
  // which would never match any answer and always show 0%/"Very Poor".
  let cyberAnswers: { questionKey: string; score: number | null }[] = [];
  let cyberScore;
  if (isAggregateView) {
    const perSiteAnswers = await Promise.all(
      sites.map((s) =>
        prisma.cyberAssessmentAnswer.findMany({
          where: { scopeId: s.id },
          select: { questionKey: true, score: true },
        })
      )
    );
    cyberAnswers = perSiteAnswers.flat();
    const perSiteScores = perSiteAnswers.map((answers) =>
      computeQuestionnaireScore(Object.fromEntries(answers.map((a) => [a.questionKey, a.score])))
    );
    cyberScore =
      perSiteScores.length > 0
        ? aggregateQuestionnaireScores(perSiteScores)
        : computeQuestionnaireScore({});
  } else {
    cyberAnswers = await prisma.cyberAssessmentAnswer.findMany({
      where: { scopeId },
      select: { questionKey: true, score: true },
    });
    cyberScore = computeQuestionnaireScore(
      Object.fromEntries(cyberAnswers.map((a) => [a.questionKey, a.score]))
    );
  }
  const liveProjects = clientProjects
    .filter((p) => p.status === "ACTIVE" || p.status === "PLANNED")
    .map((p) => ({
      id: p.id,
      name: p.name,
      status: p.status,
      priority: p.priority,
      startDate: p.startDate ? p.startDate.toISOString() : null,
      endDate: p.endDate ? p.endDate.toISOString() : null,
      siteName: p.site?.name ?? null,
      taskCount: p.tasks.length,
      doneCount: p.tasks.filter((t) => t.status === "DONE").length,
    }));
    const migrationReportItems = allAssetItems.filter((item) => item.category === "migration");
    const backupDrStatuses = await getBackupDrStatuses(client.id, siteId, scopeId);
  const cyberEssentialsReadiness = isAggregateView
    ? null
    : await getCyberEssentialsReadiness(client.id, siteId, scopeId, dashboardName, brilliantBasics);
  const migrationSummary = summary.find((item) => item.slug === "migration");
  const migrationPlatformSummary = {
    microsoft: {
      total: migrationReportItems.filter((item) => detectMigrationPlatform(item.sourcePlatform) === "microsoft").length,
      flagged: migrationReportItems.filter((item) => detectMigrationPlatform(item.sourcePlatform) === "microsoft" && item.reasons.length > 0).length,
    },
    google: {
      total: migrationReportItems.filter((item) => detectMigrationPlatform(item.sourcePlatform) === "google").length,
      flagged: migrationReportItems.filter((item) => detectMigrationPlatform(item.sourcePlatform) === "google" && item.reasons.length > 0).length,
    },
    other: {
      total: migrationReportItems.filter((item) => detectMigrationPlatform(item.sourcePlatform) === "other").length,
      flagged: migrationReportItems.filter((item) => detectMigrationPlatform(item.sourcePlatform) === "other" && item.reasons.length > 0).length,
    },
  };
  const dashboardSummaryCards: Array<{
    key: string;
    label: string;
    total: number;
    flagged: number;
    href: string;
    countLabel?: string;
    footerLabel?: string;
  }> = summary.flatMap((item) => {
    if (item.slug !== "migration") {
      return [{ ...item, key: item.slug, href: `/assets/${item.slug}` }];
    }
    const split = [
      {
        ...item,
        key: "migration-microsoft",
        label: "Microsoft Migration Readiness",
        total: migrationPlatformSummary.microsoft.total,
        flagged: migrationPlatformSummary.microsoft.flagged,
        href: "/assets/migration?platform=microsoft",
      },
      {
        ...item,
        key: "migration-google",
        label: "Google Migration Readiness",
        total: migrationPlatformSummary.google.total,
        flagged: migrationPlatformSummary.google.flagged,
        href: "/assets/migration?platform=google",
      },
    ];
    if (migrationPlatformSummary.other.total > 0) {
      split.push({
        ...item,
        key: "migration-other",
        label: "Other Migration Readiness",
        total: migrationPlatformSummary.other.total,
        flagged: migrationPlatformSummary.other.flagged,
        href: "/assets/migration?platform=other",
      });
    }
    if (!migrationSummary || migrationSummary.total === 0) {
      return split;
    }
    return split;
  });
  const clientComputeSummary = summary.find((item) => item.slug === "client-compute");
  const unmanagedDeviceCount = allAssetItems.filter(
    (item) => item.category === "client-compute" && isUnmanagedDeviceCategory(item.title)
  ).length;
  const dashboardAlertCards = unmanagedDeviceCount > 0 && clientComputeSummary
    ? [
        {
          key: "client-compute-unmanaged",
          label: "Unmanaged Devices",
          total: clientComputeSummary.total,
          flagged: unmanagedDeviceCount,
          href: "/assets/client-compute?view=unmanaged",
          countLabel: "devices",
          footerLabel: `${unmanagedDeviceCount} unmanaged client compute device${unmanagedDeviceCount === 1 ? "" : "s"} recorded`,
        },
      ]
    : [];
  const sitePortfolioSummaries = isAggregateView
    ? await Promise.all(
        sites.map(async (s) => {
          const [siteSummary, siteProjectCount, siteBasics, siteAssets, siteNetworkAssets, siteDataInfraAssets, siteBackupDr, siteMigrationHeadlines, siteBudget, siteUsedDataCapacityTb] = await Promise.all([
            getDashboardSummary(client.id, s.id),
            prisma.project.count({ where: { clientId: client.id, siteId: s.id } }),
            getBrilliantBasics(client.id, s.id),
            getAllAssetItems(client.id, s.id),
            prisma.networkAsset.findMany({
              where: { clientId: client.id, siteId: s.id },
              select: { assetType: true, name: true, manufacturer: true, model: true, firmwareVersion: true, wifiStandard: true, endOfSupport: true, endOfServiceLife: true, warrantyExpiry: true, flagged: true, flagReasons: true, warnReasons: true, currentQuantity: true },
            }),
            prisma.dataInfraAsset.findMany({
              where: { clientId: client.id, siteId: s.id },
              select: { osHypervisor: true, endOfSupport: true, endOfServiceLife: true, warrantyExpiry: true, flagged: true, flagReasons: true, warnReasons: true, currentQuantity: true },
            }),
            getBackupDrStatuses(client.id, s.id, s.id),
            getMigrationReadinessHeadlines(client.id, s.id, s.id),
            getBudgetReport(client.id, s.id),
            getUsedDataCapacityTb(client.id, s.id),
          ]);
          const siteReadiness = await getCyberEssentialsReadiness(client.id, s.id, s.id, s.name, siteBasics);
          const bySlug = new Map(siteSummary.map((item) => [item.slug, item]));
          const cyberItems = siteAssets.filter((item) => item.category === "cyber");
          const vctoRemediationCount = siteReadiness.blockers.filter((item) => item.source === "VCTO Questionnaire").length;
          const dataInfraPriorityCount = siteDataInfraAssets.filter(
            (item) =>
              dataInfraEndOfLifeOsReason(item.osHypervisor) ||
              item.flagReasons?.toLowerCase().includes("end of support") ||
              item.flagReasons?.toLowerCase().includes("service life") ||
              item.warnReasons?.toLowerCase().includes("end of support") ||
              item.warnReasons?.toLowerCase().includes("service life")
          ).length;
          const networkPriorityCount = siteNetworkAssets.filter((item) => {
            const reasons = `${item.flagReasons ?? ""} ${item.warnReasons ?? ""}`.toLowerCase();
            return item.flagged || reasons.includes("end of support") || reasons.includes("service life") || assessNetworkCapability(item).status !== "meets-requirement";
          }).length;
          const siteNetworkFindings = analyzeNetworkStrategy(siteNetworkAssets);
          const criticalMigrationHeadlines = siteMigrationHeadlines.filter(
            (headline) =>
              (headline.isManual || headline.id === "redundant-internet" || headline.id === "cloud-backup") &&
              (headline.status === "fail" || headline.status === "unknown" || headline.status === "partial")
          );
          const hardwarePriorityItems = siteAssets
            .filter((item) =>
              (item.category === "data-infra" || item.category === "network" || item.category === "client-compute") &&
              item.reasons.length > 0
            )
            .slice(0, 8)
            .map((item) => `${ASSET_CATEGORIES[item.category].label}: ${item.title}`);
          const priorityControls = cyberItems
            .sort((a, b) => {
              const score = (item: typeof a) =>
                (item.reasons.length > 0 ? 8 : 0) +
                (item.implemented === false ? 4 : 0) +
                (item.implemented === null ? 2 : 0) +
                (item.riskRating === "CRITICAL" ? 2 : item.riskRating === "HIGH" ? 1 : 0);
              return score(b) - score(a);
            })
            .map((item) => `${item.title}: ${item.reasons.join("; ") || item.warnings.join("; ") || item.status?.replace(/_/g, " ") || "Recorded"}`);
          const nonMigrationSummary = siteSummary.filter((item) => item.slug !== "migration");
          return {
            siteId: s.id,
            siteName: s.name,
            auditDate: s.auditDate ? s.auditDate.toISOString().slice(0, 10) : null,
            auditor: s.auditor ?? null,
            address: s.address ?? null,
            auditAssetCount: siteSummary.reduce((sum, item) => sum + item.total, 0),
            totalAssets: nonMigrationSummary.reduce((sum, item) => sum + item.total, 0),
            flaggedCount: nonMigrationSummary.reduce((sum, item) => sum + item.flagged, 0),
            projectCount: siteProjectCount,
            reportRollup: {
              siteId: s.id,
              siteName: s.name,
              auditDate: s.auditDate ? s.auditDate.toISOString().slice(0, 10) : null,
              hardware: {
                dataInfraTotal: bySlug.get("data-infra")?.total ?? 0,
                dataInfraFlagged: bySlug.get("data-infra")?.flagged ?? 0,
                networkTotal: bySlug.get("network")?.total ?? 0,
                networkFlagged: bySlug.get("network")?.flagged ?? 0,
                clientComputeTotal: bySlug.get("client-compute")?.total ?? 0,
                clientComputeFlagged: bySlug.get("client-compute")?.flagged ?? 0,
              },
              cyber: {
                totalControls: cyberItems.length,
                flaggedControls: cyberItems.filter((item) => item.reasons.length > 0).length,
                notInstalledControls: cyberItems.filter((item) => item.implemented === false).length,
                partialOrUnknownControls: cyberItems.filter((item) => item.implemented === null).length,
                highOrCriticalControls: cyberItems.filter((item) => item.riskRating === "HIGH" || item.riskRating === "CRITICAL").length,
                priorityControls,
              },
              cyberEssentials: {
                dataInfrastructureRemediation: dataInfraPriorityCount,
                networkInfrastructureRemediation: networkPriorityCount,
                cyberControlRemediation: cyberItems.filter((item) => item.reasons.length > 0 || item.implemented !== true).length,
                vctoQuestionnaireRemediation: vctoRemediationCount,
                totalRemediation:
                  dataInfraPriorityCount +
                  networkPriorityCount +
                  cyberItems.filter((item) => item.reasons.length > 0 || item.implemented !== true).length +
                  vctoRemediationCount,
              },
              brilliantBasics: siteBasics.map((basic) => ({
                key: basic.key,
                label: basic.label,
                found: basic.found,
                installed: basic.installed,
                implementation: basic.implementation,
                controlArea: basic.controlArea,
                solutionSupplier: basic.solutionSupplier,
                coverage: basic.coverage,
              })),
              backupDr: siteBackupDr,
              totalDataToBackUpTb: siteUsedDataCapacityTb,
              migrationCriticals: criticalMigrationHeadlines.map((headline) => ({
                title: headline.title,
                status: headline.status,
                action: headline.action,
              })),
              networkReadiness: {
                wifiAccessPoints: siteNetworkFindings.totalAPs,
                wifi7ReplacementCount: siteNetworkFindings.nonWifi7APs,
                wifi7PossibleUpgradeCount: siteNetworkFindings.possibleWifi7UpgradeAPs,
              },
              budget: {
                hardwareReplacement: siteBudget.oneOffLines.reduce((sum, line) => sum + line.total, 0),
                cyberControlsMonthly: siteBudget.monthlyLines
                  .filter((line) => line.section === "Cyber controls")
                  .reduce((sum, line) => sum + line.total, 0),
                acronisMonthly: siteBudget.monthlyLines
                  .filter((line) => line.product.toLowerCase().includes("acronis"))
                  .reduce((sum, line) => sum + line.total, 0),
                microsoftMonthly: siteBudget.monthlyLines
                  .filter((line) => line.product.toLowerCase().includes("microsoft"))
                  .reduce((sum, line) => sum + line.total, 0),
              },
              hardwarePriorityItems,
            } satisfies ReportSiteRollup,
          };
        })
      )
    : [];
  const siteReportRollups = sitePortfolioSummaries.map((summary) => summary.reportRollup);
  const siteBackupDrStatuses = siteReportRollups
    .filter((site) => site.backupDr && site.backupDr.length > 0)
    .map((site) => ({
      siteId: site.siteId,
      siteName: site.siteName,
      backupDr: site.backupDr ?? [],
      totalDataToBackUpTb: site.totalDataToBackUpTb,
    }));
  const roadmapProjects = clientProjects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    priority: p.priority,
    clientName: client.name,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    endDate: p.endDate ? p.endDate.toISOString() : null,
    taskCount: p.tasks.length,
    doneCount: p.tasks.filter((t) => t.status === "DONE").length,
  }));

  const totalFlagged = summary.reduce((sum, s) => sum + s.flagged, 0);
  const totalItems = summary.reduce((sum, s) => sum + s.total, 0);
  const microsoftLicensedCyberItems = flaggedItems.filter((i) => i.category === "cyber" && i.usesExistingMicrosoftLicensing);
  const unassigned = flaggedItems.filter((i) => !i.project && !i.usesExistingMicrosoftLicensing);
  const assigned = flaggedItems.filter((i) => i.project && !i.usesExistingMicrosoftLicensing);
  const hasMigrationItems = flaggedItems.some((i) => i.category === "migration");
  const activeProjectCount = clientProjects.filter(
    (p) => p.status === "ACTIVE" || p.status === "PLANNED"
  ).length;
  const scopedProjectCount = clientProjects.filter((p) => (siteId ? p.siteId === siteId : p.siteId === null)).length;
  const summaryBySlug = new Map(summary.map((item) => [item.slug, item]));
  const moduleCards = [
    {
      href: "/core-asset-inventory",
      title: "Core Asset Inventory",
      description: "Open the full asset estate view across data infrastructure, network, client compute, software, and cyber controls.",
      meta: `${totalItems.toLocaleString("en-GB")} inventory items · ${totalFlagged.toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/assets/data-infra",
      title: "Data Infrastructure",
      description: "Servers, hosts, hypervisors, warranty status, support lifecycle, and replacement evidence.",
      meta: `${(summaryBySlug.get("data-infra")?.total ?? 0).toLocaleString("en-GB")} items · ${(summaryBySlug.get("data-infra")?.flagged ?? 0).toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/assets/network",
      title: "Network Infrastructure",
      description: "Switches, firewalls, Wi-Fi access points, firmware, PoE, port counts, and lifecycle status.",
      meta: `${(summaryBySlug.get("network")?.total ?? 0).toLocaleString("en-GB")} items · ${(summaryBySlug.get("network")?.flagged ?? 0).toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/assets/client-compute",
      title: "Client Compute",
      description: "Endpoint categories, operating systems, departments, quantities, warranty position, and replacement priority.",
      meta: `${(summaryBySlug.get("client-compute")?.total ?? 0).toLocaleString("en-GB")} items · ${(summaryBySlug.get("client-compute")?.flagged ?? 0).toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/assets/software",
      title: "Software",
      description: "Applications, suppliers, renewal dates, support status, data held, integrations, and software risks/actions.",
      meta: `${(summaryBySlug.get("software")?.total ?? 0).toLocaleString("en-GB")} systems · ${(summaryBySlug.get("software")?.flagged ?? 0).toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/assets/cyber",
      title: "Cyber Controls",
      description: "Installed controls, suppliers, coverage, MFA, review dates, risk ratings, evidence, and actions required.",
      meta: `${(summaryBySlug.get("cyber")?.total ?? 0).toLocaleString("en-GB")} controls · ${(summaryBySlug.get("cyber")?.flagged ?? 0).toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/best-practice-cyber-compliance",
      title: "Best Practice and Cyber Compliance",
      description: "Open the compliance overview for VCTO answers, Cyber Essentials readiness, CIS/CE+ alignment, Brilliant Basics, and Backup & DR.",
      meta: `${cyberScore.answeredCount.toLocaleString("en-GB")} VCTO answers · ${cyberEssentialsReadiness ? `${cyberEssentialsReadiness.blockers.length.toLocaleString("en-GB")} CE blockers` : "select a site for CE readiness"}`,
    },
    {
      href: "/assessments/cyber",
      title: "VCTO Questionnaire",
      description: "Maintain the questionnaire evidence that drives best-practice scoring and Cyber Essentials readiness.",
      meta: `${cyberScore.percentage}% maturity · ${cyberScore.answeredCount.toLocaleString("en-GB")} answered`,
    },
    {
      href: "/cyber-essentials-readiness",
      title: "Cyber Essentials Readiness Report",
      description: "Review mapped Cyber Essentials and Cyber Essentials Plus readiness from VCTO evidence and audit conflicts.",
      meta: cyberEssentialsReadiness
        ? `${cyberEssentialsReadiness.passingItems.length.toLocaleString("en-GB")} passing · ${cyberEssentialsReadiness.blockers.length.toLocaleString("en-GB")} blockers`
        : "Available once a site is selected",
    },
    {
      href: "/strategic-planning",
      title: "Strategic Planning",
      description: "Open the planning overview for projects, budgets, roadmap, and priority delivery workstreams.",
      meta: `${clientProjects.length.toLocaleString("en-GB")} projects · ${activeProjectCount.toLocaleString("en-GB")} active/planned`,
    },
    {
      href: "/projects",
      title: "Projects",
      description: "Manage remediation projects, Kanban task status, priorities, timelines, notes, and project exports.",
      meta: `${clientProjects.length.toLocaleString("en-GB")} projects · ${clientProjects.reduce((sum, project) => sum + project.tasks.length, 0).toLocaleString("en-GB")} tasks`,
    },
    {
      href: "/budget-report",
      title: "Flagged Items Budget",
      description: "Review budget estimates and costed remediation lines generated from flagged audit findings.",
      meta: `${money.format(budgetReport.totals.oneOff)} one-off · ${money.format(budgetReport.totals.monthly)}/mo`,
    },
    {
      href: "/roadmap",
      title: "Roadmap",
      description: "View active and planned project workstreams across the client delivery timeline.",
      meta: `${roadmapProjects.length.toLocaleString("en-GB")} roadmap projects`,
    },
    {
      href: "/unleashed-specific",
      title: "Unleashed Specific",
      description: "Open the Unleashed solution view for Project Acronis and Project Microsoft workstreams.",
      meta: `${acronisProject.totals.mappedControls.toLocaleString("en-GB")} Acronis mappings · ${microsoftProject.totals.evidenceCount.toLocaleString("en-GB")} Microsoft evidence items`,
    },
    {
      href: "/project-acronis",
      title: "Project Acronis",
      description: "Acronis-focused pricing for cyber controls, backup, disaster recovery, awareness, MDR, and related service lines.",
      meta: `${acronisProject.totals.mappedControls.toLocaleString("en-GB")}/${acronisProject.lines.length.toLocaleString("en-GB")} controls mapped · ${money.format(acronisProject.totals.monthly)}/mo`,
    },
    {
      href: "/project-microsoft",
      title: "Project Microsoft",
      description: "Microsoft A3/A5-aligned remediation for identity, endpoint, DLP, email security, hardening, BYOD, and app protection.",
      meta: `${microsoftProject.totals.evidenceCount.toLocaleString("en-GB")} mapped evidence items · ${microsoftProject.otherItems.length.toLocaleString("en-GB")} other items`,
    },
    {
      href: "/bespoke-edge-case",
      title: "Bespoke / Edge Case",
      description: "Open bespoke readiness views for migrations, unusual platforms, blockers, required evidence, and manual findings.",
      meta: `${(summaryBySlug.get("migration")?.total ?? 0).toLocaleString("en-GB")} migration checks · ${(summaryBySlug.get("migration")?.flagged ?? 0).toLocaleString("en-GB")} flagged`,
    },
    {
      href: "/assets/migration",
      title: "Migration Readiness",
      description: "Review Microsoft, Google, and other migration readiness checks, evidence requirements, owners, and target dates.",
      meta: `${migrationPlatformSummary.microsoft.total.toLocaleString("en-GB")} Microsoft · ${migrationPlatformSummary.google.total.toLocaleString("en-GB")} Google · ${migrationPlatformSummary.other.total.toLocaleString("en-GB")} other`,
    },
  ];
  const unassignedByCategory = ASSET_CATEGORY_SLUGS.map((slug) => ({
    slug,
    label: ASSET_CATEGORIES[slug].label,
    items: unassigned.filter((i) => i.category === slug),
  })).filter((g) => g.items.length > 0);
  const assignedByCategory = ASSET_CATEGORY_SLUGS.map((slug) => ({
    slug,
    label: ASSET_CATEGORIES[slug].label,
    items: assigned.filter((i) => i.category === slug),
  })).filter((g) => g.items.length > 0);

  const assetInvestmentTotal = assetCostTotals.assetsWithCostData > 0
    ? assetCostTotals.hardwareCost + assetCostTotals.softwareCost
    : null;
  const useLargeEstateSummary = totalItems > 2500 || flaggedItems.length > 1000;

  if (useLargeEstateSummary) {
    return (
      <div className="space-y-6">
        <div className="rounded-3xl border bg-card p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">{dashboardName}</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Dashboard summary</h1>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-muted-foreground">
            This is a large estate, so the dashboard shows high-level counts and drilldowns instead of rendering every flagged row at once.
            Open the asset tabs for full item-level review and project assignment.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-background/70 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Assets tracked</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{totalItems.toLocaleString("en-GB")}</p>
            </div>
            <div className="rounded-2xl border bg-background/70 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Flagged for action</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-amber-600">{totalFlagged.toLocaleString("en-GB")}</p>
            </div>
            <div className="rounded-2xl border bg-background/70 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Active projects</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{activeProjectCount.toLocaleString("en-GB")}</p>
            </div>
            <div className="rounded-2xl border bg-background/70 p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Cyber maturity</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {cyberScore.answeredCount > 0 ? `${cyberScore.percentage}%` : "—"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[...dashboardSummaryCards, ...dashboardAlertCards].map((s) => (
            <CategorySummaryCard
              key={s.key}
              label={s.label}
              total={s.total}
              flagged={s.flagged}
              href={s.href}
              countLabel={s.countLabel}
              footerLabel={s.footerLabel}
            />
          ))}
        </div>

        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold">Dashboard sections</h2>
            <p className="text-xs text-muted-foreground">
              Open the dedicated sections for full item lists, reports, roadmap, projects, and migration checks.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {moduleCards.map((card) => (
              <DashboardLinkCard key={card.href} {...card} />
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DashboardHero
        key={`${client.id}:${site?.id ?? "aggregate"}`}
        clientId={client.id}
        siteId={site?.id ?? null}
        clientName={dashboardName}
        totalAssets={totalItems}
        totalFlagged={totalFlagged}
        activeProjectCount={activeProjectCount}
        cyberPercentage={cyberScore.answeredCount > 0 ? cyberScore.percentage : null}
        assetInvestment={assetInvestmentTotal}
        userCount={clientProfile?.userCount ?? null}
        mailboxCount={clientProfile?.mailboxCount ?? null}
        staffCount={siteProfile?.staffCount ?? clientProfile?.staffCount ?? null}
        studentCount={siteProfile?.studentCount ?? clientProfile?.studentCount ?? null}
        deviceCount={siteProfile?.deviceCount ?? clientProfile?.deviceCount ?? null}
        totalLocalDataTb={totalLocalDataTb}
        isSiteView={!!site}
        isAggregateView={isAggregateView}
        mainContact={siteProfile?.contact ?? clientProfile?.contact ?? null}
        contactEmail={siteProfile?.contactEmail ?? clientProfile?.contactEmail ?? null}
        contactPhone={siteProfile?.contactPhone ?? clientProfile?.contactPhone ?? null}
        address={siteProfile?.address ?? clientProfile?.address ?? null}
        accountManagerName={clientProfile?.accountManager?.name ?? null}
      />

      <div className="flex flex-wrap justify-end gap-2">
        <GenerateRecommendedProjectsButton
          clientId={client.id}
          siteId={site?.id ?? null}
          existingProjectCount={scopedProjectCount}
        />
        <ImportDialog
          clientId={client.id}
          siteId={site?.id ?? null}
          availableSites={sites.map((s) => ({
            id: s.id,
            name: s.name,
            assetCount: sitePortfolioSummaries.find((summary) => summary.siteId === s.id)?.auditAssetCount ?? 0,
          }))}
          existingAssetCount={totalItems}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AssetOverviewCard categories={summary.map((s) => ({ slug: s.slug, label: s.label, total: s.total }))} />
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h2 className="text-sm font-medium mb-1">Estate composition</h2>
          <AssetCompositionChart categories={summary.map((s) => ({ slug: s.slug, label: s.label, total: s.total }))} />
        </div>
      </div>

      <InventoryBreakdownCard groups={inventoryBreakdownGroups} />

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[...dashboardSummaryCards, ...dashboardAlertCards].map((s) => (
          <CategorySummaryCard
            key={s.key}
            label={s.label}
            total={s.total}
            flagged={s.flagged}
            href={s.href}
            countLabel={s.countLabel}
            footerLabel={s.footerLabel}
          />
        ))}
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Main dashboard sections</h2>
          <p className="text-xs text-muted-foreground">
            Quick access to each client dashboard area from the left navigation, with a live summary for the selected scope.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {moduleCards.map((card) => (
            <DashboardLinkCard key={card.href} {...card} />
          ))}
        </div>
      </section>

      <BrilliantBasicsCard basics={brilliantBasics} siteBasics={siteReportRollups} />

      <BackupDrCard
        statuses={backupDrStatuses}
        siteStatuses={siteBackupDrStatuses}
        totalDataToBackUpTb={usedDataCapacityTb}
      />

      <CyberScoreCard score={cyberScore} />

      <CyberEssentialsReadinessCard readiness={cyberEssentialsReadiness} aggregateView={isAggregateView} />

      <AcronisProjectCard
        mappedControls={acronisProject.totals.mappedControls}
        totalControls={acronisProject.lines.length}
        monthlyTotal={acronisProject.totals.monthly}
      />

      <LiveProjectsCard projects={liveProjects} />

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium">Roadmap — high level</h2>
          <Link href="/roadmap" className="text-xs text-primary hover:underline">
            Open full roadmap →
          </Link>
        </div>
        <RoadmapTimeline projects={roadmapProjects} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="text-sm font-medium mb-2">Flagged items by category</h2>
        <DashboardChart data={dashboardSummaryCards.map((s) => ({ label: s.label, total: s.total, flagged: s.flagged }))} />
      </div>

      <AssetInvestmentSummary totals={assetCostTotals} />

      {hasMigrationItems && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-100">
          <span className="font-medium">Analysis / Remediation</span> means that after the audit, the technical engineer has requested further review and flagged that remediation may be required.
        </div>
      )}

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" /> Flagged items not assigned to a project
          </h2>
          <Badge variant="secondary">{unassigned.length}</Badge>
        </div>
        {unassignedByCategory.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No outstanding flagged items are unassigned.
          </p>
        ) : (
          <div className="space-y-3">
            {unassignedByCategory.map((group, i) => (
              <FlaggedCategoryGroup key={group.slug} label={group.label} count={group.items.length} defaultOpen={i === 0}>
                {group.items.slice(0, DASHBOARD_FLAGGED_PREVIEW_LIMIT).map((item) => (
                  <div key={`${item.category}-${item.id}`} className="py-2 px-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/assets/${item.category}`} className="hover:underline">
                        <span className="font-medium truncate">{item.title}</span>
                      </Link>
                      {renderFlaggedItemDetails(item)}
                    </div>
                    <Link
                      href={`/assets/${item.category}`}
                      className="text-xs shrink-0 rounded-md border px-2 py-1 hover:bg-accent"
                    >
                      Open
                    </Link>
                  </div>
                ))}
                {group.items.length > DASHBOARD_FLAGGED_PREVIEW_LIMIT ? (
                  <div className="px-2 py-3 text-xs text-muted-foreground">
                    Showing {DASHBOARD_FLAGGED_PREVIEW_LIMIT.toLocaleString("en-GB")} of{" "}
                    {group.items.length.toLocaleString("en-GB")} {group.label.toLowerCase()} findings.{" "}
                    <Link href={`/assets/${group.slug}`} className="font-medium text-primary hover:underline">
                      Open the asset tab for the full list.
                    </Link>
                  </div>
                ) : null}
              </FlaggedCategoryGroup>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-500" /> Flagged items assigned to a project
          </h2>
          <Badge variant="secondary">{assigned.length}</Badge>
        </div>
        {assigned.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No flagged items have been added to a project yet.
          </p>
        ) : (
          <div className="space-y-3">
            {assignedByCategory.map((group, i) => (
              <FlaggedCategoryGroup key={group.slug} label={group.label} count={group.items.length} defaultOpen={i === 0}>
                {group.items.slice(0, DASHBOARD_FLAGGED_PREVIEW_LIMIT).map((item) => (
                  <div key={`${item.category}-${item.id}`} className="py-2 px-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-medium truncate">{item.title}</span>
                      {renderFlaggedItemDetails(item)}
                    </div>
                    {item.project && (
                      <Link
                        href={`/projects/${item.project.projectId}`}
                        className="text-xs shrink-0 rounded-md border px-2 py-1 hover:bg-accent"
                      >
                        {item.project.projectName}
                      </Link>
                    )}
                  </div>
                ))}
                {group.items.length > DASHBOARD_FLAGGED_PREVIEW_LIMIT ? (
                  <div className="px-2 py-3 text-xs text-muted-foreground">
                    Showing {DASHBOARD_FLAGGED_PREVIEW_LIMIT.toLocaleString("en-GB")} of{" "}
                    {group.items.length.toLocaleString("en-GB")} assigned {group.label.toLowerCase()} findings.{" "}
                    <Link href={`/assets/${group.slug}`} className="font-medium text-primary hover:underline">
                      Open the asset tab for the full list.
                    </Link>
                  </div>
                ) : null}
              </FlaggedCategoryGroup>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="size-4 text-blue-500" /> Cyber items using existing Microsoft licensing
          </h2>
          <Badge variant="secondary">{microsoftLicensedCyberItems.length}</Badge>
        </div>
        {microsoftLicensedCyberItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No Cyber Control findings have been marked for remediation using incumbent Microsoft licensing yet.
          </p>
        ) : (
          <div className="divide-y rounded-md border">
            {microsoftLicensedCyberItems.slice(0, DASHBOARD_FLAGGED_PREVIEW_LIMIT).map((item) => (
              <div key={`${item.category}-${item.id}`} className="py-2 px-3">
                <Link href={`/assets/${item.category}`} className="font-medium hover:underline">
                  {item.title}
                </Link>
                {renderFlaggedItemDetails(item)}
              </div>
            ))}
            {microsoftLicensedCyberItems.length > DASHBOARD_FLAGGED_PREVIEW_LIMIT ? (
              <div className="px-3 py-3 text-xs text-muted-foreground">
                Showing {DASHBOARD_FLAGGED_PREVIEW_LIMIT.toLocaleString("en-GB")} of{" "}
                {microsoftLicensedCyberItems.length.toLocaleString("en-GB")} Microsoft-licensed cyber findings.{" "}
                <Link href="/assets/cyber" className="font-medium text-primary hover:underline">
                  Open Cyber Controls for the full list.
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
