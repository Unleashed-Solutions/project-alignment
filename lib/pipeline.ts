import { prisma } from "@/lib/prisma";
import { OPEN_STAGES, STAGE_PROBABILITY } from "@/lib/platform-constants";
import { activeCommercial } from "@/lib/commercial.server";
import { commercialTotals, type CommercialAmounts } from "@/lib/commercial";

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
  oneOff: number | null;
  monthly: number | null;
  commercialSource: "OFFICIAL" | "PREDICTION" | "LEGACY";
  commercialAmounts: CommercialAmounts | null;
  officialQuoteId: string | null;
  legacyCapExCost: number | null;
  legacyMonthlyCost: number | null;
  taskCount: number;
};

/** Official sell figures supersede retained predictions; legacy task pricing is not added again. */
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
    const commercial = activeCommercial(p);
    if (commercial) commercialTotals(commercial.amounts);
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
      oneOff: commercial ? commercial.amounts.upfrontSellPence === null ? null : commercial.amounts.upfrontSellPence / 100 : Math.round(taskOneOff || p.capExCost || 0),
      monthly: commercial ? commercial.amounts.monthlySellPence === null ? null : commercial.amounts.monthlySellPence / 100 : Math.round(taskMonthly || p.monthlyCost || 0),
      commercialSource: commercial?.source ?? "LEGACY",
      commercialAmounts: commercial?.amounts ?? null,
      officialQuoteId: p.officialQuoteId,
      legacyCapExCost: p.capExCost,
      legacyMonthlyCost: p.monthlyCost,
      taskCount: p.tasks.length,
    };
  });
}

/** Annualised value used for pipeline totals: one-off plus 12 months of recurring. */
export function dealValue(row: Pick<PipelineRow, "oneOff" | "monthly">) {
  return row.oneOff === null || row.monthly === null ? null : row.oneOff + row.monthly * 12;
}

export function summarisePipeline(rows: PipelineRow[]) {
  const open = rows.filter((r) => OPEN_STAGES.includes(r.stage));
  const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
  const won = rows.filter((r) => r.stage === "WON");
  const lost = rows.filter((r) => r.stage === "CLOSED_LOST");
  return {
    openCount: open.length,
    openValue: open.reduce((s, r) => s + (dealValue(r) ?? 0), 0),
    weighted: open.reduce((s, r) => s + ((dealValue(r) ?? 0) * r.probability) / 100, 0),
    openMonthly: open.reduce((s, r) => s + (r.monthly ?? 0), 0),
    unknownCount: open.filter((r) => dealValue(r) === null).length,
    unknownMonthlyCount: open.filter((r) => r.monthly === null).length,
    wonValue: won.reduce((s, r) => s + (dealValue(r) ?? 0), 0),
    wonUnknownCount: won.filter((r) => dealValue(r) === null).length,
    wonCount: won.length,
    lostCount: lost.length,
    winRate: won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : null,
    flaggedCount: rows.filter((r) => r.stage === "FLAGGED").length,
    yearStart,
  };
}
