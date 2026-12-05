import Link from "next/link";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { getCurrentClient, getCurrentSite, getSitesForClient } from "@/lib/current-client";
import { CyberQuestionnaire } from "@/components/assessments/cyber-questionnaire";
import { CyberRemediationProgressCard } from "@/components/assessments/cyber-remediation-progress-card";
import { CyberSitesRollup, type SiteRollupRow } from "@/components/assessments/cyber-sites-rollup";
import { computeQuestionnaireScore, getMaturityGrade } from "@/lib/cyber-score";
import { getCyberRemediationProgress } from "@/lib/cyber-remediation-progress";

export default async function CyberQuestionnairePage() {
  const client = await getCurrentClient();

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">Cyber Security Questionnaire</h1>
        <p className="text-muted-foreground max-w-md">
          Select or create a client to run the cyber security questionnaire.
        </p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  // For multi-site clients with a specific site selected, the site is its
  // own scope (scopeId = siteId) so each site gets an independent cyber
  // score. "All sites" (master view) has no single shared question set to
  // answer across every site - each site's questionnaire is answered
  // independently - so it shows a per-site maturity rollup instead of a
  // (meaningless, cross-site) editable form.
  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;

  if (client.isMultiSite && !site) {
    const sites = await getSitesForClient(client.id);
    const rollup: SiteRollupRow[] = await Promise.all(
      sites.map(async (s) => {
        const answers = await prisma.cyberAssessmentAnswer.findMany({
          where: { scopeId: s.id },
          select: { questionKey: true, score: true },
        });
        const score = computeQuestionnaireScore(
          Object.fromEntries(answers.map((a) => [a.questionKey, a.score]))
        );
        return {
          siteId: s.id,
          siteName: s.name,
          percentage: score.percentage,
          maturityGrade: getMaturityGrade(score.overallPoints, score.totalPoints),
          answeredCount: score.answeredCount,
          questionCount: score.questionCount,
        };
      })
    );
    return <CyberSitesRollup clientName={client.name} sites={rollup} />;
  }

  const scopeId = site?.id ?? client.id;
  const siteId = site?.id ?? null;

  const [answers, projects] = await Promise.all([
    prisma.cyberAssessmentAnswer.findMany({ where: { scopeId } }),
    prisma.project.findMany({
      where: { clientId: client.id },
      select: { id: true, name: true, siteId: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const remediationProgress = await getCyberRemediationProgress(
    client.id,
    siteId,
    answers.map((answer) => ({ questionKey: answer.questionKey, score: answer.score }))
  );
  return (
    <div className="space-y-4">
      <CyberRemediationProgressCard progress={remediationProgress} />
      <CyberQuestionnaire
        clientId={client.id}
        scopeId={scopeId}
        siteId={siteId}
        clientName={site ? `${client.name} — ${site.name}` : client.name}
        initialAnswers={answers.map((a) => ({
          questionKey: a.questionKey,
          score: a.score,
          notes: a.notes,
        }))}
        projects={projects}
      />
    </div>
  );
}
