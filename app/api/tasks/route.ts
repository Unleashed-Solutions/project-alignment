import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSourceAssetSnapshot } from "@/lib/asset-db";
import { buildSourceTaskDescription, buildSourceTaskTitle } from "@/lib/project-task-source-identity";

function numOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

const COST_FIELDS = [
  "oldHardwareCost",
  "oldSoftwareCost",
  "oldSupportCost",
  "oldMonthlyCost",
  "oldQuantity",
  "newHardwareCost",
  "newSoftwareCost",
  "newSupportCost",
  "newMonthlyCost",
  "newQuantity",
] as const;

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.projectTask.aggregate({
    where: { projectId: body.projectId, status: body.status || "TODO" },
    _max: { order: true },
  });
  const costData = Object.fromEntries(COST_FIELDS.map((f) => [f, numOrNull(body[f])]));

  // Pre-populate current cost + contract end date from the source asset (if
  // this task was created by dragging a flagged item into a project), unless
  // the caller already supplied explicit values.
  const snapshot = await getSourceAssetSnapshot(body.sourceCategory, body.sourceItemId);
  if (snapshot) {
    if (body.oldHardwareCost === undefined && snapshot.hardwareCost !== null) {
      costData.oldHardwareCost = snapshot.hardwareCost;
    }
    if (body.oldSoftwareCost === undefined && snapshot.softwareCost !== null) {
      costData.oldSoftwareCost = snapshot.softwareCost;
    }
    if (body.oldSupportCost === undefined && snapshot.supportCost !== null) {
      costData.oldSupportCost = snapshot.supportCost;
    }
    if (body.oldMonthlyCost === undefined && snapshot.monthlyCost !== null) {
      costData.oldMonthlyCost = snapshot.monthlyCost;
    }
    if (body.oldQuantity === undefined && snapshot.quantity !== null) {
      costData.oldQuantity = snapshot.quantity;
    }
    if (body.newHardwareCost === undefined) {
      costData.newHardwareCost = snapshot.newHardwareCost ?? snapshot.replacementHardwareCost;
    }
    if (body.newSoftwareCost === undefined && snapshot.newSoftwareCost !== null) {
      costData.newSoftwareCost = snapshot.newSoftwareCost;
    }
    if (body.newSupportCost === undefined && snapshot.newSupportCost !== null) {
      costData.newSupportCost = snapshot.newSupportCost;
    }
    if (body.newMonthlyCost === undefined && snapshot.newMonthlyCost !== null) {
      costData.newMonthlyCost = snapshot.newMonthlyCost;
    }
    if (body.newQuantity === undefined) {
      costData.newQuantity = snapshot.newQuantity ?? snapshot.replacementQuantity;
    }
  }
  const contractEndDate =
    body.contractEndDate !== undefined
      ? body.contractEndDate
        ? new Date(body.contractEndDate)
        : null
      : snapshot?.expiryDate ?? null;

  const task = await prisma.projectTask.create({
    data: {
      projectId: body.projectId,
      title: buildSourceTaskTitle(String(body.title ?? snapshot?.title ?? "Untitled task"), snapshot),
      description: buildSourceTaskDescription(typeof body.description === "string" ? body.description : null, snapshot),
      groupName: body.groupName || null,
      assignee: body.assignee || null,
      criticality: body.criticality === "CRITICAL" ? "CRITICAL" : "STANDARD",
      status: body.status || "TODO",
      startDate: body.startDate ? new Date(body.startDate) : null,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      completedAt: body.status === "DONE" ? new Date() : null,
      notes: body.notes || null,
      sourceCategory: body.sourceCategory || null,
      sourceItemId: body.sourceItemId || null,
      origin: body.origin === "CYBER_QUESTIONNAIRE" ? "CYBER_QUESTIONNAIRE" : "AUDIT",
      ...costData,
      contractStartDate: body.contractStartDate ? new Date(body.contractStartDate) : null,
      contractEndDate,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(task, { status: 201 });
}
