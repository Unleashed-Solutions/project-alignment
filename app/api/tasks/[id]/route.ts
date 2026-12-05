import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { WorkflowError, workflowHours } from "@/lib/workflow-input";
import { Prisma } from "@prisma/client";
import { projectTaskSchedule } from "@/lib/project-timeline";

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

function taskProjectScope(clientIds: string[]) {
  return { OR: [{ clientId: { in: clientIds } }, { parentAccount: { clients: { some: { id: { in: clientIds } } } } }, { clientId: null, parentAccountId: null }] };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scope = await getPlatformScope();
  const task = await prisma.projectTask.findFirst({ where: { id, project: taskProjectScope(scope.clientIds) } });
  return task ? NextResponse.json(task) : NextResponse.json({ error: "Task not found" }, { status: 404 });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const scope = await getPlatformScope();
  const projectScope = taskProjectScope(scope.clientIds);
  let plannedHours: number | null | undefined;
  try { if (body.plannedHours !== undefined) plannedHours = workflowHours(body.plannedHours); }
  catch (error) { if (error instanceof WorkflowError) return NextResponse.json({ error: error.message }, { status: error.status }); throw error; }
  const existing = await prisma.projectTask.findFirst({
    where: { id, project: projectScope },
    select: { status: true, startDate: true, dueDate: true, updatedAt: true },
  });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });
  let expectedUpdatedAt: Date | undefined;
  if (body.expectedUpdatedAt !== undefined) {
    if (typeof body.expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(body.expectedUpdatedAt))) return NextResponse.json({ error: "Valid task revision is required" }, { status: 400 });
    expectedUpdatedAt = new Date(body.expectedUpdatedAt);
    if (expectedUpdatedAt.getTime() !== existing.updatedAt.getTime()) return NextResponse.json({ error: "Task changed since it was opened. Your dates are retained; reload before saving." }, { status: 409 });
  }
  if (body.startDate !== undefined || body.dueDate !== undefined) {
    for (const field of ["startDate", "dueDate"]) {
      if (body[field] !== undefined && body[field] !== null && typeof body[field] !== "string") return NextResponse.json({ error: "Task dates must be valid dates or blank" }, { status: 400 });
    }
    const schedule = projectTaskSchedule({
      startDate: body.startDate !== undefined ? body.startDate || null : existing.startDate?.toISOString() ?? null,
      dueDate: body.dueDate !== undefined ? body.dueDate || null : existing.dueDate?.toISOString() ?? null,
    });
    if (schedule.kind === "INVALID") return NextResponse.json({ error: schedule.label }, { status: 400 });
  }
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
  try {
  const task = await prisma.projectTask.update({
    where: { id, project: projectScope, ...(expectedUpdatedAt ? { updatedAt: expectedUpdatedAt } : {}) },
    data: {
      ...(body.title !== undefined ? { title: body.title } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.groupName !== undefined ? { groupName: body.groupName || null } : {}),
      ...(body.assignee !== undefined ? { assignee: body.assignee || null } : {}),
      ...(plannedHours !== undefined ? { plannedHours } : {}),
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
  } catch (error) {
    if (expectedUpdatedAt && error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return NextResponse.json({ error: "Task changed during Save. Your dates are retained; reload before saving." }, { status: 409 });
    throw error;
  }
}



export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.projectTask.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
