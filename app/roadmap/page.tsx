import { prisma } from "@/lib/prisma";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { EstateInvestmentSummary } from "@/components/roadmap/estate-investment-summary";
import { getCurrentParentAccount } from "@/lib/current-parent-account";

export default async function RoadmapPage() {
  const currentClient = await getCurrentClient();
  const currentParent = await getCurrentParentAccount();
  const currentSite = currentClient?.isMultiSite ? await getCurrentSite(currentClient.id) : null;
  const parentAccountId = currentClient?.parentAccountId ?? currentParent?.id ?? null;

  const projects = await prisma.project.findMany({
    // Scope to the current site when one is selected. The parent/all-sites
    // view intentionally aggregates every project under the selected client.
    where: parentAccountId
      ? {
          OR: [
            { parentAccountId },
            { client: { parentAccountId } },
          ],
        }
      : currentClient
        ? currentSite
          ? { clientId: currentClient.id, siteId: currentSite.id }
          : { clientId: currentClient.id }
        : undefined,
    include: { client: true, parentAccount: true, site: true, tasks: true },
    orderBy: { startDate: "asc" },
  });

  const data = projects.map((p) => ({
    id: p.id,
    name: p.name,
    status: p.status,
    priority: p.priority,
    clientName: p.parentAccount
      ? `Parent · ${p.parentAccount.name}`
      : p.site
        ? `Client · ${p.client?.name ?? "Client"} — ${p.site.name}`
        : `Client · ${p.client?.name ?? "Unassigned"}`,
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
        const oldQty = t.oldQuantity ?? 1;
        const newQty = t.newQuantity ?? 1;
        acc.oldHardware += (t.oldHardwareCost ?? 0) * oldQty;
        acc.oldSoftware += (t.oldSoftwareCost ?? 0) * oldQty;
        acc.oldSupport += (t.oldSupportCost ?? 0) * oldQty;
        acc.oldMonthly += (t.oldMonthlyCost ?? 0) * oldQty;
        acc.newHardware += (t.newHardwareCost ?? 0) * newQty;
        acc.newSoftware += (t.newSoftwareCost ?? 0) * newQty;
        acc.newSupport += (t.newSupportCost ?? 0) * newQty;
        acc.newMonthly += (t.newMonthlyCost ?? 0) * newQty;
      }
      return acc;
    },
    {
      oldHardware: 0,
      oldSoftware: 0,
      oldSupport: 0,
      oldMonthly: 0,
      newHardware: 0,
      newSoftware: 0,
      newSupport: 0,
      newMonthly: 0,
      additionalCapEx: 0,
      additionalMonthly: 0,
    }
  );

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Roadmap</h1>
          <p className="text-sm text-muted-foreground">
            {currentClient
              ? `${currentClient.name}'s projects, visualized by start and end date.`
              : "Select a client to see their projects on the roadmap."}
          </p>
        </div>
      </div>
      <EstateInvestmentSummary totals={totals} />
      <div className="rounded-lg border bg-card p-4">
        <RoadmapTimeline projects={data} />
      </div>
    </div>
  );
}
