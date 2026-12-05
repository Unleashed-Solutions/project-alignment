import { CYBER_QUESTIONNAIRE } from "@/lib/cyber-questionnaire";
import { prisma } from "@/lib/prisma";

export type BackupDrImplementation = "installed" | "missing" | "not-audited";

export interface BackupDrStatus {
  key: string;
  label: string;
  sourceType: "vcto" | "cyber-control";
  questionKey: string;
  question: string;
  score: number | null;
  implementation: BackupDrImplementation;
  source: string | null;
  detail: string;
  reason: string;
}

export const BACKUP_DR_QUESTION_KEYS = [
  "cw-2-1",
  "cw-4-1",
  "dr-1-1",
  "dr-3-1",
  "dr-3-2",
  "nw-3-4",
] as const;

const BACKUP_DR_QUESTION_LABELS: Record<(typeof BACKUP_DR_QUESTION_KEYS)[number], string> = {
  "cw-2-1": "BC plan",
  "cw-4-1": "BC testing",
  "dr-1-1": "Backup plan",
  "dr-3-1": "DR plan",
  "dr-3-2": "RTO / RPO",
  "nw-3-4": "Secondary internet",
};

type BackupDrControl = {
  controlArea: string;
  installed: boolean | null;
  status: string | null;
  solutionSupplier: string | null;
  coverage: string | null;
  actionsRequired: string | null;
  evidenceNotes: string | null;
};

function meaningfulText(value: string | null | undefined) {
  if (!value) return false;
  const normalised = value.trim().toLowerCase();
  return normalised.length > 0 && !["n/a", "na", "none", "no", "unknown", "tbc", "tbd"].includes(normalised);
}

function localBackupControlMatch(controlArea: string) {
  return (
    controlArea.includes("local backup") ||
    controlArea.includes("local back-up") ||
    controlArea.includes("server backup") ||
    controlArea.includes("server back-up") ||
    controlArea.includes("workload backup") ||
    controlArea.includes("workload back-up")
  );
}

function cloudBackupControlMatch(controlArea: string) {
  return (
    controlArea.includes("cloud backup") ||
    controlArea.includes("cloud back-up") ||
    controlArea.includes("saas backup") ||
    controlArea.includes("saas back-up") ||
    controlArea.includes("microsoft 365 backup") ||
    controlArea.includes("microsoft 365 back-up") ||
    controlArea.includes("office 365 backup") ||
    controlArea.includes("office 365 back-up") ||
    controlArea.includes("m365 backup") ||
    controlArea.includes("365 backup") ||
    controlArea.includes("google workspace backup") ||
    controlArea.includes("google backup")
  );
}

function disasterRecoveryControlMatch(controlArea: string) {
  return (
    controlArea.includes("disaster recovery") ||
    controlArea.includes("dr plan") ||
    controlArea.includes("business continuity") ||
    controlArea.includes("rto") ||
    controlArea.includes("rpo") ||
    controlArea.includes("failover")
  );
}

function implementationFromScore(score: number | null | undefined): BackupDrImplementation {
  if (score == null) return "not-audited";
  return score >= 4 ? "installed" : "missing";
}

function implementationFromControl(control: Pick<BackupDrControl, "installed" | "status" | "solutionSupplier"> | null): BackupDrImplementation {
  if (!control) return "not-audited";
  if (control.installed === true) return "installed";
  if (control.installed === null && control.status === "COMPLETE") return "installed";
  if (control.installed === null && meaningfulText(control.solutionSupplier) && control.status !== "IN_PROGRESS") return "installed";
  return "missing";
}

function reasonForScore(score: number | null | undefined, question: string): string {
  if (score == null) return `Reason flagged - "${question}" has not been scored in the VCTO questionnaire.`;
  if (score >= 4) return `Not flagged - "${question}" is scored ${score}/5.`;
  return `Reason flagged - "${question}" is scored ${score}/5 and needs remediation.`;
}

function reasonForControl(control: BackupDrControl | null, label: string): string {
  if (!control) return `Reason flagged - no ${label} Cyber Control was found in the audit.`;
  if (control.installed === true) return `Not flagged - ${label} Cyber Control is installed.`;
  if (control.installed === null && control.status === "COMPLETE") return `Not flagged - ${label} Cyber Control is marked Complete.`;
  if (control.installed === null && meaningfulText(control.solutionSupplier) && control.status !== "IN_PROGRESS") {
    return `Not flagged - ${label} Cyber Control has supplier evidence recorded.`;
  }
  if (control.installed === false) return `Reason flagged - ${label} Cyber Control is not installed.`;
  if (control.status === "IN_PROGRESS") return `Reason flagged - ${label} Cyber Control is partially implemented or in progress.`;
  return `Reason flagged - ${label} Cyber Control installation status is unconfirmed.`;
}

function bestImplementation(evidence: BackupDrImplementation[]): BackupDrImplementation {
  if (evidence.includes("installed")) return "installed";
  if (evidence.includes("missing")) return "missing";
  return "not-audited";
}

function controlDetail(control: BackupDrControl): string {
  return [
    `Cyber Control: ${control.controlArea}`,
    control.solutionSupplier ? `Solution: ${control.solutionSupplier}` : null,
    control.coverage ? `Coverage: ${control.coverage}` : null,
    control.actionsRequired ? `Actions: ${control.actionsRequired}` : null,
    control.evidenceNotes ? `Evidence: ${control.evidenceNotes}` : null,
  ].filter(Boolean).join(" | ");
}

function cyberControlBackupDrStatus({
  key,
  label,
  question,
  controls,
}: {
  key: string;
  label: string;
  question: string;
  controls: BackupDrControl[];
}): BackupDrStatus {
  const controlEvidence = controls.map(implementationFromControl);
  const implementation = controlEvidence.length > 0 ? bestImplementation(controlEvidence) : "not-audited";
  const preferredControl =
    controls.find((control) => implementationFromControl(control) === implementation) ??
    controls[0] ??
    null;

  return {
    key,
    label,
    sourceType: "cyber-control",
    questionKey: key,
    question,
    score: null,
    implementation,
    source: preferredControl?.controlArea ?? "Cyber Controls audit",
    detail: controls.length > 0
      ? controls.map(controlDetail).join(" || ")
      : `No mapped ${label} Cyber Control found.`,
    reason: reasonForControl(preferredControl, label),
  };
}

export async function getBackupDrStatuses(clientId: string, siteId: string | null, scopeId: string): Promise<BackupDrStatus[]> {
  const questions = CYBER_QUESTIONNAIRE.filter((question) =>
    BACKUP_DR_QUESTION_KEYS.includes(question.key as (typeof BACKUP_DR_QUESTION_KEYS)[number])
  );
  const [answers, backupDrControls] = await Promise.all([
    prisma.cyberAssessmentAnswer.findMany({
      where: { clientId, scopeId, questionKey: { in: [...BACKUP_DR_QUESTION_KEYS] } },
      select: { questionKey: true, score: true, notes: true },
    }),
    prisma.cyberControl.findMany({
      where: {
        clientId,
        ...(siteId ? { siteId } : {}),
        OR: [
          { controlArea: { contains: "local backup" } },
          { controlArea: { contains: "local back-up" } },
          { controlArea: { contains: "server backup" } },
          { controlArea: { contains: "server back-up" } },
          { controlArea: { contains: "workload backup" } },
          { controlArea: { contains: "workload back-up" } },
          { controlArea: { contains: "cloud backup" } },
          { controlArea: { contains: "cloud back-up" } },
          { controlArea: { contains: "saas backup" } },
          { controlArea: { contains: "saas back-up" } },
          { controlArea: { contains: "microsoft 365 backup" } },
          { controlArea: { contains: "microsoft 365 back-up" } },
          { controlArea: { contains: "office 365 backup" } },
          { controlArea: { contains: "office 365 back-up" } },
          { controlArea: { contains: "m365 backup" } },
          { controlArea: { contains: "365 backup" } },
          { controlArea: { contains: "google workspace backup" } },
          { controlArea: { contains: "google backup" } },
          { controlArea: { contains: "disaster recovery" } },
          { controlArea: { contains: "dr plan" } },
          { controlArea: { contains: "business continuity" } },
          { controlArea: { contains: "rto" } },
          { controlArea: { contains: "rpo" } },
          { controlArea: { contains: "failover" } },
        ],
      },
      select: {
        controlArea: true,
        installed: true,
        status: true,
        solutionSupplier: true,
        coverage: true,
        actionsRequired: true,
        evidenceNotes: true,
      },
      orderBy: { controlArea: "asc" },
    }),
  ]);
  const answersByQuestion = new Map(answers.map((answer) => [answer.questionKey, answer]));
  const controls = backupDrControls.map((control) => ({ ...control, controlAreaLower: control.controlArea.toLowerCase() }));
  const vctoStatuses = questions.map((question) => {
    const answer = answersByQuestion.get(question.key);
    const implementation = implementationFromScore(answer?.score);
    return {
      key: question.key,
      label: BACKUP_DR_QUESTION_LABELS[question.key as (typeof BACKUP_DR_QUESTION_KEYS)[number]],
      sourceType: "vcto" as const,
      questionKey: question.key,
      question: question.question,
      score: answer?.score ?? null,
      implementation,
      source: `VCTO questionnaire ${question.key}`,
      detail: answer?.notes || question.description,
      reason: reasonForScore(answer?.score, question.question),
    };
  });

  return [
    cyberControlBackupDrStatus({
      key: "local-backup",
      label: "Local backup",
      question: "Local backup Cyber Control",
      controls: controls.filter((control) => localBackupControlMatch(control.controlAreaLower)),
    }),
    cyberControlBackupDrStatus({
      key: "cloud-backup",
      label: "Cloud backup",
      question: "Cloud backup Cyber Control",
      controls: controls.filter((control) => cloudBackupControlMatch(control.controlAreaLower)),
    }),
    cyberControlBackupDrStatus({
      key: "disaster-recovery",
      label: "Disaster recovery",
      question: "Disaster Recovery Cyber Control",
      controls: controls.filter((control) => disasterRecoveryControlMatch(control.controlAreaLower)),
    }),
    ...vctoStatuses,
  ];
}
