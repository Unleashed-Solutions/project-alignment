import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ProjectDetail } from "@/components/projects/project-detail";

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: { tasks: { orderBy: { order: "asc" } }, client: true },
  });

  if (!project) notFound();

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
        clientName: project.client?.name ?? null,
        tasks: project.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          description: t.description,
          status: t.status,
          dueDate: t.dueDate ? t.dueDate.toISOString() : null,
          notes: t.notes,
          sourceCategory: t.sourceCategory,
          oldHardwareCost: t.oldHardwareCost,
          oldSoftwareCost: t.oldSoftwareCost,
          oldMonthlyCost: t.oldMonthlyCost,
          newHardwareCost: t.newHardwareCost,
          newSoftwareCost: t.newSoftwareCost,
          newMonthlyCost: t.newMonthlyCost,
          contractStartDate: t.contractStartDate ? t.contractStartDate.toISOString() : null,
          contractEndDate: t.contractEndDate ? t.contractEndDate.toISOString() : null,
        })),
      }}
    />
  );
}
