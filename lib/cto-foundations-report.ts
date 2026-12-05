import { CYBER_QUESTIONNAIRE, getQuestionFrameworks } from "@/lib/cyber-questionnaire";
import type { BrilliantBasicStatus } from "@/lib/flagged-items";
import type { BackupDrStatus } from "@/lib/backup-dr";

export type FoundationState = "Excellent" | "Pass" | "Review" | "Fail" | "Not recorded" | "Unknown";
export interface FoundationEvidence {
  key: string;
  label: string;
  state: FoundationState;
  evidence: string;
}
export interface FoundationComponent {
  title: string;
  rows: FoundationEvidence[];
}
export interface FoundationReportScope {
  clientId: string;
  siteId: string | null;
  name: string;
  components: FoundationComponent[];
}

function scoreState(score: number | null | undefined): FoundationState {
  if (score == null) return "Not recorded";
  return score === 5 ? "Excellent" : score === 4 ? "Pass" : score === 3 ? "Review" : "Fail";
}

export function buildFoundationComponents(
  answers: Array<{ questionKey: string; score: number | null; notes: string | null }>,
  basics: BrilliantBasicStatus[],
  backup: BackupDrStatus[],
): FoundationComponent[] {
  const byKey = new Map(answers.map(answer => [answer.questionKey, answer]));
  const questionnaire = CYBER_QUESTIONNAIRE.map(question => {
    const answer = byKey.get(question.key);
    return {
      key: question.key,
      label: question.question,
      state: scoreState(answer?.score),
      evidence: [`CTO Questionnaire ${question.key}`, `Score: ${answer?.score ?? "Not recorded"}/5`, answer?.notes ?? "No supporting note recorded."].join("\n"),
    };
  });
  const readiness = CYBER_QUESTIONNAIRE.flatMap(question => {
    const frameworks = getQuestionFrameworks(question).filter(f => f === "cyber-essentials" || f === "cyber-essentials-plus");
    if (!frameworks.length) return [];
    const answer = byKey.get(question.key);
    return [{
      key: question.key,
      label: question.question,
      state: scoreState(answer?.score),
      evidence: `${frameworks.map(f => f === "cyber-essentials" ? "Cyber Essentials" : "Cyber Essentials Plus").join(" / ")}\nQuestionnaire-derived readiness, not certification or independent assurance.\n${answer?.notes || "No supporting note recorded."}`,
    }];
  });
  return [
    { title: "CTO Questionnaire", rows: questionnaire },
    { title: "Cyber Essentials Readiness", rows: readiness },
    { title: "Brilliant Basics", rows: basics.map(basic => ({
      key: basic.key, label: basic.label,
      state: basic.implementation === "installed" ? "Pass" : basic.implementation === "partial" ? "Review" : basic.implementation === "missing" ? "Fail" : basic.implementation === "unknown" ? "Unknown" : "Not recorded",
      evidence: [basic.controlArea || "No mapped Cyber Control recorded.", basic.solutionSupplier && `Supplier: ${basic.solutionSupplier}`, basic.coverage && `Coverage: ${basic.coverage}`, basic.status && `Recorded status: ${basic.status}`, basic.riskRating && `Risk: ${basic.riskRating}`].filter(Boolean).join("\n"),
    })) },
    { title: "Backup and DR", rows: backup.map(item => ({
      key: item.key, label: item.label,
      state: item.implementation === "not-audited" ? "Not recorded" : item.sourceType === "vcto" ? scoreState(item.score) : item.implementation === "installed" ? "Pass" : "Fail",
      evidence: [item.source || "Source not recorded", item.question, item.detail, item.reason].join("\n"),
    })) },
  ];
}

export function foundationCapture(component: FoundationComponent) {
  return {
    recorded: component.rows.filter(row => row.state !== "Not recorded" && row.state !== "Unknown").length,
    total: component.rows.length,
  };
}
