import { prisma } from "@/lib/prisma";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";

export default async function RoadmapPage() {
  const projects = await prisma.project.findMany({
    include: { client: true, tasks: true },
    orderBy: { startDate: "asc" },
  });

  const data = projects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    priority: p.priority,
    clientName: p.client?.name ?? null,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    endDate: p.endDate ? p.endDate.toISOString() : null,
    taskCount: p.tasks.length,
    doneCount: p.tasks.filter((t) => t.status === "DONE").length,
  }));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Roadmap</h1>
        <p className="text-sm text-muted-foreground">
          All projects across clients, visualized by start and end date.
        </p>
      </div>
      <div className="rounded-lg border bg-card p-4">
        <RoadmapTimeline projects={data} />
      </div>
    </div>
  );
}
