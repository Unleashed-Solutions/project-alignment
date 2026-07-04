import { prisma } from "@/lib/prisma";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { EstateInvestmentSummary } from "@/components/roadmap/estate-investment-summary";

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

  const totals = projects.reduce(
    (acc, p) => {
      acc.additionalCapEx += p.capExCost ?? 0;
      acc.additionalMonthly += p.monthlyCost ?? 0;
      for (const t of p.tasks) {
        acc.oldHardware += t.oldHardwareCost ?? 0;
        acc.oldSoftware += t.oldSoftwareCost ?? 0;
        acc.oldMonthly += t.oldMonthlyCost ?? 0;
        acc.newHardware += t.newHardwareCost ?? 0;
        acc.newSoftware += t.newSoftwareCost ?? 0;
        acc.newMonthly += t.newMonthlyCost ?? 0;
      }
      return acc;
    },
    {
      oldHardware: 0,
      oldSoftware: 0,
      oldMonthly: 0,
      newHardware: 0,
      newSoftware: 0,
      newMonthly: 0,
      additionalCapEx: 0,
      additionalMonthly: 0,
    }
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Roadmap</h1>
        <p className="text-sm text-muted-foreground">
          All projects across clients, visualized by start and end date.
        </p>
      </div>
      <EstateInvestmentSummary totals={totals} />
      <div className="rounded-lg border bg-card p-4">
        <RoadmapTimeline projects={data} />
      </div>
    </div>
  );
}
