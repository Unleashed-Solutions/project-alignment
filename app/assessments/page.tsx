import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentClient } from "@/lib/current-client";
import { getFlaggedItems } from "@/lib/flagged-items";
import { prisma } from "@/lib/prisma";
import { AssessmentsBoard } from "@/components/assessments/assessments-board";

export default async function AssessmentsPage() {
  const client = await getCurrentClient();

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">Assessments</h1>
        <p className="text-muted-foreground max-w-md">
          Select or create a client to view flagged assessment items.
        </p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  const [items, projects] = await Promise.all([
    getFlaggedItems(client.id),
    prisma.project.findMany({
      where: { clientId: client.id },
      include: { _count: { select: { tasks: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const projectOptions = projects.map((p) => ({
    id: p.id,
    name: p.name,
    priority: p.priority,
    status: p.status,
    taskCount: p._count.tasks,
  }));

  return (
    <AssessmentsBoard initialItems={items} initialProjects={projectOptions} clientId={client.id} />
  );
}
