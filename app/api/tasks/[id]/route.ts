import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const existing = await prisma.projectTask.findUnique({
    where: { id },
    select: { status: true },
  });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  const nextStatus = body.status !== undefined ? body.status : existing.status;
  const completedAtPatch =
    body.status !== undefined
      ? nextStatus === "DONE"
        ? { completedAt: new Date() }
        : { completedAt: null }
      : {};
  const costData = Object.fromEntries(
    COST_FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, numOrNull(body[f])])
  );
  const task = await prisma.projectTask.update({
    where: { id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.groupName !== undefined ? { groupName: body.groupName || null } : {}),
      ...(body.assignee !== undefined ? { assignee: body.assignee || null } : {}),
      ...(body.criticality !== undefined
        ? { criticality: body.criticality === "CRITICAL" ? "CRITICAL" : "STANDARD" }
        : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.startDate !== undefined
        ? { startDate: body.startDate ? new Date(body.startDate) : null }
        : {}),
      ...(body.dueDate !== undefined
        ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
        : {}),
      ...completedAtPatch,
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
      ...(body.order !== undefined ? { order: body.order } : {}),
      ...(body.contractStartDate !== undefined
        ? { contractStartDate: body.contractStartDate ? new Date(body.contractStartDate) : null }
        : {}),
      ...(body.contractEndDate !== undefined
        ? { contractEndDate: body.contractEndDate ? new Date(body.contractEndDate) : null }
        : {}),
      ...costData,
    },
  });
  return NextResponse.json(task);
}



export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.projectTask.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
