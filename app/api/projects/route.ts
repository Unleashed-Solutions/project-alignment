import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSourceAssetSnapshot } from "@/lib/asset-db";

function numOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");
  const projects = await prisma.project.findMany({
    where: clientId ? { clientId } : {},
    include: { tasks: { orderBy: { order: "asc" } }, client: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const body = await request.json();
  const project = await prisma.project.create({
    data: {
      name: body.name,
      description: body.description || null,
      priority: body.priority || "MEDIUM",
      status: body.status || "PLANNED",
      startDate: body.startDate ? new Date(body.startDate) : null,
      endDate: body.endDate ? new Date(body.endDate) : null,
      capExCost: numOrNull(body.capExCost),
      monthlyCost: numOrNull(body.monthlyCost),
      contractLengthMonths: numOrNull(body.contractLengthMonths),
      clientId: body.clientId || null,
    },
    include: { tasks: true },
  });

  // Optionally seed the project with tasks converted from flagged items.
  if (Array.isArray(body.tasks) && body.tasks.length > 0) {
    const taskData = await Promise.all(
      body.tasks.map(async (t: Record<string, unknown>, index: number) => {
        const snapshot = await getSourceAssetSnapshot(
          t.sourceCategory as string | undefined,
          t.sourceItemId as string | undefined
        );
        return {
          projectId: project.id,
          title: String(t.title ?? "Untitled task"),
          description: (t.description as string) ?? null,
          sourceCategory: (t.sourceCategory as string) ?? null,
          sourceItemId: (t.sourceItemId as string) ?? null,
          oldHardwareCost: t.oldHardwareCost !== undefined ? numOrNull(t.oldHardwareCost) : snapshot?.hardwareCost ?? null,
          oldSoftwareCost: t.oldSoftwareCost !== undefined ? numOrNull(t.oldSoftwareCost) : snapshot?.softwareCost ?? null,
          oldMonthlyCost: t.oldMonthlyCost !== undefined ? numOrNull(t.oldMonthlyCost) : snapshot?.monthlyCost ?? null,
          newHardwareCost: numOrNull(t.newHardwareCost),
          newSoftwareCost: numOrNull(t.newSoftwareCost),
          newMonthlyCost: numOrNull(t.newMonthlyCost),
          contractStartDate: t.contractStartDate ? new Date(t.contractStartDate as string) : null,
          contractEndDate: t.contractEndDate
            ? new Date(t.contractEndDate as string)
            : snapshot?.expiryDate ?? null,
          order: index,
        };
      })
    );
    await prisma.projectTask.createMany({ data: taskData });
  }

  const withTasks = await prisma.project.findUnique({
    where: { id: project.id },
    include: { tasks: { orderBy: { order: "asc" } }, client: true },
  });

  return NextResponse.json(withTasks, { status: 201 });
}
