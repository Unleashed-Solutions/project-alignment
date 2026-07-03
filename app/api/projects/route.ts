import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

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
      clientId: body.clientId || null,
    },
    include: { tasks: true },
  });

  // Optionally seed the project with tasks converted from flagged items.
  if (Array.isArray(body.tasks) && body.tasks.length > 0) {
    await prisma.projectTask.createMany({
      data: body.tasks.map((t: Record<string, unknown>, index: number) => ({
        projectId: project.id,
        title: String(t.title ?? "Untitled task"),
        description: (t.description as string) ?? null,
        sourceCategory: (t.sourceCategory as string) ?? null,
        sourceItemId: (t.sourceItemId as string) ?? null,
        order: index,
      })),
    });
  }

  const withTasks = await prisma.project.findUnique({
    where: { id: project.id },
    include: { tasks: { orderBy: { order: "asc" } }, client: true },
  });

  return NextResponse.json(withTasks, { status: 201 });
}
