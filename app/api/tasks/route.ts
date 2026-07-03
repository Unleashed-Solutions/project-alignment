import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const body = await request.json();
  const maxOrder = await prisma.projectTask.aggregate({
    where: { projectId: body.projectId, status: body.status || "TODO" },
    _max: { order: true },
  });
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
      order: (maxOrder._max.order ?? -1) + 1,
    },
  });
  return NextResponse.json(task, { status: 201 });
}
