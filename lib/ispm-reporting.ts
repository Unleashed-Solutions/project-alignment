import { getIspmAlignmentForLabel } from "@/lib/ispm-alignment";

export type IspmReportType = "best-practive" | "cis-benchmark";
export type IspmLineStatus = "compliant" | "non-compliant" | "manual" | "not-applicable";

export interface IspmDashboardMetrics {
  trackedQuestionCount: number;
  scoredLineItemCount: number;
  averageScore: number | null;
  lowScoreCount: number;
  compliantCount: number;
  nonCompliantCount: number;
  manualCount: number;
  notApplicableCount: number;
  complianceRate: number | null;
  newLineItemCount: number;
  latestImportTimestamp: string | null;
}

const ISPM_LINE_ITEM_KIND = "ispm-import-line-item";

export interface IspmImportLineItemMeta {
  kind: typeof ISPM_LINE_ITEM_KIND;
  reportType: IspmReportType;
  label: string;
  status: IspmLineStatus | null;
  firstSeenAt: string;
  firstSeenBatchId: string;
  lastSeenAt: string;
  lastSeenBatchId: string;
  sourceFileName: string;
  importCount: number;
}

export interface IspmScopedAnswer {
  questionKey: string;
  score: number | null;
  notes: string | null;
}

export interface IspmPriorityItem {
  questionKey: string;
  label: string;
  priority: "high" | "medium";
  reason: string;
  alignedToCyberControls: boolean;
  alignedToQuestionnaire: boolean;
  cyberControlMatches: string[];
  questionnaireSections: string[];
  recommendation: string | null;
}

function isIspmLineStatus(value: unknown): value is IspmLineStatus {
  return (
    value === "compliant" ||
    value === "non-compliant" ||
    value === "manual" ||
    value === "not-applicable"
  );
}

export function getIspmQuestionKeyPrefix(reportType: IspmReportType): string {
  return `ispm:${reportType}:`;
}

export function buildIspmQuestionKey(reportType: IspmReportType, label: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
  return `${getIspmQuestionKeyPrefix(reportType)}${slug || "line-item"}`;
}

export function parseIspmImportMeta(
  reportType: IspmReportType,
  notes: string | null | undefined
): IspmImportLineItemMeta | null {
  if (!notes) return null;
  try {
    const parsed = JSON.parse(notes);
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.kind !== ISPM_LINE_ITEM_KIND) return null;
    if (parsed.reportType !== reportType) return null;
    if (typeof parsed.label !== "string") return null;
    if (parsed.status != null && !isIspmLineStatus(parsed.status)) return null;
    if (typeof parsed.firstSeenAt !== "string" || typeof parsed.lastSeenAt !== "string") return null;
    if (typeof parsed.firstSeenBatchId !== "string" || typeof parsed.lastSeenBatchId !== "string") return null;
    if (typeof parsed.sourceFileName !== "string" || typeof parsed.importCount !== "number") return null;
    return parsed as IspmImportLineItemMeta;
  } catch {
    return null;
  }
}

export function getIspmDashboardMetrics(
  reportType: IspmReportType,
  answers: IspmScopedAnswer[]
): IspmDashboardMetrics {
  const trackedQuestionCount = answers.length;
  const scoredAnswers = answers
    .map((answer) => answer.score)
    .filter((score): score is number => typeof score === "number");
  const latestMetaByLineItem = answers
    .map((answer) => parseIspmImportMeta(reportType, answer.notes))
    .filter((meta): meta is IspmImportLineItemMeta => meta !== null);

  let latestImportTimestamp: string | null = null;
  let latestBatchId: string | null = null;
  for (const meta of latestMetaByLineItem) {
    if (latestImportTimestamp === null || meta.lastSeenAt > latestImportTimestamp) {
      latestImportTimestamp = meta.lastSeenAt;
      latestBatchId = meta.lastSeenBatchId;
    }
  }

  const newLineItemCount =
    latestBatchId === null
      ? 0
      : latestMetaByLineItem.filter((meta) => meta.firstSeenBatchId === latestBatchId).length;

  let compliantCount = 0;
  let nonCompliantCount = 0;
  let manualCount = 0;
  let notApplicableCount = 0;

  for (const answer of answers) {
    const meta = parseIspmImportMeta(reportType, answer.notes);
    if (meta?.status === "compliant") {
      compliantCount += 1;
      continue;
    }
    if (meta?.status === "non-compliant") {
      nonCompliantCount += 1;
      continue;
    }
    if (meta?.status === "manual") {
      manualCount += 1;
      continue;
    }
    if (meta?.status === "not-applicable") {
      notApplicableCount += 1;
      continue;
    }

    if (typeof answer.score === "number") {
      if (answer.score >= 4) compliantCount += 1;
      else if (answer.score <= 2) nonCompliantCount += 1;
      else manualCount += 1;
    }
  }

  const denominator = compliantCount + nonCompliantCount + manualCount + notApplicableCount;
  const complianceRate = denominator > 0 ? compliantCount / denominator : null;

  return {
    trackedQuestionCount,
    scoredLineItemCount: scoredAnswers.length,
    averageScore:
      scoredAnswers.length > 0
        ? scoredAnswers.reduce((sum, score) => sum + score, 0) / scoredAnswers.length
        : null,
    lowScoreCount: scoredAnswers.filter((score) => score <= 2).length,
    compliantCount,
    nonCompliantCount,
    manualCount,
    notApplicableCount,
    complianceRate,
    newLineItemCount,
    latestImportTimestamp,
  };
}

export function getIspmPriorityItems(
  reportType: IspmReportType,
  answers: IspmScopedAnswer[],
  limit = 8
): IspmPriorityItem[] {
  const labels = new Set<string>();
  const highPriority: IspmPriorityItem[] = [];
  const mediumPriority: IspmPriorityItem[] = [];

  for (const answer of answers) {
    const meta = parseIspmImportMeta(reportType, answer.notes);
    if (!meta?.label) continue;
    if (labels.has(meta.label)) continue;
    labels.add(meta.label);

    if (
      meta.status === "non-compliant" ||
      (meta.status == null && typeof answer.score === "number" && answer.score <= 2)
    ) {
      const alignment = getIspmAlignmentForLabel(meta.label);
      highPriority.push({
        questionKey: answer.questionKey,
        label: meta.label,
        priority: "high",
        reason:
          meta.status === "non-compliant"
            ? "Status imported as Non-Compliant"
            : `Fallback score ${answer.score}/5 (high risk threshold)`,
        ...alignment,
      });
      continue;
    }

    if (meta.status === "manual" || (meta.status == null && typeof answer.score === "number" && answer.score === 3)) {
      const alignment = getIspmAlignmentForLabel(meta.label);
      mediumPriority.push({
        questionKey: answer.questionKey,
        label: meta.label,
        priority: "medium",
        reason:
          meta.status === "manual"
            ? "Status imported as Manual Review"
            : "Fallback score 3/5 (manual review threshold)",
        ...alignment,
      });
    }
  }

  return [...highPriority, ...mediumPriority].slice(0, limit);
}

