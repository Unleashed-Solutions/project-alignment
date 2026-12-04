import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { promoteProjectCostsToActuals } from "@/lib/asset-db";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: { tasks: { orderBy: { order: "asc" } }, client: true, parentAccount: true },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const project = await prisma.project.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.description !== undefined ? { description: body.description || null } : {}),
      ...(body.priority !== undefined ? { priority: body.priority } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.startDate !== undefined
        ? { startDate: body.startDate ? new Date(body.startDate) : null }
        : {}),
      ...(body.endDate !== undefined
        ? { endDate: body.endDate ? new Date(body.endDate) : null }
        : {}),
      ...(body.capExCost !== undefined
        ? { capExCost: body.capExCost === null || body.capExCost === "" ? null : Number(body.capExCost) }
        : {}),
      ...(body.monthlyCost !== undefined
        ? {
            monthlyCost:
              body.monthlyCost === null || body.monthlyCost === "" ? null : Number(body.monthlyCost),
          }
        : {}),
      ...(body.contractLengthMonths !== undefined
        ? {
            contractLengthMonths:
              body.contractLengthMonths === null || body.contractLengthMonths === ""
                ? null
                : Number(body.contractLengthMonths),
          }
        : {}),
    },
    include: { tasks: { orderBy: { order: "asc" } }, client: true, parentAccount: true },
  });

  // When a project is (re)marked Complete, promote each source line item's
  // "new" (proposed) cost figures into "current" and clear "new" - the
  // upgrade has happened, so those become the standard ongoing costs.
  if (body.status === "COMPLETE") {
    await promoteProjectCostsToActuals(id);
  }

  return NextResponse.json(project);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.project.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
