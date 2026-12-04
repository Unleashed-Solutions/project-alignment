import definitionsJson from "@/lib/service-assessment-definitions.generated.json";
import danzellJson from "@/lib/danzell-question-set.generated.json";
import { ADDITIONAL_SERVICE_ASSESSMENTS } from "@/lib/additional-service-assessments";

export type ServiceAssessmentScoring = "maturity" | "status" | "response";

export interface ServiceAssessmentQuestion {
  id: string;
  reference?: string;
  section: string;
  prompt: string;
  evidencePrompt?: string;
  guidance?: string;
  answerType?: string;
  weight?: number;
  tier?: number;
  sourceRow?: number;
  sourceCells?: string[];
}

export interface ServiceAssessmentDefinition {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  sourceLabel: string;
  scoring: ServiceAssessmentScoring;
  questions: ServiceAssessmentQuestion[];
}

interface DanzellRow {
  rowNumber: number;
  cells: string[];
}

const generatedDefinitions = definitionsJson as Record<string, ServiceAssessmentDefinition>;
const danzellRows = (danzellJson.rows as DanzellRow[]).map((row) => ({
  ...row,
  cells: Array.from({ length: 14 }, (_, index) => row.cells[index] ?? ""),
}));

function buildDanzellDefinition(): ServiceAssessmentDefinition {
  let category = "Cyber Essentials";
  let subCategory = "Question Set";

  const questions = danzellRows.flatMap((row) => {
    const [rowCategory, rowSubCategory, reference, prompt, guidance, answerType, logic] = row.cells;
    if (rowCategory.trim()) category = rowCategory.trim();
    if (rowSubCategory.trim()) subCategory = rowSubCategory.trim();
    if (row.rowNumber <= 2 || !reference.trim() || !prompt.trim()) return [];

    return [{
      id: `danzell-row-${row.rowNumber}`,
      reference: reference.trim(),
      section: [category, subCategory].filter(Boolean).join(" - "),
      prompt,
      evidencePrompt: guidance || undefined,
      guidance: logic || undefined,
      answerType: answerType || "Notes",
      sourceRow: row.rowNumber,
      sourceCells: row.cells,
    }];
  });

  return {
    id: "cyber-essentials-pre-assessment",
    title: "Cyber Essentials 2026 Danzell Full Assessment",
    shortTitle: "Cyber Essentials Full Assessment",
    description: "The complete supplied Danzell Cyber Essentials assessment in its exact workbook order, preserving question wording, guidance, answer types, logic and source answer choices from Question Set!A1:N186.",
    sourceLabel: `${danzellJson.sourceFile} - ${danzellJson.sheet}!${danzellJson.range}`,
    scoring: "status",
    questions,
  };
}

export const DANZELL_SOURCE_ROWS = danzellRows;

export const SERVICE_ASSESSMENTS: Record<string, ServiceAssessmentDefinition> = {
  ...generatedDefinitions,
  "cyber-essentials-pre-assessment": buildDanzellDefinition(),
  ...ADDITIONAL_SERVICE_ASSESSMENTS,
};

export type ServiceAssessmentKey = keyof typeof SERVICE_ASSESSMENTS;

export function getServiceAssessment(key: string) {
  return SERVICE_ASSESSMENTS[key] ?? null;
}

export function assessmentSourceLinks(definition: ServiceAssessmentDefinition) {
  if (definition.id === "cyber-essentials-pre-assessment") {
    return [
      {
        label: "IASME official Cyber Essentials Danzell Question Set 2026",
        url: "https://iasme.co.uk/wp-content/uploads/sites/2/confluence/2653028559/CE-2026_Danzell-Question-Set-v16-3.pdf",
      },
      {
        label: "NCSC Cyber Essentials Requirements for IT Infrastructure v3.3",
        url: "https://www.ncsc.gov.uk/files/cyber-essentials-requirements-for-it-infrastructure-v3-3.pdf",
      },
      {
        label: "NCSC Cyber Essentials help, resources and readiness tool",
        url: "https://www.ncsc.gov.uk/cyberessentials/resources",
      },
    ];
  }
  if (definition.id === "cyber-essentials-plus") {
    return [{
      label: "IASME Cyber Essentials Plus Test Specification v3.2",
      url: "https://iasme.co.uk/wp-content/uploads/sites/2/confluence/2571075588/cyber-essentials-plus-test-specification-v3-2.pdf",
    }];
  }
  if (definition.id === "iso-27001") {
    return [{ label: "ISO/IEC 27001:2022", url: "https://www.iso.org/standard/27001" }];
  }
  if (definition.id === "cis-controls") {
    return [{ label: "CIS Critical Security Controls v8.1", url: "https://www.cisecurity.org/controls/v8-1" }];
  }
  return [];
}

export function assessmentSourceUrl(definition: ServiceAssessmentDefinition) {
  return assessmentSourceLinks(definition)[0]?.url ?? null;
}

export function assessmentQuestionReference(
  definition: ServiceAssessmentDefinition,
  question: ServiceAssessmentQuestion,
) {
  if (definition.id === "cyber-essentials-pre-assessment") {
    return `Danzell question ${question.reference ?? question.id}`;
  }
  if (definition.id === "cyber-essentials-plus") {
    return `IASME Cyber Essentials Plus Test Specification v3.2 · ${question.section} · ${question.id.toUpperCase()}`;
  }
  if (definition.id === "iso-27001") {
    return `ISO/IEC 27001:2022 · ${question.section} · ${question.reference ?? question.id.toUpperCase()}`;
  }
  if (definition.id === "cis-controls") {
    return `CIS Controls v8.1 · ${question.tier ? `CIS Level ${question.tier} (IG${question.tier}) · ` : ""}${question.section}`;
  }
  return question.reference ?? question.id;
}

export const SERVICE_ASSESSMENT_CATALOGUE = [
  {
    key: "copilot-adoption",
    service: "Fractional CTO Services",
    title: "AI Copilot Adoption Report",
    coverage: "Copilot use cases, licensing, readiness, governance, adoption barriers, training needs, value opportunities and recommended next actions.",
  },
  {
    key: "backup-business-continuity",
    service: "Fractional CTO Services",
    title: "Backup and Business Continuity Report",
    coverage: "Backup scope, recovery objectives, restore testing, resilience, disaster recovery arrangements, continuity planning and evidence gaps.",
  },
  {
    key: "ai-data-readiness",
    service: "Fractional CTO Services",
    title: "AI Data Readiness Assessment",
    coverage: "Data estate, oversharing, sensitive data, data quality, lifecycle, identity, AI governance, technical readiness and adoption.",
  },
  {
    key: "msp-supplier-review",
    service: "Fractional CTO Services",
    title: "MSP / IT Services Evaluation",
    coverage: "Support, SLAs, Microsoft 365, cyber security, infrastructure, backup, telephony, data and AI, account management and commercials.",
  },
  {
    key: "m365-hardening",
    service: "Fractional CISO",
    title: "Microsoft 365 Tenancy Hardening Report",
    coverage: "Identity security, privileged access, devices, email, information protection, collaboration controls and tenancy hardening priorities.",
  },
  {
    key: "policy-review",
    service: "Fractional CISO",
    title: "Core IT Policy Review and Creation Report",
    coverage: "Existing policy coverage, missing policies, review status, ownership, approval requirements and the recommended core IT and cyber policy set.",
  },
  {
    key: "cyber-essentials-pre-assessment",
    service: "Fractional CISO",
    title: "Cyber Essentials Full Assessment",
    coverage: "The complete supplied 2026 Danzell question set, including organisation, scope and the five Cyber Essentials control themes.",
  },
  {
    key: "cyber-essentials-plus",
    service: "Fractional CISO",
    title: "Cyber Essentials Plus Alignment",
    coverage: "Certification scope, technical verification, vulnerability testing, malware protection, account controls and assessor evidence.",
  },
  {
    key: "iso-27001",
    service: "Fractional CISO",
    title: "ISO 27001 Gap Analysis",
    coverage: "Clauses 4-10 and all 93 ISO/IEC 27001:2022 Annex A control identifiers using readiness wording.",
  },
  {
    key: "cis-controls",
    service: "Fractional CISO",
    title: "CIS Controls Benchmark",
    coverage: "CIS Controls v8.1 themes across Implementation Groups 1, 2 and 3.",
  },
] as const;
