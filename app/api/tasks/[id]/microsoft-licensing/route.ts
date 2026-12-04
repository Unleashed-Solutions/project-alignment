import { AssetCategory } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const useExistingMicrosoftLicensing = body.useExistingMicrosoftLicensing === true;

  const task = await prisma.projectTask.findUnique({
    where: { id },
    select: { id: true, sourceCategory: true, sourceItemId: true },
  });
  if (!task) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }
  if (task.sourceCategory !== AssetCategory.CYBER || !task.sourceItemId) {
    return NextResponse.json({ error: "Only Cyber Control project tasks can use existing Microsoft licensing" }, { status: 400 });
  }

  await prisma.cyberControl.update({
    where: { id: task.sourceItemId },
    data: { usesExistingMicrosoftLicensing: useExistingMicrosoftLicensing },
  });

  if (useExistingMicrosoftLicensing) {
    await prisma.projectTask.delete({ where: { id } });
  }

  return NextResponse.json({ ok: true, removedFromProject: useExistingMicrosoftLicensing });
}
