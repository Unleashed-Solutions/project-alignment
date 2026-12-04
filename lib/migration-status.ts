export type MigrationStatusValue =
  | "NOT_CHECKED"
  | "READY"
  | "IN_PROGRESS"
  | "ISSUE_FOUND"
  | "REMEDIATION_REQUIRED"
  | "NA";

type MigrationStatusGroup =
  | "post-project"
  | "ready"
  | "analysis-remediation"
  | "issue-found"
  | "na"
  | "unknown";

function normalizeStatusText(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ");
}

export function classifyMigrationStatus(value: string | null | undefined): MigrationStatusGroup {
  const status = normalizeStatusText(value);
  if (!status) return "unknown";
  if (status === "na" || status === "n/a" || status === "n/.a") return "na";
  if (status.includes("post project") || status.includes("post-project") || status.includes("not checked")) {
    return "post-project";
  }
  if (status.includes("ready")) return "ready";
  if (status.includes("issue found")) return "issue-found";
  if (
    status.includes("in progress") ||
    status.includes("remediation required") ||
    status.includes("analysis / remediation") ||
    status.includes("analysis/remediation") ||
    status.includes("analysus/remediation") ||
    status.includes("analysus") ||
    status.includes("additional analysis") ||
    status.includes("technical investigation") ||
    status.includes("remediation") ||
    status.includes("analysis")
  ) {
    return "analysis-remediation";
  }
  if (status.includes("issue")) return "issue-found";
  return "unknown";
}

export function normalizeMigrationStatusValue(value: string | null | undefined): MigrationStatusValue {
  switch (classifyMigrationStatus(value)) {
    case "post-project":
      return "NOT_CHECKED";
    case "ready":
      return "READY";
    case "analysis-remediation":
      return "IN_PROGRESS";
    case "issue-found":
      return "ISSUE_FOUND";
    case "na":
    case "unknown":
    default:
      return "NA";
  }
}

export function getMigrationStatusLabel(value: string | null | undefined): string {
  switch (classifyMigrationStatus(value)) {
    case "post-project":
      return "Post Project";
    case "ready":
      return "Ready";
    case "analysis-remediation":
      return "Analysis / Remediation";
    case "issue-found":
      return "Issue Found";
    case "na":
      return "N/A";
    case "unknown":
    default:
      return value ? String(value).replace(/_/g, " ") : "—";
  }
}

export function isAnalysisRemediationStatus(value: string | null | undefined): boolean {
  return classifyMigrationStatus(value) === "analysis-remediation";
}
