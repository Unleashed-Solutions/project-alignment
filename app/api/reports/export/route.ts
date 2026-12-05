import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getCurrentProfile, getVisibleClientIds } from "@/lib/current-profile";
import { REPORT_CATALOGUE_BY_KEY } from "@/lib/report-catalogue";
import { getServiceAssessment } from "@/lib/service-assessments";
import type { ReportExportModule } from "@/lib/report-centre-pptx";
import { getFoundationReportScopes } from "@/lib/cto-foundations-report.server";
import { foundationCapture } from "@/lib/cto-foundations-report";

function percentage(value: number, total: number) {
  return total > 0 ? `${Math.round((value / total) * 100)}%` : "0%";
}

function money(value: number) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(value);
}

function projectRows(
  projects: Array<{
    id: string;
    name: string;
    priority: string;
    status: string;
    startDate: Date | null;
    endDate: Date | null;
    capExCost: number | null;
    monthlyCost: number | null;
    site?: { name: string } | null;
    tasks: Array<{ status: string }>;
  }>,
  scopeName: string,
) {
  return projects.map((project) => ({
    id: project.id,
    name: project.name,
    scopeName: project.site ? `${scopeName} — ${project.site.name}` : scopeName,
    priority: project.priority,
    status: project.status,
    startDate: project.startDate?.toISOString() ?? null,
    endDate: project.endDate?.toISOString() ?? null,
    taskCount: project.tasks.length,
    completedTaskCount: project.tasks.filter((task) => task.status === "DONE").length,
    capExCost: project.capExCost ?? 0,
    monthlyCost: project.monthlyCost ?? 0,
  }));
}

function moduleForProjectScope(
  scopeName: string,
  projects: Parameters<typeof projectRows>[0],
  scopeSummary: string,
): ReportExportModule {
  const report = REPORT_CATALOGUE_BY_KEY.get("strategic");
  if (!report) throw new Error("Strategic report is not configured.");
  const activeProjects = projects.filter((project) => project.status === "ACTIVE" || project.status === "PLANNED");
  return {
    ...report,
    metrics: [
      { label: "Projects", value: String(projects.length) },
      { label: "Active / planned", value: String(activeProjects.length) },
      { label: "Capital budget", value: money(projects.reduce((sum, project) => sum + (project.capExCost ?? 0), 0)) },
      { label: "Monthly services", value: `${money(projects.reduce((sum, project) => sum + (project.monthlyCost ?? 0), 0))}/mo` },
    ],
    highlights: [
      scopeSummary,
      ...projects.slice(0, 6).map((project) =>
        `${project.name}: ${project.priority.toLowerCase()} priority, ${project.status.toLowerCase().replace(/_/g, " ")}, ${project.tasks.length} task(s).`,
      ),
    ],
    projects: projectRows(projects, scopeName),
  };
}

function moduleForStandardReport(
  key: string,
  stats: Awaited<ReturnType<typeof getClientStats>>,
): ReportExportModule {
  const report = REPORT_CATALOGUE_BY_KEY.get(key);
  if (!report) throw new Error(`Unknown report: ${key}`);
  const totalAssets = stats.dataTotal + stats.networkTotal + stats.computeTotal + stats.softwareTotal + stats.cyberTotal;
  const totalFlagged = stats.dataFlagged + stats.networkFlagged + stats.computeFlagged + stats.softwareFlagged + stats.cyberFlagged;
  const answeredQuestions = stats.cyberAnswers.filter((answer) => answer.score != null);
  const averageScore = answeredQuestions.length
    ? answeredQuestions.reduce((sum, answer) => sum + (answer.score ?? 0), 0) / answeredQuestions.length
    : 0;
  const activeProjects = stats.projects.filter((project) => project.status === "ACTIVE" || project.status === "PLANNED");
  const brilliantBasics = stats.cyberControls.filter((control) => control.partOfBrilliantBasics);
  const brilliantBasicsInPlace = brilliantBasics.filter((control) => control.installed === true && control.status !== "IN_PROGRESS").length;
  const backupControls = stats.cyberControls.filter((control) =>
    /backup|disaster recovery|business continuity|immutable|restore/i.test(control.controlArea),
  );
  const backupInPlace = backupControls.filter((control) => control.installed === true && control.status !== "IN_PROGRESS").length;

  if (key === "core") {
    return {
      ...report,
      metrics: [
        { label: "Items audited", value: String(totalAssets) },
        { label: "Flagged items", value: String(totalFlagged) },
        { label: "Estate health", value: percentage(totalAssets - totalFlagged, totalAssets) },
        { label: "Client devices", value: String(stats.computeQuantity) },
      ],
      highlights: [
        `${stats.dataFlagged} of ${stats.dataTotal} data infrastructure records are flagged.`,
        `${stats.networkFlagged} of ${stats.networkTotal} network records are flagged.`,
        `${stats.computeFlagged} of ${stats.computeTotal} client compute groups are flagged.`,
        `${stats.cyberFlagged} of ${stats.cyberTotal} cyber controls need attention.`,
        `${stats.softwareTotal} software systems are recorded in the audit register.`,
      ],
    };
  }

  if (key === "compliance") {
    return {
      ...report,
      metrics: [
        { label: "Questions answered", value: `${answeredQuestions.length}/${stats.cyberAnswers.length || 77}` },
        { label: "Average maturity", value: answeredQuestions.length ? `${averageScore.toFixed(1)}/5` : "Not scored" },
        { label: "Basics in place", value: `${brilliantBasicsInPlace}/${brilliantBasics.length}` },
        { label: "Cyber gaps", value: String(stats.cyberFlagged) },
      ],
      highlights: [
        `${stats.cyberMissing} cyber controls are recorded as not installed.`,
        `${stats.cyberPartial} cyber controls are partial or in progress.`,
        `${stats.cyberAnswers.filter((answer) => (answer.score ?? 0) < 4).length} questionnaire responses are below the 4/5 target.`,
        `${backupInPlace} of ${backupControls.length} mapped backup and recovery controls are in place.`,
      ],
    };
  }

  if (key === "cto-questionnaire") {
    return {
      ...report,
      metrics: [
        { label: "Answered", value: String(answeredQuestions.length) },
        { label: "Average score", value: answeredQuestions.length ? `${averageScore.toFixed(1)}/5` : "Not scored" },
        { label: "Strong answers", value: String(answeredQuestions.filter((answer) => (answer.score ?? 0) >= 4).length) },
        { label: "Needs action", value: String(answeredQuestions.filter((answer) => (answer.score ?? 0) < 4).length) },
      ],
      highlights: [
        `${percentage(answeredQuestions.length, stats.cyberAnswers.length || 77)} of the questionnaire has a recorded score.`,
        `${answeredQuestions.filter((answer) => (answer.score ?? 0) <= 2).length} responses are high-priority maturity gaps.`,
        `${answeredQuestions.filter((answer) => (answer.score ?? 0) === 3).length} responses are partially mature and need evidence or improvement.`,
      ],
    };
  }

  if (key === "cyber-essentials-readiness") {
    const manualChecks = stats.readiness
      ? [stats.readiness.autoPlayDisabled, stats.readiness.bitLockerDiskEncryption, stats.readiness.standardUserAccounts]
      : [];
    return {
      ...report,
      metrics: [
        { label: "Manual checks", value: `${manualChecks.filter((value) => value === true).length}/${manualChecks.length}` },
        { label: "Controls installed", value: String(stats.cyberTotal - stats.cyberMissing) },
        { label: "Control blockers", value: String(stats.cyberFlagged) },
        { label: "Question gaps", value: String(answeredQuestions.filter((answer) => (answer.score ?? 0) < 4).length) },
      ],
      highlights: [
        stats.readiness?.notes || "No manual Cyber Essentials readiness note has been recorded.",
        `${stats.cyberMissing} controls are explicitly recorded as not installed.`,
        `${stats.cyberPartial} controls require completion or stronger evidence.`,
      ],
    };
  }

  if (key === "brilliant-basics") {
    return {
      ...report,
      metrics: [
        { label: "Mapped basics", value: String(brilliantBasics.length) },
        { label: "In place", value: String(brilliantBasicsInPlace) },
        { label: "Partial", value: String(brilliantBasics.filter((control) => control.status === "IN_PROGRESS").length) },
        { label: "Missing", value: String(brilliantBasics.filter((control) => control.installed === false).length) },
      ],
      highlights: brilliantBasics.slice(0, 7).map((control) =>
        `${control.controlArea}: ${control.installed === true ? control.status === "IN_PROGRESS" ? "partial" : "in place" : control.installed === false ? "missing" : "evidence unknown"}.`,
      ),
    };
  }

  if (key === "backup-dr") {
    return {
      ...report,
      metrics: [
        { label: "Mapped controls", value: String(backupControls.length) },
        { label: "In place", value: String(backupInPlace) },
        { label: "Needs action", value: String(backupControls.length - backupInPlace) },
        { label: "Runbooks", value: String(stats.runbooks.length) },
      ],
      highlights: [
        ...backupControls.slice(0, 5).map((control) =>
          `${control.controlArea}: ${control.installed === true ? control.status === "IN_PROGRESS" ? "partially implemented" : "in place" : "not in place"}.`,
        ),
        `${stats.runbooks.filter((runbook) => runbook.category === "BACKUP_RECOVERY" || runbook.category === "DISASTER_RECOVERY").length} backup or disaster recovery runbooks are recorded.`,
      ],
    };
  }

  if (key === "strategic") {
    return moduleForProjectScope(
      stats.client.name,
      stats.projects,
      `These projects are aligned specifically to ${stats.client.name}.`,
    );
  }

  if (key === "project-consolidation") {
    return {
      ...report,
      metrics: [
        { label: "Microsoft mappings", value: String(stats.microsoftAssignments) },
        { label: "Acronis mappings", value: String(stats.acronisAssignments) },
        { label: "Cyber findings", value: String(stats.cyberFlagged) },
        { label: "Delivery projects", value: String(stats.projects.length) },
      ],
      highlights: [
        `${stats.microsoftAssignments} audit findings have explicit Microsoft workstream assignments.`,
        `${stats.acronisAssignments} audit findings have explicit Acronis solution assignments.`,
        `${activeProjects.length} delivery projects are active or planned.`,
        `${stats.cyberFlagged} cyber findings remain available for solution alignment.`,
      ],
    };
  }

  if (key === "microsoft-project") {
    return {
      ...report,
      metrics: [
        { label: "Mapped findings", value: String(stats.microsoftAssignments) },
        { label: "M365 users", value: String(stats.client.userCount ?? stats.client.mailboxCount ?? 0) },
        { label: "Cyber gaps", value: String(stats.cyberFlagged) },
        { label: "Delivery projects", value: String(activeProjects.length) },
      ],
      highlights: [
        `${stats.microsoftAssignments} findings are manually routed to Microsoft workstreams.`,
        `${stats.cyberControls.filter((control) => control.usesExistingMicrosoftLicensing).length} controls can use existing Microsoft licensing.`,
        `${answeredQuestions.filter((answer) => (answer.score ?? 0) < 4).length} questionnaire gaps may require Microsoft configuration or governance work.`,
      ],
    };
  }

  if (key === "acronis-project") {
    return {
      ...report,
      metrics: [
        { label: "Mapped findings", value: String(stats.acronisAssignments) },
        { label: "Protected controls", value: String(backupInPlace) },
        { label: "Devices", value: String(stats.client.deviceCount ?? stats.computeQuantity) },
        { label: "Data estate", value: `${stats.client.totalLocalDataTb ?? 0} TB` },
      ],
      highlights: [
        `${stats.acronisAssignments} findings are manually routed to Acronis services.`,
        `${backupControls.length - backupInPlace} backup, recovery or continuity controls need action.`,
        `${stats.cyberFlagged} cyber findings remain available for protection-service mapping.`,
      ],
    };
  }

  return {
    ...report,
    metrics: [
      { label: "Readiness checks", value: String(stats.migrationTotal) },
      { label: "Flagged checks", value: String(stats.migrationFlagged) },
      { label: "Critical findings", value: String(stats.criticalFindings.length) },
      { label: "Ready", value: percentage(stats.migrationTotal - stats.migrationFlagged, stats.migrationTotal) },
    ],
    highlights: [
      ...stats.criticalFindings.slice(0, 5).map((finding) => `${finding.title}: ${finding.detail} Action: ${finding.action}`),
      `${stats.migrationFlagged} migration checklist item(s) require remediation or further analysis.`,
    ],
  };
}

async function getClientStats(clientId: string) {
  const [
    client,
    dataTotal,
    dataFlagged,
    networkTotal,
    networkFlagged,
    computeRows,
    softwareTotal,
    softwareFlagged,
    cyberControls,
    migrationTotal,
    migrationFlagged,
    cyberAnswers,
    serviceAnswers,
    projects,
    readiness,
    microsoftAssignments,
    acronisAssignments,
    runbooks,
    criticalFindings,
  ] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId } }),
    prisma.dataInfraAsset.count({ where: { clientId } }),
    prisma.dataInfraAsset.count({ where: { clientId, flagged: true } }),
    prisma.networkAsset.count({ where: { clientId } }),
    prisma.networkAsset.count({ where: { clientId, flagged: true } }),
    prisma.clientComputeAsset.findMany({ where: { clientId }, select: { quantity: true, flagged: true } }),
    prisma.softwareAsset.count({ where: { clientId } }),
    prisma.softwareAsset.count({ where: { clientId, flagged: true } }),
    prisma.cyberControl.findMany({
      where: { clientId },
      select: {
        controlArea: true,
        partOfBrilliantBasics: true,
        usesExistingMicrosoftLicensing: true,
        installed: true,
        status: true,
        flagged: true,
      },
    }),
    prisma.migrationReadinessItem.count({ where: { clientId } }),
    prisma.migrationReadinessItem.count({ where: { clientId, flagged: true } }),
    prisma.cyberAssessmentAnswer.findMany({ where: { clientId }, select: { score: true } }),
    prisma.serviceAssessmentAnswer.findMany({
      where: { clientId },
      select: { assessmentKey: true, questionKey: true, answer: true, score: true, status: true, evidence: true, notes: true },
    }),
    prisma.project.findMany({
      where: { clientId },
      include: { site: { select: { name: true } }, tasks: { select: { status: true } } },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
    }),
    prisma.cyberEssentialsReadiness.findFirst({ where: { clientId } }),
    prisma.microsoftProjectAssignment.count({ where: { clientId } }),
    prisma.acronisProjectAssignment.count({ where: { clientId } }),
    prisma.runbook.findMany({ where: { clientId }, select: { category: true, title: true } }),
    prisma.migrationCriticalFinding.findMany({
      where: { clientId },
      select: { title: true, detail: true, action: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  return {
    client,
    dataTotal,
    dataFlagged,
    networkTotal,
    networkFlagged,
    computeTotal: computeRows.length,
    computeFlagged: computeRows.filter((row) => row.flagged).length,
    computeQuantity: computeRows.reduce((sum, row) => sum + row.quantity, 0),
    softwareTotal,
    softwareFlagged,
    cyberControls,
    cyberTotal: cyberControls.length,
    cyberFlagged: cyberControls.filter((control) => control.flagged).length,
    cyberMissing: cyberControls.filter((control) => control.installed === false).length,
    cyberPartial: cyberControls.filter((control) => control.status === "IN_PROGRESS" || control.installed == null).length,
    migrationTotal,
    migrationFlagged,
    cyberAnswers,
    serviceAnswers,
    projects,
    readiness,
    microsoftAssignments,
    acronisAssignments,
    runbooks,
    criticalFindings,
  };
}

function moduleForServiceAssessment(
  key: string,
  stats: Awaited<ReturnType<typeof getClientStats>>,
): ReportExportModule | null {
  const definition = getServiceAssessment(key);
  const report = REPORT_CATALOGUE_BY_KEY.get(key);
  if (!definition || !report) return null;
  const answers = stats.serviceAnswers.filter((answer) => answer.assessmentKey === key);
  const answered = definition.questions.filter((question) => {
    const answer = answers.find((item) => item.questionKey === question.id);
    return Boolean(answer?.answer || answer?.status || answer?.evidence || answer?.notes || answer?.score != null);
  });
  const excellent = answers.filter((answer) => answer.status === "excellent").length;
  const passing = answers.filter((answer) =>
    answer.status !== "excellent" &&
    (
      answer.status === "pass" ||
      (answer.score != null && answer.score >= 4) ||
      answer.answer?.toLowerCase() === "yes"
    ),
  ).length;
  const partial = answers.filter((answer) =>
    answer.status === "partial" ||
    answer.status === "review" ||
    (answer.score != null && answer.score >= 2 && answer.score < 4) ||
    answer.answer?.toLowerCase() === "partially",
  ).length;
  const failing = answers.filter((answer) =>
    answer.status === "fail" || (answer.score != null && answer.score < 2) || answer.answer?.toLowerCase() === "no",
  ).length;
  const answerByQuestion = new Map(answers.map((answer) => [answer.questionKey, answer]));
  return {
    ...report,
    assessment: {
      key,
      answers,
      summary: {
        excellent,
        pass: passing,
        review: partial,
        fail: failing,
        unanswered: definition.questions.length - answered.length,
      },
    },
    metrics: [
      { label: "Questions", value: String(definition.questions.length) },
      { label: "Answered", value: String(answered.length) },
      { label: "Passing", value: String(excellent + passing) },
      { label: "Needs action", value: String(partial + failing + definition.questions.length - answered.length) },
    ],
    highlights: definition.questions
      .filter((question) => {
        const answer = answerByQuestion.get(question.id);
        return !answer ||
          answer.status === "partial" ||
          answer.status === "review" ||
          answer.status === "fail" ||
          (answer.score != null && answer.score < 4);
      })
      .slice(0, 7)
      .map((question) => {
        const answer = answerByQuestion.get(question.id);
        const result = answer?.status || (answer?.score != null ? `${answer.score}/5` : answer?.answer) || "not answered";
        return `${question.section}: ${question.prompt} Current result: ${result}.`;
      }),
  };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as {
    parentId?: string;
    clientIds?: string[];
    reportKeys?: string[];
  } | null;
  const parentId = body?.parentId;
  const clientIds = [...new Set(body?.clientIds ?? [])];
  const reportKeys = [...new Set(body?.reportKeys ?? [])].filter((key) => REPORT_CATALOGUE_BY_KEY.has(key));

  const strategicReport = reportKeys[0] === "strategic";
  if (!parentId || (!strategicReport && clientIds.length === 0) || reportKeys.length !== 1) {
    return NextResponse.json({ error: "Select a parent, the required Clients and exactly one report." }, { status: 400 });
  }

  const profile = await getCurrentProfile();
  const visibleClientIds = await getVisibleClientIds(profile);
  const parent = await prisma.parentAccount.findUnique({
    where: { id: parentId },
    select: {
      id: true,
      name: true,
      isMultiSite: true,
      clients: {
        where: {
          ...(canManageProfiles(profile) ? {} : { id: { in: visibleClientIds } }),
        },
        select: { id: true, name: true, isParentRecord: true },
        orderBy: { name: "asc" },
      },
    },
  });

  const availableClientIds = new Set(parent?.clients.map((client) => client.id) ?? []);
  if (!parent || clientIds.some((id) => !availableClientIds.has(id))) {
    return NextResponse.json({ error: "One or more selected clients are not available under this parent." }, { status: 403 });
  }
  const requestedClients = parent.clients.filter((client) => clientIds.includes(client.id));
  if (!strategicReport && !parent.isMultiSite && (requestedClients.length !== 1 || !requestedClients[0].isParentRecord)) {
    return NextResponse.json({ error: "Single-site Parents can only export their own report." }, { status: 400 });
  }

  if (strategicReport) {
    const reportClients = parent.clients.filter((client) => !client.isParentRecord);
    const [parentProjects, clientProjects] = await Promise.all([
      prisma.project.findMany({
        where: {
          OR: [
            { parentAccountId: parent.id },
            ...parent.clients.filter((client) => client.isParentRecord).map((client) => ({ clientId: client.id })),
          ],
        },
        include: { site: { select: { name: true } }, tasks: { select: { status: true } } },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      }),
      prisma.project.findMany({
        where: { clientId: { in: reportClients.map((client) => client.id) } },
        include: { site: { select: { name: true } }, tasks: { select: { status: true } } },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      }),
    ]);
    const projectsByClient = new Map<string, typeof clientProjects>();
    for (const project of clientProjects) {
      if (!project.clientId) continue;
      projectsByClient.set(project.clientId, [...(projectsByClient.get(project.clientId) ?? []), project]);
    }
    const clientsWithProjects = reportClients.filter((client) => (projectsByClient.get(client.id)?.length ?? 0) > 0);
    const clients = [
      {
        id: parent.id,
        name: parent.name,
        reports: [
          moduleForProjectScope(
            parent.name,
            parentProjects,
            reportClients.length === 0
              ? `${parent.name} is a Parent account with no other associated Clients/sites.`
              : `${parent.name} has ${reportClients.length} associated Client${reportClients.length === 1 ? "" : "s"}/site${reportClients.length === 1 ? "" : "s"}; ${clientsWithProjects.length} currently have specific projects and ${reportClients.length - clientsWithProjects.length} have no Client-specific projects recorded.`,
          ),
        ],
      },
      ...clientsWithProjects.map((client) => ({
        id: client.id,
        name: client.name,
        reports: [
          moduleForProjectScope(
            client.name,
            projectsByClient.get(client.id) ?? [],
            `These projects are aligned specifically to ${client.name} under ${parent.name}.`,
          ),
        ],
      })),
    ];
    return NextResponse.json({
      parentName: parent.name,
      associatedClientCount: reportClients.length,
      generatedAt: new Date().toISOString(),
      clients,
    });
  }

  const clients = await Promise.all(requestedClients.map(async (client) => {
    const stats = await getClientStats(client.id);
    const reports = await Promise.all(reportKeys.map(async key => {
      const report = moduleForServiceAssessment(key, stats) ?? moduleForStandardReport(key, stats);
      if (key === "compliance") {
        const scopes = await getFoundationReportScopes([client.id]);
        report.foundationScopes = scopes;
        report.metrics = scopes[0]?.components.map((component, index) => {
          const counts = scopes.map(scope => foundationCapture(scope.components[index]));
          return { label: `${component.title} capture`, value: `${counts.reduce((sum, count) => sum + count.recorded, 0)}/${counts.reduce((sum, count) => sum + count.total, 0)}` };
        }) ?? [];
      }
      return report;
    }));
    return { id: client.id, name: client.name, reports };
  }));

  return NextResponse.json({
    parentName: parent.name,
    associatedClientCount: parent.clients.filter((client) => !client.isParentRecord).length,
    generatedAt: new Date().toISOString(),
    clients,
  });
}
