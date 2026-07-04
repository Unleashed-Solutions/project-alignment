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
  "oldMonthlyCost",
  "newHardwareCost",
  "newSoftwareCost",
  "newMonthlyCost",
] as const;

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const costData = Object.fromEntries(
    COST_FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, numOrNull(body[f])])
  );
  const task = await prisma.projectTask.update({
    where: { id },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.startDate !== undefined
        ? { startDate: body.startDate ? new Date(body.startDate) : null }
        : {}),
      ...(body.dueDate !== undefined
        ? { dueDate: body.dueDate ? new Date(body.dueDate) : null }
        : {}),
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
