import { prisma } from "@/lib/prisma";
import { computeQuestionnaireScore } from "@/lib/cyber-score";
import type { BrilliantBasicStatus } from "@/lib/flagged-items";

export type ReadinessSeverity = "critical" | "high" | "medium";
export type ReadinessSource = "VCTO Questionnaire";
export type ReadinessRequirement = "cyber-essentials" | "cyber-essentials-plus" | "both";

export interface CyberEssentialsReadinessItem {
  id: string;
  source: ReadinessSource;
  requirement: ReadinessRequirement;
  title: string;
  detail: string;
  severity: ReadinessSeverity;
  action: string;
  isConflict?: boolean;
}

export interface CyberEssentialsReadinessSummary {
  scopeId: string;
  clientId: string;
  siteId: string | null;
  scopeName: string;
  ceGreenCount: number;
  ceQuestionCount: number;
  cePlusGreenCount: number;
  cePlusQuestionCount: number;
  passingItems: CyberEssentialsReadinessItem[];
  blockers: CyberEssentialsReadinessItem[];
}

export async function getCyberEssentialsReadiness(
  clientId: string,
  siteId: string | null,
  scopeId: string,
  scopeName: string,
  _basics: BrilliantBasicStatus[]
): Promise<CyberEssentialsReadinessSummary> {
  void _basics;
  const answers = await prisma.cyberAssessmentAnswer.findMany({ where: { scopeId }, select: { questionKey: true, score: true } });
  void clientId;
  void siteId;

  const score = computeQuestionnaireScore(Object.fromEntries(answers.map((a) => [a.questionKey, a.score])));
  const ceBonus = score.bonuses.find((b) => b.framework === "cyber-essentials");
  const cePlusBonus = score.bonuses.find((b) => b.framework === "cyber-essentials-plus");
  const questionnaireBlockers: CyberEssentialsReadinessItem[] = [
    ...(ceBonus?.failingQuestions ?? []).map((gap) => ({ framework: "Cyber Essentials", gap })),
    ...(cePlusBonus?.failingQuestions ?? []).map((gap) => ({ framework: "Cyber Essentials Plus", gap })),
  ].flatMap(({ framework, gap }) => {
    if (gap.score == null || gap.score > 3) return [];
    return [{
      framework,
      gap: { ...gap, score: gap.score },
    }];
  })
    .map(({ framework, gap }) => ({
      id: `${framework === "Cyber Essentials Plus" ? "ce-plus" : "ce"}-question-${gap.key}`,
      source: "VCTO Questionnaire",
      requirement: framework === "Cyber Essentials Plus" ? "cyber-essentials-plus" : "cyber-essentials",
      title: gap.question,
      detail: `${framework} · ${gap.sectionLabel} · Level ${gap.level} · Score ${gap.score}/5`,
      severity: gap.score <= 2 ? "high" : "medium",
      action: "Raise this answer to 4/5 or 5/5 with supporting evidence.",
    }));
  const passingQuestions: Array<{ framework: "Cyber Essentials" | "Cyber Essentials Plus"; question: NonNullable<typeof ceBonus>["passingQuestions"][number] }> = [
    ...(ceBonus?.passingQuestions ?? []).map((question) => ({ framework: "Cyber Essentials" as const, question })),
    ...(cePlusBonus?.passingQuestions ?? []).map((question) => ({ framework: "Cyber Essentials Plus" as const, question })),
  ];
  const questionnairePasses: CyberEssentialsReadinessItem[] = passingQuestions
    .map(({ framework, question }) => ({
      id: `${framework === "Cyber Essentials Plus" ? "ce-plus" : "ce"}-question-pass-${question.key}`,
      source: "VCTO Questionnaire",
      requirement: framework === "Cyber Essentials Plus" ? "cyber-essentials-plus" : "cyber-essentials",
      title: question.question,
      detail: `${framework} · ${question.sectionLabel} · Level ${question.level} · Score ${question.score}/5`,
      severity: "medium",
      action: "Maintain the current evidence position.",
    }));

  return {
    scopeId,
    clientId,
    siteId,
    scopeName,
    ceGreenCount: ceBonus?.greenCount ?? 0,
    ceQuestionCount: ceBonus?.questionCount ?? 0,
    cePlusGreenCount: cePlusBonus?.greenCount ?? 0,
    cePlusQuestionCount: cePlusBonus?.questionCount ?? 0,
    passingItems: questionnairePasses,
    blockers: questionnaireBlockers,
  };
}
