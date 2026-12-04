import {
  CYBER_QUESTIONNAIRE,
  QUESTIONNAIRE_LEVEL_LABELS,
  QUESTIONNAIRE_SECTIONS,
} from "@/lib/cyber-questionnaire";
import { computeQuestionnaireScore, aggregateQuestionnaireScores } from "@/lib/cyber-score";
import { getAcronisProjectReport } from "@/lib/acronis-project";
import { getAllAssetItems, getAssetCostTotals, getBrilliantBasics, getDashboardSummary, getFlaggedItemsWithAllocation } from "@/lib/flagged-items";
import { getBudgetReport } from "@/lib/budget-report";
import { getUsedDataCapacityTb } from "@/lib/data-infra-capacity";
import { getBackupDrStatuses } from "@/lib/backup-dr";
import { getCyberEssentialsReadiness } from "@/lib/cyber-essentials-readiness";
import { getFocusedDashboardScope } from "@/lib/focused-dashboard-scope";
import { getMigrationReadinessHeadlines } from "@/lib/migration-readiness";
import { getMicrosoftProjectReport } from "@/lib/microsoft-project";
import { enrichProjectTaskSourceIdentity } from "@/lib/project-task-source-identity";
import { prisma } from "@/lib/prisma";
import {
  analyzeClientComputeStrategy,
  analyzeCyberStrategy,
  analyzeDataInfraStrategy,
  analyzeNetworkStrategy,
  analyzeSoftwareStrategy,
} from "@/lib/vcto-analysis";
import type { AssetCategorySlug } from "@/lib/asset-config";
import type { FullAuditReportProps } from "@/lib/full-audit-report-types";

export async function getFocusedReportData(summarySlugs?: AssetCategorySlug[]): Promise<FullAuditReportProps | null> {
  const scope = await getFocusedDashboardScope();
  if (!scope) return null;

  const projectWhere = scope.siteId ? { clientId: scope.client.id, siteId: scope.siteId } : { clientId: scope.client.id };
  const [
    rawSummary,
    flaggedItems,
    allAssetItems,
    assetCostTotals,
    brilliantBasics,
    backupDr,
    clientProjects,
    acronisProject,
    microsoftProject,
    budgetReport,
    totalDataToBackUpTb,
    migrationHeadlines,
    strategyNetworkAssets,
    strategyDataInfraAssets,
    strategyClientComputeAssets,
    strategyCyberControls,
    strategySoftwareAssets,
  ] = await Promise.all([
    getDashboardSummary(scope.client.id, scope.siteId),
    getFlaggedItemsWithAllocation(scope.client.id, scope.siteId),
    getAllAssetItems(scope.client.id, scope.siteId),
    getAssetCostTotals(scope.client.id, scope.siteId),
    getBrilliantBasics(scope.client.id, scope.siteId),
    getBackupDrStatuses(scope.client.id, scope.siteId, scope.scopeId),
    prisma.project.findMany({ where: projectWhere, include: { site: true, tasks: true }, orderBy: { createdAt: "desc" } }),
    getAcronisProjectReport(scope.client.id, scope.siteId),
    getMicrosoftProjectReport(scope.client.id, scope.siteId),
    getBudgetReport(scope.client.id, scope.siteId),
    getUsedDataCapacityTb(scope.client.id, scope.siteId),
    getMigrationReadinessHeadlines(scope.client.id, scope.siteId, scope.scopeId),
    prisma.networkAsset.findMany({ where: scope.where }),
    prisma.dataInfraAsset.findMany({ where: scope.where }),
    prisma.clientComputeAsset.findMany({ where: scope.where }),
    prisma.cyberControl.findMany({ where: scope.where }),
    prisma.softwareAsset.findMany({ where: scope.where }),
  ]);

  const summary = summarySlugs ? rawSummary.filter((item) => summarySlugs.includes(item.slug)) : rawSummary;
  const isAggregateView = scope.client.isMultiSite && !scope.site;
  const perSiteCyberAnswers = isAggregateView
    ? await Promise.all(
        (await prisma.site.findMany({ where: { clientId: scope.client.id }, select: { id: true } })).map((site) =>
          prisma.cyberAssessmentAnswer.findMany({
            where: { scopeId: site.id },
            select: { questionKey: true, score: true, notes: true },
          })
        )
      )
    : [];
  const cyberAnswers = isAggregateView
    ? perSiteCyberAnswers.flat()
    : await prisma.cyberAssessmentAnswer.findMany({
        where: { scopeId: scope.scopeId },
        select: { questionKey: true, score: true, notes: true },
      });
  const cyberScore = isAggregateView
    ? aggregateQuestionnaireScores(perSiteCyberAnswers.map((answers) => computeQuestionnaireScore(Object.fromEntries(answers.map((answer) => [answer.questionKey, answer.score])))))
    : computeQuestionnaireScore(Object.fromEntries(cyberAnswers.map((answer) => [answer.questionKey, answer.score])));
  const answerLookup = Object.fromEntries(
    isAggregateView ? [] : cyberAnswers.map((answer) => [answer.questionKey, answer]),
  );
  const questionnaireAnswers = CYBER_QUESTIONNAIRE.map((question) => {
    const answer = answerLookup[question.key];
    return {
      key: question.key,
      section:
        QUESTIONNAIRE_SECTIONS.find((section) => section.slug === question.section)?.label ??
        question.section,
      question: question.question,
      score: answer?.score ?? null,
      notes: answer?.notes ?? null,
      level: question.level,
      levelLabel: QUESTIONNAIRE_LEVEL_LABELS[question.level],
      frameworkRefs: question.frameworkRefs,
    };
  });
  const focusedSiteRollups = isAggregateView
    ? await Promise.all(
        (await prisma.site.findMany({ where: { clientId: scope.client.id }, select: { id: true, name: true, auditDate: true } })).map(async (site) => {
          const [siteBasics, siteBackupDr, siteDataToBackUpTb] = await Promise.all([
            getBrilliantBasics(scope.client.id, site.id),
            getBackupDrStatuses(scope.client.id, site.id, site.id),
            getUsedDataCapacityTb(scope.client.id, site.id),
          ]);
          return {
            siteId: site.id,
            siteName: site.name,
            auditDate: site.auditDate?.toISOString().slice(0, 10) ?? null,
            hardware: {
              dataInfraTotal: 0,
              dataInfraFlagged: 0,
              networkTotal: 0,
              networkFlagged: 0,
              clientComputeTotal: 0,
              clientComputeFlagged: 0,
            },
            cyber: {
              totalControls: 0,
              flaggedControls: 0,
              notInstalledControls: 0,
              partialOrUnknownControls: 0,
              highOrCriticalControls: 0,
              priorityControls: [],
            },
            brilliantBasics: siteBasics,
            backupDr: siteBackupDr,
            totalDataToBackUpTb: siteDataToBackUpTb,
            hardwarePriorityItems: [],
          };
        })
      )
    : [];

  const estateTotals = clientProjects.reduce(
    (acc, project) => {
      acc.additionalCapEx += project.capExCost ?? 0;
      acc.additionalMonthly += project.monthlyCost ?? 0;
      for (const task of project.tasks) {
        const oldQty = task.oldQuantity ?? 1;
        const newQty = task.newQuantity ?? 1;
        acc.oldHardware += (task.oldHardwareCost ?? 0) * oldQty;
        acc.oldSoftware += (task.oldSoftwareCost ?? 0) * oldQty;
        acc.oldSupport += (task.oldSupportCost ?? 0) * oldQty;
        acc.oldMonthly += (task.oldMonthlyCost ?? 0) * oldQty;
        acc.newHardware += (task.newHardwareCost ?? 0) * newQty;
        acc.newSoftware += (task.newSoftwareCost ?? 0) * newQty;
        acc.newSupport += (task.newSupportCost ?? 0) * newQty;
        acc.newMonthly += (task.newMonthlyCost ?? 0) * newQty;
      }
      return acc;
    },
    { oldHardware: 0, oldSoftware: 0, oldSupport: 0, oldMonthly: 0, newHardware: 0, newSoftware: 0, newSupport: 0, newMonthly: 0, additionalCapEx: 0, additionalMonthly: 0 }
  );

  const projects = await Promise.all(clientProjects.map(async (project) => {
    const totals = project.tasks.reduce(
      (acc, task) => {
        const oldQty = task.oldQuantity ?? 1;
        const newQty = task.newQuantity ?? 1;
        acc.oldCapEx += ((task.oldHardwareCost ?? 0) + (task.oldSoftwareCost ?? 0) + (task.oldSupportCost ?? 0)) * oldQty;
        acc.newCapEx += ((task.newHardwareCost ?? 0) + (task.newSoftwareCost ?? 0) + (task.newSupportCost ?? 0)) * newQty;
        acc.oldMonthly += (task.oldMonthlyCost ?? 0) * oldQty;
        acc.newMonthly += (task.newMonthlyCost ?? 0) * newQty;
        return acc;
      },
      { oldCapEx: 0, newCapEx: 0, oldMonthly: 0, newMonthly: 0 }
    );
    const tasks = await Promise.all(
      project.tasks
        .sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime())
        .map((task) =>
          enrichProjectTaskSourceIdentity({
            title: task.title,
            description: task.description,
            status: task.status,
            sourceCategory: task.sourceCategory,
            sourceItemId: task.sourceItemId,
            oldHardwareCost: task.oldHardwareCost,
            oldSoftwareCost: task.oldSoftwareCost,
            oldSupportCost: task.oldSupportCost,
            oldMonthlyCost: task.oldMonthlyCost,
            oldQuantity: task.oldQuantity,
            newHardwareCost: task.newHardwareCost,
            newSoftwareCost: task.newSoftwareCost,
            newSupportCost: task.newSupportCost,
            newMonthlyCost: task.newMonthlyCost,
            newQuantity: task.newQuantity,
          })
        )
    );

    return {
      id: project.id,
      name: project.name,
      description: project.description,
      status: project.status,
      priority: project.priority,
      startDate: project.startDate?.toISOString() ?? null,
      endDate: project.endDate?.toISOString() ?? null,
      taskCount: project.tasks.length,
      doneCount: project.tasks.filter((task) => task.status === "DONE").length,
      tasks,
      oldCapEx: totals.oldCapEx,
      newCapEx: totals.newCapEx + (project.capExCost ?? 0),
      oldMonthly: totals.oldMonthly,
      newMonthly: totals.newMonthly + (project.monthlyCost ?? 0),
    };
  }));

  return {
    clientName: scope.client.name,
    siteName: scope.site?.name ?? null,
    auditor: scope.site?.auditor ?? scope.client.auditor,
    auditDate: scope.site?.auditDate?.toISOString() ?? scope.client.auditDate?.toISOString() ?? null,
    summary,
    flaggedItems: summarySlugs ? flaggedItems.filter((item) => summarySlugs.includes(item.category)) : flaggedItems,
    allAssetItems: summarySlugs ? allAssetItems.filter((item) => summarySlugs.includes(item.category)) : allAssetItems,
    assetInvestmentTotal: assetCostTotals.assetsWithCostData > 0 ? assetCostTotals.hardwareCost + assetCostTotals.softwareCost : null,
    monthlyRunningCost: assetCostTotals.monthlyCost,
    cyberScore,
    questionnaireAnswers,
    brilliantBasics,
    backupDr,
    totalDataToBackUpTb,
    projects,
    estateTotals,
    activeProjectCount: clientProjects.filter((project) => project.status === "ACTIVE" || project.status === "PLANNED").length,
    migrationHeadlines,
    budgetReport,
    acronisProject,
    microsoftProject,
    cyberEssentialsReadiness: isAggregateView
      ? null
      : await getCyberEssentialsReadiness(scope.client.id, scope.siteId, scope.scopeId, scope.scopeName, brilliantBasics),
    siteRollups: focusedSiteRollups,
    strategyFindings: {
      network: analyzeNetworkStrategy(strategyNetworkAssets),
      dataInfra: analyzeDataInfraStrategy(strategyDataInfraAssets),
      clientCompute: analyzeClientComputeStrategy(strategyClientComputeAssets),
      cyber: analyzeCyberStrategy(strategyCyberControls),
      software: analyzeSoftwareStrategy(strategySoftwareAssets),
    },
  };
}
