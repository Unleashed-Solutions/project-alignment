import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProjectDetail } from "@/components/projects/project-detail";
import { getFlaggedItemsWithAllocation, getAllAssetItems } from "@/lib/flagged-items";
import { getFlaggedQuestionnaireItems } from "@/lib/cyber-flagged";
import { ASSET_CATEGORIES } from "@/lib/asset-config";
import { enrichProjectTaskSourceIdentity } from "@/lib/project-task-source-identity";
import { getPlatformScope } from "@/lib/platform-scope";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const scope = await getPlatformScope();
  const project = await prisma.project.findFirst({
    where: { id, OR: [{ clientId: { in: scope.clientIds } }, { parentAccount: { clients: { some: { id: { in: scope.clientIds } } } } }, { clientId: null, parentAccountId: null }] },
    include: { tasks: { orderBy: { order: "asc" } }, client: true, parentAccount: true },
  });

  if (!project) notFound();

  const alreadyAttachedIds = new Set(
    project.tasks.map((t) => t.sourceItemId).filter((v): v is string => !!v)
  );
  const [flaggedItems, flaggedQuestionnaireItems, allAssetItems] = project.clientId
    ? await Promise.all([
        getFlaggedItemsWithAllocation(project.clientId, project.siteId ?? null),
        getFlaggedQuestionnaireItems(project.clientId, project.siteId ?? project.clientId),
        getAllAssetItems(project.clientId, project.siteId ?? null),
      ])
    : [[], [], []];
  const addableFlaggedItems = flaggedItems
    .filter((item) => !alreadyAttachedIds.has(item.id))
    .map((item) => ({
      id: item.id,
      category: item.category,
      categoryLabel: item.categoryLabel,
      sourceCategory: ASSET_CATEGORIES[item.category].assessCategory,
      origin: "AUDIT" as const,
      title: item.title,
      subtitle: item.subtitle,
      riskRating: item.riskRating,
      otherProjectName: item.project && item.project.projectId !== project.id ? item.project.projectName : null,
    }));
  const addableQuestionnaireItems = flaggedQuestionnaireItems
    .filter((item) => !alreadyAttachedIds.has(item.id))
    .map((item) => ({
      id: item.id,
      category: item.category,
      categoryLabel: item.categoryLabel,
      sourceCategory: "",
      origin: "CYBER_QUESTIONNAIRE" as const,
      title: item.title,
      subtitle: `${item.sectionLabel} · Level ${item.level} · ${item.riskRating ?? ""}`.trim(),
      riskRating: item.riskRating,
      otherProjectName: null,
    }));
  const assetLineItems = allAssetItems
    .filter((item) => !alreadyAttachedIds.has(item.id))
    .map((item) => ({
      id: item.id,
      category: item.category,
      categoryLabel: item.categoryLabel,
      sourceCategory: ASSET_CATEGORIES[item.category].assessCategory,
      title: item.title,
      subtitle: item.subtitle,
      currentHardwareCost: item.currentHardwareCost,
      currentSoftwareCost: item.currentSoftwareCost,
      currentMonthlyCost: item.currentMonthlyCost,
    }));
  const projectTasks = await Promise.all(
    project.tasks.map((t) =>
      enrichProjectTaskSourceIdentity({
        id: t.id,
        updatedAt: t.updatedAt.toISOString(),
        title: t.title,
        description: t.description,
        groupName: t.groupName,
        assignee: t.assignee,
        plannedHours: t.plannedHours,
        criticality: t.criticality,
        status: t.status,
        startDate: t.startDate ? t.startDate.toISOString() : null,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        completedAt: t.completedAt ? t.completedAt.toISOString() : null,
        notes: t.notes,
        sourceCategory: t.sourceCategory,
        sourceItemId: t.sourceItemId,
        origin: t.origin,
        oldHardwareCost: t.oldHardwareCost,
        oldSoftwareCost: t.oldSoftwareCost,
        oldSupportCost: t.oldSupportCost,
        oldMonthlyCost: t.oldMonthlyCost,
        oldQuantity: t.oldQuantity,
        newHardwareCost: t.newHardwareCost,
        newSoftwareCost: t.newSoftwareCost,
        newSupportCost: t.newSupportCost,
        newMonthlyCost: t.newMonthlyCost,
        newQuantity: t.newQuantity,
        contractStartDate: t.contractStartDate ? t.contractStartDate.toISOString() : null,
        contractEndDate: t.contractEndDate ? t.contractEndDate.toISOString() : null,
      })
    )
  );

  return (
    <ProjectDetail
      project={{
        id: project.id,
        name: project.name,
        description: project.description,
        priority: project.priority,
        status: project.status,
        startDate: project.startDate ? project.startDate.toISOString() : null,
        endDate: project.endDate ? project.endDate.toISOString() : null,
        capExCost: project.capExCost,
        monthlyCost: project.monthlyCost,
        contractLengthMonths: project.contractLengthMonths,
        scopeName: project.parentAccount?.name ?? project.client?.name ?? null,
        scopeType: project.parentAccountId ? "parent" : "client",
        tasks: projectTasks,
        addableFlaggedItems: [...addableFlaggedItems, ...addableQuestionnaireItems],
        assetLineItems,
      }}
    />
  );
}
