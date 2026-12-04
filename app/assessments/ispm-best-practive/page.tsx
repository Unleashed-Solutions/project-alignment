import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { prisma } from "@/lib/prisma";
import { IsmpDashboard } from "@/components/assessments/ispm-dashboard";
import {
  getIspmDashboardMetrics,
  getIspmPriorityItems,
  getIspmQuestionKeyPrefix,
} from "@/lib/ispm-reporting";

export default async function IsmpBestPractivePage() {
  const client = await getCurrentClient();

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">ISPM Best Practice</h1>
        <p className="text-muted-foreground max-w-md">
          Select or create a client to view ISPM best-practice reporting.
        </p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  const siteId = site?.id ?? null;
  const scopeId = site?.id ?? client.id;
  const dashboardName = site ? `${client.name} — ${site.name}` : client.name;

  const reportType = "best-practive" as const;
  const [answers, activeProjectRows] = await Promise.all([
    prisma.cyberAssessmentAnswer.findMany({
      where: {
        scopeId,
        questionKey: { startsWith: getIspmQuestionKeyPrefix(reportType) },
      },
      select: { questionKey: true, score: true, notes: true },
    }),
    prisma.project.findMany({
      where: { clientId: client.id, status: { in: ["PLANNED", "ACTIVE"] } },
      select: { id: true, name: true },
      orderBy: [{ priority: "asc" }, { name: "asc" }],
    }),
  ]);
  const activeProjects = activeProjectRows.length;

  const metrics = getIspmDashboardMetrics(reportType, answers);
  const priorityItems = getIspmPriorityItems(reportType, answers);

  return (
    <IsmpDashboard
      title="ISPM - Best Practice"
      description="Basic dashboard for current best-practice report outcomes, including compliance split and priority items."
      clientName={dashboardName}
      scoredLineItemCount={metrics.scoredLineItemCount}
      totalLineItemCount={metrics.trackedQuestionCount}
      averageScore={metrics.averageScore}
      lowScoreCount={metrics.lowScoreCount}
      compliantCount={metrics.compliantCount}
      nonCompliantCount={metrics.nonCompliantCount}
      manualCount={metrics.manualCount}
      complianceRate={metrics.complianceRate}
      activeProjects={activeProjects}
      newLineItemCount={metrics.newLineItemCount}
      priorityItems={priorityItems}
      projectOptions={activeProjectRows}
    />
  );
}
