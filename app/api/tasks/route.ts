import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSourceAssetSnapshot } from "@/lib/asset-db";

function numOrNull(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

const COST_FIELDS = [
  "oldHardwareCost",
  "oldSoftwareCost",
  "oldMonthlyCost",
  "newHardwareCost",
  "newSoftwareCost",
  "newMonthlyCost",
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
    if (body.oldMonthlyCost === undefined && snapshot.monthlyCost !== null) {
      costData.oldMonthlyCost = snapshot.monthlyCost;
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
      title: body.title,
      description: body.description || null,
      status: body.status || "TODO",
      startDate: body.startDate ? new Date(body.startDate) : null,
      dueDate: body.dueDate ? new Date(body.dueDate) : null,
      notes: body.notes || null,
      sourceCategory: body.sourceCategory || null,
      sourceItemId: body.sourceItemId || null,
      ...costData,
      contractStartDate: body.contractStartDate ? new Date(body.contractStartDate) : null,
      contractEndDate,
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(task, { status: 201 });
}
