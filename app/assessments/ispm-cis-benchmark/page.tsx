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

export default async function IsmpCisBenchmarkPage() {
  const client = await getCurrentClient();

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">ISPM CIS Benchmark</h1>
        <p className="text-muted-foreground max-w-md">
          Select or create a client to view CIS benchmark reporting.
        </p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  const siteId = site?.id ?? null;
  const scopeId = site?.id ?? client.id;
  const dashboardName = site ? `${client.name} — ${site.name}` : client.name;

  const reportType = "cis-benchmark" as const;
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
      title="ISPM CIS Benchmark"
      description="Basic dashboard for CIS benchmark outcomes, including compliance split and priority findings."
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
