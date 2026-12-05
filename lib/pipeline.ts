import { prisma } from "@/lib/prisma";
import { OPEN_STAGES, STAGE_PROBABILITY } from "@/lib/platform-constants";

export type PipelineRow = {
  id: string;
  name: string;
  description: string | null;
  clientId: string;
  clientName: string;
  stage: string;
  priority: string;
  status: string;
  source: string;
  owner: string | null;
  probability: number;
  expectedClose: string | null;
  oneOff: number;
  monthly: number;
  taskCount: number;
};

/** Projects as sales opportunities. Value comes from priced tasks, falling back to the project's own figures. */
export async function getPipeline(clientIds: string[]): Promise<PipelineRow[]> {
  const projects = await prisma.project.findMany({
    where: { clientId: { in: clientIds } },
    include: {
      client: { select: { name: true } },
      tasks: { select: { newHardwareCost: true, newSoftwareCost: true, newSupportCost: true, newMonthlyCost: true, newQuantity: true } },
    },
    orderBy: [{ expectedClose: "asc" }, { createdAt: "desc" }],
  });
  return projects.map((p) => {
    const taskOneOff = p.tasks.reduce(
      (s, t) => s + ((t.newHardwareCost ?? 0) + (t.newSoftwareCost ?? 0) + (t.newSupportCost ?? 0)) * (t.newQuantity ?? 1),
      0
    );
    const taskMonthly = p.tasks.reduce((s, t) => s + (t.newMonthlyCost ?? 0) * (t.newQuantity ?? 1), 0);
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      clientId: p.clientId!,
      clientName: p.client?.name ?? "—",
      stage: p.pipelineStage,
      priority: p.priority,
      status: p.status,
      source: p.source,
      owner: p.owner,
      probability: p.probability ?? STAGE_PROBABILITY[p.pipelineStage] ?? 0,
      expectedClose: p.expectedClose?.toISOString() ?? null,
      oneOff: Math.round(taskOneOff || p.capExCost || 0),
      monthly: Math.round(taskMonthly || p.monthlyCost || 0),
      taskCount: p.tasks.length,
    };
  });
}

/** Annualised value used for pipeline totals: one-off plus 12 months of recurring. */
export function dealValue(row: Pick<PipelineRow, "oneOff" | "monthly">) {
  return row.oneOff + row.monthly * 12;
}

export function summarisePipeline(rows: PipelineRow[]) {
  const open = rows.filter((r) => OPEN_STAGES.includes(r.stage));
  const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
  const won = rows.filter((r) => r.stage === "WON");
  const lost = rows.filter((r) => r.stage === "CLOSED_LOST");
  return {
    openCount: open.length,
    openValue: open.reduce((s, r) => s + dealValue(r), 0),
    weighted: open.reduce((s, r) => s + (dealValue(r) * r.probability) / 100, 0),
    openMonthly: open.reduce((s, r) => s + r.monthly, 0),
    wonValue: won.reduce((s, r) => s + dealValue(r), 0),
    wonCount: won.length,
    lostCount: lost.length,
    winRate: won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : null,
    flaggedCount: rows.filter((r) => r.stage === "FLAGGED").length,
    yearStart,
  };
}
