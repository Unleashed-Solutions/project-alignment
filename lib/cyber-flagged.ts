import { prisma } from "@/lib/prisma";
import {
  CYBER_QUESTIONNAIRE,
  QUESTIONNAIRE_SECTIONS,
  type QuestionnaireLevel,
  type QuestionnaireSectionSlug,
} from "@/lib/cyber-questionnaire";
import { getAnswerBand } from "@/lib/cyber-score";

/**
 * A cyber questionnaire answer that needs attention (self-scored 1-3, i.e.
 * "red" or "orange"), shaped so it can be dropped into a Project alongside
 * audit flagged items. `id` is the question's key, used as
 * ProjectTask.sourceItemId with origin = CYBER_QUESTIONNAIRE (sourceCategory
 * is left null - these aren't tied to one of the 6 asset categories).
 */
export interface FlaggedQuestionnaireItem {
  id: string;
  category: "cyber-questionnaire";
  categoryLabel: string;
  section: QuestionnaireSectionSlug;
  sectionLabel: string;
  level: QuestionnaireLevel;
  clientId: string;
  title: string;
  subtitle: string | null;
  riskRating: string | null;
  score: number;
  updatedAt: string;
}

const SECTION_LABELS: Record<QuestionnaireSectionSlug, string> = Object.fromEntries(
  QUESTIONNAIRE_SECTIONS.map((s) => [s.slug, s.label])
) as Record<QuestionnaireSectionSlug, string>;

/** Answers scored 1-3 ("red" or "orange") for a client/site scope - these are the questionnaire's "flagged items". */
export async function getFlaggedQuestionnaireItems(scopeId: string, clientId: string): Promise<FlaggedQuestionnaireItem[]> {
  const answers = await prisma.cyberAssessmentAnswer.findMany({
    where: { scopeId, score: { lte: 3 } },
  });

  const questionMap = new Map(CYBER_QUESTIONNAIRE.map((q) => [q.key, q]));

  return answers
    .map((a) => {
      const question = questionMap.get(a.questionKey);
      if (!question || a.score == null) return null;
      const band = getAnswerBand(a.score);
      const item: FlaggedQuestionnaireItem = {
        id: question.key,
        category: "cyber-questionnaire",
        categoryLabel: "Cyber Questionnaire",
        section: question.section,
        sectionLabel: SECTION_LABELS[question.section],
        level: question.level,
        clientId,
        title: question.question,
        subtitle: question.description,
        riskRating: band ? `Score ${a.score}/5` : null,
        score: a.score,
        updatedAt: a.updatedAt.toISOString(),
      };
      return item;
    })
    .filter((i): i is FlaggedQuestionnaireItem => i !== null)
    .sort((a, b) => a.score - b.score);
}
