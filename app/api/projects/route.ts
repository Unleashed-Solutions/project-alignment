import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSourceAssetSnapshot } from "@/lib/asset-db";
import { buildSourceTaskDescription, buildSourceTaskTitle } from "@/lib/project-task-source-identity";

function numOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const clientId = searchParams.get("clientId");
  const parentAccountId = searchParams.get("parentAccountId");
  const siteId = searchParams.get("siteId");
  const projects = await prisma.project.findMany({
    where: parentAccountId
      ? { OR: [{ parentAccountId }, { client: { parentAccountId } }] }
      : clientId
        ? { clientId, ...(siteId ? { siteId } : {}) }
        : {},
    include: { tasks: { orderBy: { order: "asc" } }, client: true, parentAccount: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const body = await request.json();
  const clientId = body.clientId || null;
  const parentAccountId = body.parentAccountId || null;
  if (Boolean(clientId) === Boolean(parentAccountId)) {
    return NextResponse.json(
      { error: "Choose either a Parent account or a Client account for this project." },
      { status: 400 },
    );
  }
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
      clientId,
      parentAccountId,
      siteId: clientId ? body.siteId || null : null,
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
          title: buildSourceTaskTitle(String(t.title ?? snapshot?.title ?? "Untitled task"), snapshot),
          description: buildSourceTaskDescription(typeof t.description === "string" ? t.description : null, snapshot),
          groupName: (t.groupName as string) ?? null,
          assignee: (t.assignee as string) ?? null,
          criticality: t.criticality === "CRITICAL" ? "CRITICAL" : "STANDARD",
          sourceCategory: (t.sourceCategory as string) ?? null,
          sourceItemId: (t.sourceItemId as string) ?? null,
          origin: t.origin === "CYBER_QUESTIONNAIRE" ? "CYBER_QUESTIONNAIRE" : "AUDIT",
          oldHardwareCost: t.oldHardwareCost !== undefined ? numOrNull(t.oldHardwareCost) : snapshot?.hardwareCost ?? null,
          oldSoftwareCost: t.oldSoftwareCost !== undefined ? numOrNull(t.oldSoftwareCost) : snapshot?.softwareCost ?? null,
          oldSupportCost: t.oldSupportCost !== undefined ? numOrNull(t.oldSupportCost) : snapshot?.supportCost ?? null,
          oldMonthlyCost: t.oldMonthlyCost !== undefined ? numOrNull(t.oldMonthlyCost) : snapshot?.monthlyCost ?? null,
          oldQuantity: t.oldQuantity !== undefined ? numOrNull(t.oldQuantity) : snapshot?.quantity ?? null,
          newHardwareCost: t.newHardwareCost !== undefined ? numOrNull(t.newHardwareCost) : snapshot?.newHardwareCost ?? snapshot?.replacementHardwareCost ?? null,
          newSoftwareCost: t.newSoftwareCost !== undefined ? numOrNull(t.newSoftwareCost) : snapshot?.newSoftwareCost ?? null,
          newSupportCost: t.newSupportCost !== undefined ? numOrNull(t.newSupportCost) : snapshot?.newSupportCost ?? null,
          newMonthlyCost: t.newMonthlyCost !== undefined ? numOrNull(t.newMonthlyCost) : snapshot?.newMonthlyCost ?? null,
          newQuantity: t.newQuantity !== undefined ? numOrNull(t.newQuantity) : snapshot?.newQuantity ?? snapshot?.replacementQuantity ?? null,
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
    include: { tasks: { orderBy: { order: "asc" } }, client: true, parentAccount: true },
  });

  return NextResponse.json(withTasks, { status: 201 });
}
