import {
  CYBER_QUESTIONNAIRE,
  QUESTIONNAIRE_SECTIONS,
  getQuestionFrameworks,
  type QuestionnaireLevel,
  type QuestionnaireSectionSlug,
} from "@/lib/cyber-questionnaire";

/**
 * Scoring model:
 *  - Dual incentive on every question:
 *      question points = answer score (1-5) × question level weight (1-5)
 *    This rewards both stronger answers and stronger maturity levels.
 *  - Per-level mastery bonuses (all-or-nothing, every question in that level
 *    must be scored 4 or 5):
 *      L1 +11, L2 +17, L3 +23, L4 +29, L5 +35
 *  - Core assessment max (question points + mastery bonuses) is exactly 1,000
 *    for the current 78-question bank.
 *  - On top of that core score, certification bonuses remain:
 *      Cyber Essentials +100, Cyber Essentials Plus +150.
 */

export const POINTS_PER_ANSWER_LEVEL: Record<QuestionnaireLevel, number> = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
};

/** Question level → points multiplier. Level 1 = ×1, Level 5 = ×5. */
export const LEVEL_MULTIPLIERS: Record<QuestionnaireLevel, number> = {
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
};

export const MAX_POINTS_PER_QUESTION = 5;

export const LEVEL_MASTERY_BONUS: Record<QuestionnaireLevel, number> = {
  1: 11,
  2: 17,
  3: 23,
  4: 29,
  5: 35,
};

/** Returns the maximum weighted points for a question at the given level. */
export function maxPointsForLevel(level: QuestionnaireLevel): number {
  return MAX_POINTS_PER_QUESTION * LEVEL_MULTIPLIERS[level];
}

/** Returns the weighted points earned for a given answer at the given question level. */
export function earnedPointsForAnswer(score: QuestionnaireLevel, level: QuestionnaireLevel): number {
  return (POINTS_PER_ANSWER_LEVEL[score] ?? 0) * LEVEL_MULTIPLIERS[level];
}

export const CYBER_ESSENTIALS_BLANKET_BONUS = 100;
export const CYBER_ESSENTIALS_PLUS_BLANKET_BONUS = 150;

export interface AnswerLookup {
  [questionKey: string]: number | null | undefined; // 1-5 confidence score, or null/undefined if unanswered
}

export interface SectionScore {
  section: QuestionnaireSectionSlug;
  label: string;
  maxPoints: number;
  earnedPoints: number;
  questionCount: number;
  answeredCount: number;
}

export interface LevelBreakdown {
  level: QuestionnaireLevel;
  questionCount: number;
  answeredCount: number;
  /** Average confidence score (1-5) across answered questions at this level, or null if none answered. */
  averageScore: number | null;
  /** True when all questions in this level are scored 4/5 (green). */
  masteryAchieved: boolean;
  masteryBonusEarned: number;
  masteryBonusMax: number;
}

export interface BonusQuestionGap {
  key: string;
  section: QuestionnaireSectionSlug;
  sectionLabel: string;
  question: string;
  level: QuestionnaireLevel;
  score: number | null;
}

export interface BonusQuestionPass {
  key: string;
  section: QuestionnaireSectionSlug;
  sectionLabel: string;
  question: string;
  level: QuestionnaireLevel;
  score: number;
}

export interface BonusScore {
  framework: "cyber-essentials" | "cyber-essentials-plus";
  label: string;
  /** Flat bonus on offer (100 for CE, 150 for CE+), or 0 if this estate has no questions mapped to this framework. */
  maxPoints: number;
  /** Either 0 or maxPoints - this is an all-or-nothing blanket bonus, never partial. */
  earnedPoints: number;
  /** True once every mapped question is answered and scored 4 or 5 (green). */
  achieved: boolean;
  questionCount: number;
  answeredCount: number;
  /** How many of this framework's questions are currently scored 4 or 5. */
  greenCount: number;
  /** Mapped questions already scored 4 or 5 for CE / CE+. */
  passingQuestions: BonusQuestionPass[];
  /** Mapped questions still blocking the all-or-nothing CE / CE+ bonus. */
  failingQuestions: BonusQuestionGap[];
}

export interface QuestionnaireScoreResult {
  /** Grand total actually achieved: core assessment (out of 1000) + certification bonus points. */
  overallPoints: number;
  /** Total marks on offer: assessment max (1000) + bonus max on offer. */
  totalPoints: number;
  percentage: number;
  /** Overall assessment only (question points + mastery bonuses), before certification bonuses. */
  assessmentEarnedPoints: number;
  /** Overall assessment max (base question max + mastery bonuses), excludes certification bonuses. */
  assessmentMaxPoints: number;
  sections: SectionScore[];
  levels: LevelBreakdown[];
  questionCount: number;
  answeredCount: number;
  /** Cyber Essentials / Cyber Essentials Plus blanket bonuses, shown as their own separate breakdown. */
  bonuses: BonusScore[];
  /** Sum of bonuses[].earnedPoints - kept for existing callers expecting a single bonus figure. */
  bonusPoints: number;
  /** Sum of bonuses[].maxPoints - kept for existing callers expecting a single bonus max figure. */
  maxBonusPoints: number;
  /**
   * Assessment score normalised to a 0–1,000 scale (excludes bonuses).
   * Always use this for display — it's the "X out of 1,000" the user sees.
   */
  displayScore: number;
  /** Always 1,000 — the normalised ceiling for the base assessment. */
  displayMax: 1000;
}

export function computeQuestionnaireScore(answers: AnswerLookup): QuestionnaireScoreResult {
  const sections: SectionScore[] = QUESTIONNAIRE_SECTIONS.map((sectionInfo) => {
    const questions = CYBER_QUESTIONNAIRE.filter((q) => q.section === sectionInfo.slug);

    let earned = 0;
    let answeredCount = 0;
    for (const q of questions) {
      const score = answers[q.key];
      if (score == null) continue;
      answeredCount += 1;
      earned += earnedPointsForAnswer(score as QuestionnaireLevel, q.level);
    }

    return {
      section: sectionInfo.slug,
      label: sectionInfo.label,
      maxPoints: questions.reduce((sum, q) => sum + maxPointsForLevel(q.level), 0),
      earnedPoints: earned,
      questionCount: questions.length,
      answeredCount,
    };
  });

  const levels: LevelBreakdown[] = ([1, 2, 3, 4, 5] as QuestionnaireLevel[]).map((level) => {
    const questions = CYBER_QUESTIONNAIRE.filter((q) => q.level === level);
    const answeredScores = questions
      .map((q) => answers[q.key])
      .filter((s): s is number => s != null);
    const masteryAchieved =
      questions.length > 0 &&
      questions.every((q) => {
        const score = answers[q.key];
        return score != null && score >= 4;
      });
    const masteryBonusMax = LEVEL_MASTERY_BONUS[level];
    const masteryBonusEarned = masteryAchieved ? masteryBonusMax : 0;
    return {
      level,
      questionCount: questions.length,
      answeredCount: answeredScores.length,
      averageScore:
        answeredScores.length > 0
          ? answeredScores.reduce((a, b) => a + b, 0) / answeredScores.length
          : null,
      masteryAchieved,
      masteryBonusEarned,
      masteryBonusMax,
    };
  });

  const baseAssessmentEarned = sections.reduce((sum, s) => sum + s.earnedPoints, 0);
  const baseAssessmentMax = CYBER_QUESTIONNAIRE.reduce((sum, q) => sum + maxPointsForLevel(q.level), 0);
  const masteryBonusEarnedTotal = levels.reduce((sum, l) => sum + l.masteryBonusEarned, 0);
  const masteryBonusMaxTotal = levels.reduce((sum, l) => sum + l.masteryBonusMax, 0);

  const assessmentEarnedPoints = baseAssessmentEarned + masteryBonusEarnedTotal;
  const assessmentMaxPoints = baseAssessmentMax + masteryBonusMaxTotal;

  // Cyber Essentials / Cyber Essentials Plus blanket bonuses - all-or-nothing,
  // evaluated independently of the per-question + mastery scoring above.
  const bonusDefs: { framework: BonusScore["framework"]; label: string; maxPoints: number }[] = [
    { framework: "cyber-essentials", label: "Cyber Essentials", maxPoints: CYBER_ESSENTIALS_BLANKET_BONUS },
    { framework: "cyber-essentials-plus", label: "Cyber Essentials Plus", maxPoints: CYBER_ESSENTIALS_PLUS_BLANKET_BONUS },
  ];

  const bonuses: BonusScore[] = bonusDefs.map(({ framework, label, maxPoints }) => {
    const questions = CYBER_QUESTIONNAIRE.filter((q) => getQuestionFrameworks(q).includes(framework));
    let answeredCount = 0;
    let greenCount = 0;
    const passingQuestions: BonusQuestionPass[] = [];
    const failingQuestions: BonusQuestionGap[] = [];
    for (const q of questions) {
      const score = answers[q.key];
      if (score != null) answeredCount += 1;
      if (score != null && score >= 4) {
        greenCount += 1;
        const section = QUESTIONNAIRE_SECTIONS.find((s) => s.slug === q.section);
        passingQuestions.push({
          key: q.key,
          section: q.section,
          sectionLabel: section?.label ?? q.section,
          question: q.question,
          level: q.level,
          score,
        });
      } else {
        const section = QUESTIONNAIRE_SECTIONS.find((s) => s.slug === q.section);
        failingQuestions.push({
          key: q.key,
          section: q.section,
          sectionLabel: section?.label ?? q.section,
          question: q.question,
          level: q.level,
          score: score ?? null,
        });
      }
    }
    const questionCount = questions.length;
    const achieved = questionCount > 0 && greenCount === questionCount;
    return {
      framework,
      label,
      maxPoints: questionCount > 0 ? maxPoints : 0,
      earnedPoints: achieved ? maxPoints : 0,
      achieved,
      questionCount,
      answeredCount,
      greenCount,
      passingQuestions,
      failingQuestions,
    };
  });

  const totalBonusEarned = bonuses.reduce((sum, b) => sum + b.earnedPoints, 0);
  const totalBonusMax = bonuses.reduce((sum, b) => sum + b.maxPoints, 0);

  const totalPoints = assessmentMaxPoints + totalBonusMax;
  const overallPoints = assessmentEarnedPoints + totalBonusEarned;

  const questionCount = CYBER_QUESTIONNAIRE.length;
  const answeredCount = sections.reduce((sum, s) => sum + s.answeredCount, 0);

  return {
    overallPoints,
    totalPoints,
    percentage: assessmentMaxPoints > 0 ? Math.round((assessmentEarnedPoints / assessmentMaxPoints) * 100) : 0,
    assessmentEarnedPoints,
    assessmentMaxPoints,
    sections,
    levels,
    questionCount,
    answeredCount,
    bonuses,
    bonusPoints: totalBonusEarned,
    maxBonusPoints: totalBonusMax,
    displayScore: Math.round(assessmentEarnedPoints),
    displayMax: 1000 as const,
  };
}

/**
 * Combines several independent per-scope questionnaire scores (e.g. one per
 * site of a multi-site client) into a single estate-wide rollup by summing
 * earned/max points across scopes. Each site answers the same 78-question
 * bank independently (there's no single shared answer set to look up under
 * the parent client), so "aggregate" here means "add every site's own
 * assessment together", not "look up one shared record". Blanket CE/CE+
 * bonuses are only counted as achieved in the rollup if every scope achieved
 * them individually - there's no partial credit at the group level either.
 */
export function aggregateQuestionnaireScores(scores: QuestionnaireScoreResult[]): QuestionnaireScoreResult {
  if (scores.length === 0) return computeQuestionnaireScore({});

  const sections: SectionScore[] = QUESTIONNAIRE_SECTIONS.map((sectionInfo, i) => {
    const matching = scores.map((s) => s.sections[i]);
    return {
      section: sectionInfo.slug,
      label: sectionInfo.label,
      maxPoints: matching.reduce((sum, s) => sum + s.maxPoints, 0),
      earnedPoints: matching.reduce((sum, s) => sum + s.earnedPoints, 0),
      questionCount: matching.reduce((sum, s) => sum + s.questionCount, 0),
      answeredCount: matching.reduce((sum, s) => sum + s.answeredCount, 0),
    };
  });

  const assessmentEarnedPoints = sections.reduce((sum, s) => sum + s.earnedPoints, 0);
  const assessmentMaxPoints = sections.reduce((sum, s) => sum + s.maxPoints, 0);

  const bonuses: BonusScore[] = scores[0].bonuses.map((_, i) => {
    const matching = scores.map((s) => s.bonuses[i]);
    const maxPoints = matching.reduce((sum, b) => sum + b.maxPoints, 0);
    const earnedPoints = matching.reduce((sum, b) => sum + b.earnedPoints, 0);
    return {
      framework: matching[0].framework,
      label: matching[0].label,
      maxPoints,
      earnedPoints,
      achieved: maxPoints > 0 && earnedPoints === maxPoints,
      questionCount: matching.reduce((sum, b) => sum + b.questionCount, 0),
      answeredCount: matching.reduce((sum, b) => sum + b.answeredCount, 0),
      greenCount: matching.reduce((sum, b) => sum + b.greenCount, 0),
      passingQuestions: matching.flatMap((b) => b.passingQuestions),
      failingQuestions: matching.flatMap((b) => b.failingQuestions),
    };
  });

  const totalBonusEarned = bonuses.reduce((sum, b) => sum + b.earnedPoints, 0);
  const totalBonusMax = bonuses.reduce((sum, b) => sum + b.maxPoints, 0);
  const totalPoints = assessmentMaxPoints + totalBonusMax;
  const overallPoints = assessmentEarnedPoints + totalBonusEarned;

  const levels: LevelBreakdown[] = ([1, 2, 3, 4, 5] as QuestionnaireLevel[]).map((level, i) => {
    const matching = scores.map((s) => s.levels[i]);
    const questionCount = matching.reduce((sum, l) => sum + l.questionCount, 0);
    const answeredCount = matching.reduce((sum, l) => sum + l.answeredCount, 0);
    const weightedSum = matching.reduce((sum, l) => sum + (l.averageScore ?? 0) * l.answeredCount, 0);
    return {
      level,
      questionCount,
      answeredCount,
      averageScore: answeredCount > 0 ? weightedSum / answeredCount : null,
      masteryAchieved: matching.length > 0 && matching.every((l) => l.masteryAchieved),
      masteryBonusEarned: matching.reduce((sum, l) => sum + l.masteryBonusEarned, 0),
      masteryBonusMax: matching.reduce((sum, l) => sum + l.masteryBonusMax, 0),
    };
  });

  const questionCount = sections.reduce((sum, s) => sum + s.questionCount, 0);
  const answeredCount = sections.reduce((sum, s) => sum + s.answeredCount, 0);

  return {
    overallPoints,
    totalPoints,
    percentage: totalPoints > 0 ? Math.round((overallPoints / totalPoints) * 100) : 0,
    assessmentEarnedPoints,
    assessmentMaxPoints,
    sections,
    levels,
    questionCount,
    answeredCount,
    bonuses,
    bonusPoints: totalBonusEarned,
    maxBonusPoints: totalBonusMax,
    displayScore: assessmentMaxPoints > 0 ? Math.round((assessmentEarnedPoints / assessmentMaxPoints) * 1000) : 0,
    displayMax: 1000 as const,
  };
}

/** Traffic-light band for an overall/section score, based on percentage of max achieved. */
export type ScoreBand = "red" | "orange" | "green";

export function getScoreBand(earnedPoints: number, maxPoints: number): ScoreBand {
  if (maxPoints <= 0) return "red";
  const pct = earnedPoints / maxPoints;
  if (pct >= 0.8) return "green";
  if (pct >= 0.5) return "orange";
  return "red";
}

/**
 * 5-tier maturity grading, as specified by the client on a 0-1000 point
 * scale: 100 = Very Poor, 300 = Poor, 500 = Average, 700 = Good, 900+ =
 * Excellent. Those reference points sit at the midpoint of five equal
 * 20%-wide bands, so grading is done by percentage of max points - this
 * lets the same five grades apply consistently to the overall 1000-point
 * score AND to each section's own point pool (each section maxes at 200,
 * i.e. 1000 / 5 sections, so the same 0-100% bands line up either way).
 */
export type MaturityGrade = "very-poor" | "poor" | "average" | "good" | "excellent";

export const MATURITY_GRADE_LABELS: Record<MaturityGrade, string> = {
  "very-poor": "Very Poor",
  poor: "Poor",
  average: "Average",
  good: "Good",
  excellent: "Excellent",
};

export function getMaturityGrade(earnedPoints: number, maxPoints: number): MaturityGrade {
  if (maxPoints <= 0) return "very-poor";
  const pct = earnedPoints / maxPoints;
  if (pct < 0.2) return "very-poor";
  if (pct < 0.4) return "poor";
  if (pct < 0.6) return "average";
  if (pct < 0.8) return "good";
  return "excellent";
}

export const MATURITY_GRADE_CLASSES: Record<MaturityGrade, string> = {
  "very-poor": "bg-red-600/15 text-red-700 dark:text-red-400 border-red-600/30",
  poor: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
  average: "bg-amber-400/15 text-amber-700 dark:text-amber-400 border-amber-400/30",
  good: "bg-lime-500/15 text-lime-700 dark:text-lime-400 border-lime-500/30",
  excellent: "bg-green-600/15 text-green-700 dark:text-green-400 border-green-600/30",
};

export const MATURITY_GRADE_BAR_CLASSES: Record<MaturityGrade, string> = {
  "very-poor": "bg-red-600",
  poor: "bg-orange-500",
  average: "bg-amber-400",
  good: "bg-lime-500",
  excellent: "bg-green-600",
};

/**
 * Per-answer confidence colour, as specified: 1 = black (not implemented),
 * 2 = red, 3 = orange, 4-5 = green. Used for the score picker/badges in the
 * questionnaire UI (distinct from the points-based ScoreBand above, which
 * is used for overall/section maturity).
 */
export type AnswerBand = "black" | "red" | "orange" | "green";

export function getAnswerBand(score: number | null | undefined): AnswerBand | null {
  if (score == null) return null;
  if (score === 1) return "black";
  if (score === 2) return "red";
  if (score === 3) return "orange";
  return "green";
}

export const ANSWER_BAND_CLASSES: Record<AnswerBand, string> = {
  black: "bg-slate-900/15 text-slate-900 dark:bg-slate-100/15 dark:text-slate-200 border-slate-900/30 dark:border-slate-100/30",
  red: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  orange: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
  green: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
};

/** @deprecated Use SCORE_BAND_CLASSES for section/overall bands, or ANSWER_BAND_CLASSES for per-question scores. Kept for any remaining callers expecting the old 3-tier shape. */
export const SCORE_BAND_CLASSES: Record<ScoreBand, string> = {
  red: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
  orange: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
  green: "bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30",
};
