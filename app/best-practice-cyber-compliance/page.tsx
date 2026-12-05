import {
  DashboardLinkCard,
  EmptyFocusedDashboard,
  FocusedDashboardShell,
  InsightList,
  MetricCard,
} from "@/components/dashboard/focused-dashboard";
import { BackupDrCard } from "@/components/dashboard/backup-dr-card";
import { BrilliantBasicsCard } from "@/components/dashboard/brilliant-basics-card";
import { CyberEssentialsReadinessCard } from "@/components/dashboard/cyber-essentials-readiness-card";
import { CyberScoreCard } from "@/components/dashboard/cyber-score-card";
import { getCyberEssentialsReadiness } from "@/lib/cyber-essentials-readiness";
import { aggregateQuestionnaireScores, computeQuestionnaireScore } from "@/lib/cyber-score";
import { getSitesForClient } from "@/lib/current-client";
import { getFocusedDashboardScope } from "@/lib/focused-dashboard-scope";
import { getBrilliantBasics } from "@/lib/flagged-items";
import { getBackupDrStatuses } from "@/lib/backup-dr";
import { getUsedDataCapacityTb } from "@/lib/data-infra-capacity";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { buildFoundationComponents, foundationCapture } from "@/lib/cto-foundations-report";

const COMPLIANCE_TABS = ["questionnaire", "cyber-essentials-readiness", "brilliant-basics", "backup-dr"] as const;

type ComplianceTab = (typeof COMPLIANCE_TABS)[number];

function selectedTab(value: string | undefined): ComplianceTab {
  return COMPLIANCE_TABS.includes(value as ComplianceTab) ? (value as ComplianceTab) : "questionnaire";
}

export default async function BestPracticeCyberComplianceDashboardPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const params = (await searchParams) ?? {};
  const defaultTab = selectedTab(params.tab);
  const scope = await getFocusedDashboardScope();
  if (!scope) {
    return (
      <EmptyFocusedDashboard
        title="CTO Foundations"
        message="Select a client or site to review questionnaire and Cyber Essentials readiness."
      />
    );
  }

  const isAggregateView = scope.client.isMultiSite && !scope.site;
  const sites = isAggregateView ? await getSitesForClient(scope.client.id) : [];
  const siteRollups = isAggregateView
    ? await Promise.all(
        sites.map(async (site) => {
          const [basics, backupDr, totalDataToBackUpTb] = await Promise.all([
            getBrilliantBasics(scope.client.id, site.id),
            getBackupDrStatuses(scope.client.id, site.id, site.id),
            getUsedDataCapacityTb(scope.client.id, site.id),
          ]);
          const [answers, readiness] = await Promise.all([
            prisma.cyberAssessmentAnswer.findMany({ where: { clientId: scope.client.id, scopeId: site.id }, select: { questionKey: true, score: true, notes: true } }),
            getCyberEssentialsReadiness(scope.client.id, site.id, site.id, `${scope.client.name} - ${site.name}`, basics),
          ]);
          return {
            siteId: site.id,
            siteName: site.name,
            basics,
            backupDr,
            totalDataToBackUpTb,
            score: computeQuestionnaireScore(Object.fromEntries(answers.map((answer) => [answer.questionKey, answer.score]))),
            readiness,
            components: buildFoundationComponents(answers, basics, backupDr),
          };
        })
      )
    : [];

  const [basics, backupDrStatuses, totalDataToBackUpTb] = isAggregateView
    ? [[], [], null]
    : await Promise.all([
        getBrilliantBasics(scope.client.id, scope.siteId),
        getBackupDrStatuses(scope.client.id, scope.siteId, scope.scopeId),
        getUsedDataCapacityTb(scope.client.id, scope.siteId),
      ]);
  const [answers, scopeReadiness] = isAggregateView
    ? [[], null]
    : await Promise.all([
        prisma.cyberAssessmentAnswer.findMany({ where: { clientId: scope.client.id, scopeId: scope.scopeId }, select: { questionKey: true, score: true, notes: true } }),
        getCyberEssentialsReadiness(scope.client.id, scope.siteId, scope.scopeId, scope.scopeName, basics),
      ]);
  const cyberScore = isAggregateView
    ? aggregateQuestionnaireScores(siteRollups.map((rollup) => rollup.score))
    : computeQuestionnaireScore(Object.fromEntries(answers.map((answer) => [answer.questionKey, answer.score])));
  const readiness = scopeReadiness ?? {
    scopeId: scope.scopeId,
    clientId: scope.client.id,
    siteId: null,
    scopeName: scope.scopeName,
    ceGreenCount: siteRollups.reduce((sum, rollup) => sum + rollup.readiness.ceGreenCount, 0),
    ceQuestionCount: siteRollups.reduce((sum, rollup) => sum + rollup.readiness.ceQuestionCount, 0),
    cePlusGreenCount: siteRollups.reduce((sum, rollup) => sum + rollup.readiness.cePlusGreenCount, 0),
    cePlusQuestionCount: siteRollups.reduce((sum, rollup) => sum + rollup.readiness.cePlusQuestionCount, 0),
    blockers: siteRollups.flatMap((rollup) =>
      rollup.readiness.blockers.map((item) => ({ ...item, id: `${rollup.siteName}-${item.id}`, title: `${rollup.siteName}: ${item.title}` }))
    ),
    passingItems: siteRollups.flatMap((rollup) =>
      rollup.readiness.passingItems.map((item) => ({ ...item, id: `${rollup.siteName}-${item.id}`, title: `${rollup.siteName}: ${item.title}` }))
    ),
  };
  const criticalBlockers = readiness.blockers.filter((item) => item.severity === "critical");
  const unansweredCount = Math.max(cyberScore.questionCount - cyberScore.answeredCount, 0);
  const siteBasics = siteRollups.map((rollup) => ({
    siteId: rollup.siteId,
    siteName: rollup.siteName,
    brilliantBasics: rollup.basics,
  }));
  const siteBackupDr = siteRollups.map((rollup) => ({
    siteId: rollup.siteId,
    siteName: rollup.siteName,
    backupDr: rollup.backupDr,
    totalDataToBackUpTb: rollup.totalDataToBackUpTb,
  }));
  const components = isAggregateView
    ? siteRollups[0]?.components.map((component, index) => ({ ...component, rows: siteRollups.flatMap(rollup => rollup.components[index].rows) })) ?? []
    : buildFoundationComponents(answers, basics, backupDrStatuses);

  return (
    <FocusedDashboardShell
      title="CTO Foundations"
      scopeName={scope.scopeName}
      description="One CTO Foundations workshop: CTO Questionnaire, Cyber Essentials Readiness, Brilliant Basics, and Backup and DR. These are components, not four separate peer audits. Existing questionnaire completion is not proof of independent technical assurance."
    >
      <section aria-label="CTO Foundations component capture" className="grid gap-4 md:grid-cols-4">
        {components.map(component => { const capture = foundationCapture(component); return <MetricCard key={component.title} label={component.title} value={`${capture.recorded}/${capture.total}`} detail="Evidence capture only; not passed, certified or independently assured" tone={capture.recorded === capture.total ? "good" : "warning"} />; })}
      </section>
      <nav aria-label="CTO Foundations components" className="flex flex-wrap gap-3">{[["questionnaire","CTO Questionnaire"],["cyber-essentials-readiness","Cyber Essentials Readiness"],["brilliant-basics","Brilliant Basics"],["backup-dr","Backup and DR"]].map(([tab,label])=><Link key={tab} aria-current={defaultTab===tab ? "page" : undefined} className="rounded border px-3 py-2 text-sm font-semibold" href={`/best-practice-cyber-compliance?tab=${tab}`}>{label}</Link>)}<Link className="rounded border px-3 py-2 text-sm font-semibold" href={`/reports?section=SALES_MAPPING&report=compliance&client=${scope.client.id}`}>CTO Foundations Report</Link></nav>
      {defaultTab === "questionnaire" && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <MetricCard label="VCTO score" value={`${cyberScore.percentage}%`} detail={`${cyberScore.answeredCount}/${cyberScore.questionCount} questions answered`} tone={cyberScore.percentage >= 80 ? "good" : cyberScore.percentage >= 50 ? "warning" : "danger"} />
            <MetricCard label="Cyber Essentials" value={`${readiness.ceGreenCount}/${readiness.ceQuestionCount}`} detail="mapped questions green" tone={readiness.ceGreenCount === readiness.ceQuestionCount ? "good" : "warning"} />
            <MetricCard label="CE Plus" value={`${readiness.cePlusGreenCount}/${readiness.cePlusQuestionCount}`} detail="mapped questions green" tone={readiness.cePlusGreenCount === readiness.cePlusQuestionCount ? "good" : "warning"} />
            <MetricCard label="Critical blockers" value={criticalBlockers.length.toLocaleString("en-GB")} detail="readiness items needing urgent attention" tone={criticalBlockers.length > 0 ? "danger" : "good"} />
          </div>

          <CyberScoreCard score={cyberScore} />
          <CyberEssentialsReadinessCard readiness={readiness} aggregateView={false} />

          <section className="grid gap-4 lg:grid-cols-2">
            <DashboardLinkCard
              href="/assessments/cyber"
              title="CTO Questionnaire"
              description="Review and update the best-practice questionnaire answers that drive strategic recommendations and Cyber Essentials evidence."
              meta={`${cyberScore.answeredCount.toLocaleString("en-GB")} answered · ${unansweredCount.toLocaleString("en-GB")} unanswered`}
            />
            <DashboardLinkCard
              href="/cyber-essentials-readiness"
              title="Cyber Essentials Readiness Report"
              description="Review Cyber Essentials and Cyber Essentials Plus blockers from VCTO questionnaire answers scored against mapped requirements."
              meta={`${readiness.blockers.length.toLocaleString("en-GB")} blockers · ${readiness.passingItems.length.toLocaleString("en-GB")} passing`}
            />
          </section>

          <InsightList
            title="Highest priority compliance blockers"
            empty="No Cyber Essentials readiness blockers are currently recorded."
            items={readiness.blockers.slice(0, 8).map((item) => ({
              id: item.id,
              title: item.title,
              detail: item.action,
              badge: item.source,
            }))}
          />
        </>
      )}

      {defaultTab === "brilliant-basics" && <BrilliantBasicsCard basics={basics} siteBasics={siteBasics} />}
      {defaultTab === "cyber-essentials-readiness" && <CyberEssentialsReadinessCard readiness={readiness} aggregateView={false} />}

      {defaultTab === "backup-dr" && (
        <BackupDrCard
          statuses={backupDrStatuses}
          siteStatuses={siteBackupDr}
          totalDataToBackUpTb={totalDataToBackUpTb}
        />
      )}
    </FocusedDashboardShell>
  );
}
