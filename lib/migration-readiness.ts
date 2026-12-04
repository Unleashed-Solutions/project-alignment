import { prisma } from "@/lib/prisma";

export type MigrationHeadlineStatus = "pass" | "partial" | "fail" | "unknown";
export type MigrationHeadlinePlatform = "microsoft" | "google" | "both";
export type MigrationPlatformFilter = "microsoft" | "google" | "other";

export interface MigrationReadinessHeadline {
  id: string;
  manualFindingId?: string;
  isManual?: boolean;
  title: string;
  platform: MigrationHeadlinePlatform;
  status: MigrationHeadlineStatus;
  detail: string;
  action: string;
}

export interface MigrationPreviousExperience {
  scopeId: string;
  teamsWithGuests: number | null;
  classroomTeams: number | null;
  notes: string | null;
}

const REDUNDANT_INTERNET_QUESTION_KEY = "nw-3-4";
const GOOGLE_MIGRATION_TERMS = ["google", "workspace", "gmail", "drive", "classroom"];

function combinedText(...values: unknown[]) {
  return values.filter((value) => value != null).join(" ").toLowerCase();
}

export function detectMigrationPlatform(value: unknown): MigrationPlatformFilter {
  const platform = String(value ?? "").toLowerCase();
  if (
    platform.includes("microsoft") ||
    platform.includes("m365") ||
    platform.includes("office 365") ||
    platform.includes("entra") ||
    platform.includes("azure")
  ) {
    return "microsoft";
  }
  if (
    platform.includes("google") ||
    platform.includes("workspace") ||
    platform.includes("gmail") ||
    platform.includes("drive") ||
    platform.includes("classroom")
  ) {
    return "google";
  }
  return "other";
}

function statusFromInstalled(installed: boolean | null, status: string | null): MigrationHeadlineStatus {
  if (installed === true) return "pass";
  if (installed === false) return "fail";
  if (status === "IN_PROGRESS") return "partial";
  return "unknown";
}

function backupPlatform(control: { controlArea: string; solutionSupplier: string | null; coverage: string | null }): Exclude<MigrationHeadlinePlatform, "both"> | null {
  const text = combinedText(control.controlArea, control.solutionSupplier, control.coverage);
  if (GOOGLE_MIGRATION_TERMS.some((term) => text.includes(term))) return "google";
  if (text.includes("m365") || text.includes("microsoft 365") || text.includes("office 365") || text.includes("exchange")) return "microsoft";
  return null;
}

function bestStatus(statuses: MigrationHeadlineStatus[]): MigrationHeadlineStatus {
  if (statuses.includes("pass")) return "pass";
  if (statuses.includes("partial")) return "partial";
  if (statuses.includes("fail")) return "fail";
  return "unknown";
}

function countStatus(value: number | null): MigrationHeadlineStatus {
  if (value == null) return "unknown";
  return value > 0 ? "partial" : "pass";
}

export async function getMigrationPreviousExperience(scopeId: string): Promise<MigrationPreviousExperience> {
  const record = await prisma.migrationPreviousExperience.findUnique({
    where: { scopeId },
    select: { scopeId: true, teamsWithGuests: true, classroomTeams: true, notes: true },
  });

  return {
    scopeId,
    teamsWithGuests: record?.teamsWithGuests ?? null,
    classroomTeams: record?.classroomTeams ?? null,
    notes: record?.notes ?? null,
  };
}

export async function getMigrationReadinessHeadlines(
  clientId: string,
  siteId: string | null,
  scopeId: string
): Promise<MigrationReadinessHeadline[]> {
  const [backupControls, redundantInternetAnswer, previousExperience, manualFindings] = await Promise.all([
    prisma.cyberControl.findMany({
      where: {
        clientId,
        ...(siteId ? { siteId } : {}),
        OR: [
          { controlArea: { contains: "backup" } },
          { solutionSupplier: { contains: "backup" } },
          { coverage: { contains: "backup" } },
          { controlArea: { contains: "M365" } },
          { controlArea: { contains: "Microsoft 365" } },
          { controlArea: { contains: "Google" } },
          { controlArea: { contains: "Workspace" } },
        ],
      },
      select: { controlArea: true, installed: true, status: true, solutionSupplier: true, coverage: true },
    }),
    prisma.cyberAssessmentAnswer.findUnique({
      where: { scopeId_questionKey: { scopeId, questionKey: REDUNDANT_INTERNET_QUESTION_KEY } },
      select: { score: true, notes: true },
    }),
    getMigrationPreviousExperience(scopeId),
    prisma.migrationCriticalFinding?.findMany({
      where: { scopeId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }) ?? Promise.resolve([]),
  ]);

  const cloudBackupControls = backupControls.filter((control) => backupPlatform(control));
  const backupStatus = bestStatus(cloudBackupControls.map((control) => statusFromInstalled(control.installed, control.status)));
  const platforms = new Set(cloudBackupControls.map(backupPlatform).filter(Boolean));
  const backupPlatformLabel = platforms.size > 1 ? "M365 / Google" : platforms.has("google") ? "Google Workspace" : "Microsoft 365";
  const backupDetail =
    cloudBackupControls.length > 0
      ? cloudBackupControls
          .map((control) =>
            [
              control.controlArea,
              control.solutionSupplier ? `Solution: ${control.solutionSupplier}` : null,
              control.coverage ? `Coverage: ${control.coverage}` : null,
            ].filter(Boolean).join(" - ")
          )
          .join("; ")
      : "No Microsoft 365 or Google Workspace backup control was found in the Cyber Controls audit.";

  const redundantInternetScore = redundantInternetAnswer?.score ?? null;
  const redundantInternetStatus: MigrationHeadlineStatus =
    redundantInternetScore == null ? "unknown" : redundantInternetScore >= 4 ? "pass" : redundantInternetScore >= 3 ? "partial" : "fail";

  const automaticHeadlines: MigrationReadinessHeadline[] = [
    {
      id: "cloud-backup",
      title: `${backupPlatformLabel} backup`,
      platform: platforms.has("microsoft") && !platforms.has("google") ? "microsoft" : platforms.has("google") && !platforms.has("microsoft") ? "google" : "both",
      status: backupStatus,
      detail: backupDetail,
      action:
        backupStatus === "pass"
          ? "Keep cloud backup evidence current before migration."
          : "Confirm a supported M365 / Google backup is implemented and covers the site before migration.",
    },
    {
      id: "redundant-internet",
      title: "Redundant internet / failover connectivity",
      platform: "both",
      status: redundantInternetStatus,
      detail:
        redundantInternetScore == null
          ? "The VCTO questionnaire redundant internet question has not been answered."
          : `VCTO questionnaire score ${redundantInternetScore}/5${redundantInternetAnswer?.notes ? ` - ${redundantInternetAnswer.notes}` : ""}.`,
      action:
        redundantInternetStatus === "pass"
          ? "Keep failover evidence and test results current."
          : "Evidence a secondary internet service with failover before migration readiness is marked complete.",
    },
    {
      id: "teams-with-guests",
      title: "Teams with guests",
      platform: "microsoft",
      status: countStatus(previousExperience.teamsWithGuests),
      detail:
        previousExperience.teamsWithGuests == null
          ? "Previous experience input has not been recorded yet."
          : `${previousExperience.teamsWithGuests} Team${previousExperience.teamsWithGuests === 1 ? "" : "s"} currently recorded with guest access.`,
      action:
        previousExperience.teamsWithGuests == null
          ? "Enter the number of Teams with guests before Microsoft migration readiness is signed off."
          : previousExperience.teamsWithGuests > 0
            ? "Review guest access, ownership, and external sharing requirements before Microsoft migration."
            : "Keep Teams guest access evidence current before migration.",
    },
    {
      id: "classroom-teams",
      title: "Classroom Teams",
      platform: "microsoft",
      status: countStatus(previousExperience.classroomTeams),
      detail:
        previousExperience.classroomTeams == null
          ? "Previous experience input has not been recorded yet."
          : `${previousExperience.classroomTeams} classroom Team${previousExperience.classroomTeams === 1 ? "" : "s"} currently recorded.`,
      action:
        previousExperience.classroomTeams == null
          ? "Enter the number of classroom Teams before Microsoft migration readiness is signed off."
          : previousExperience.classroomTeams > 0
            ? "Plan classroom Team ownership, archive, naming, and migration approach before Microsoft migration."
            : "No classroom Teams are currently recorded for Microsoft migration planning.",
    },
  ];

  return [
    ...manualFindings.map((finding): MigrationReadinessHeadline => ({
      id: `manual-${finding.id}`,
      manualFindingId: finding.id,
      isManual: true,
      title: finding.title,
      platform: finding.platform === "microsoft" || finding.platform === "google" ? finding.platform : "both",
      status:
        finding.status === "pass" || finding.status === "partial" || finding.status === "unknown" || finding.status === "fail"
          ? finding.status
          : "fail",
      detail: finding.detail,
      action: finding.action,
    })),
    ...automaticHeadlines,
  ];
}
