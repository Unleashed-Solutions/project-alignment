import { prisma } from "@/lib/prisma";
import { getCurrentClient } from "@/lib/current-client";
import { ProjectsManager } from "@/components/projects/projects-manager";

export default async function ProjectsPage() {
  const [projects, clients, currentClient] = await Promise.all([
    prisma.project.findMany({
      include: { client: true, tasks: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.client.findMany({ orderBy: { name: "asc" } }),
    getCurrentClient(),
  ]);

  const summaries = projects.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    priority: p.priority,
    status: p.status,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    endDate: p.endDate ? p.endDate.toISOString() : null,
    clientName: p.client?.name ?? null,
    taskCount: p.tasks.length,
    doneCount: p.tasks.filter((t) => t.status === "DONE").length,
  }));

  return (
    <ProjectsManager
      projects={summaries}
      clients={clients.map((c) => ({ id: c.id, name: c.name }))}
      defaultClientId={currentClient?.id ?? null}
    />
  );
}
