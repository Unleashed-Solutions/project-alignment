import {
  QUESTIONNAIRE_SECTIONS,
  type QuestionnaireSectionSlug,
} from "@/lib/cyber-questionnaire";

export interface IspmAlignment {
  alignedToCyberControls: boolean;
  alignedToQuestionnaire: boolean;
  cyberControlMatches: string[];
  questionnaireSections: string[];
  recommendation: string | null;
}

interface AlignmentRule {
  keywords: string[];
  cyberControls: string[];
  questionnaireSections: QuestionnaireSectionSlug[];
  recommendation: string;
}

const SECTION_LABEL = Object.fromEntries(
  QUESTIONNAIRE_SECTIONS.map((s) => [s.slug, s.label])
) as Record<QuestionnaireSectionSlug, string>;

const ALIGNMENT_RULES: AlignmentRule[] = [
  {
    keywords: ["spam", "phish", "exchange", "mail", "dkim", "dmarc", "spf", "quarantine"],
    cyberControls: ["Email Security", "MFA"],
    questionnaireSections: ["general", "cyber-controls"],
    recommendation:
      "Validate mail security policy settings and evidence in both ISPM and Cyber Controls to keep one remediation owner and due date.",
  },
  {
    keywords: ["mfa", "multifactor", "2fa", "2-step", "auth", "identity", "conditional access", "password"],
    cyberControls: ["MFA", "Password Manager", "Cyber Essentials / Accreditation"],
    questionnaireSections: ["general", "cyber-controls", "devices"],
    recommendation:
      "Align identity and MFA findings with Cyber Essentials controls, then track one remediation plan across ISPM and questionnaire actions.",
  },
  {
    keywords: ["endpoint", "antivirus", "edr", "defender", "malware", "device"],
    cyberControls: ["Anti-virus / EDR"],
    questionnaireSections: ["devices", "cyber-controls"],
    recommendation:
      "Cross-check endpoint coverage and policy status against the Cyber Controls register before creating duplicate remediation tasks.",
  },
  {
    keywords: ["backup", "restore", "recovery", "dr", "disaster", "ransomware"],
    cyberControls: ["Microsoft 365 Backup", "Local Backup", "Cloud Backup", "Disaster Recovery"],
    questionnaireSections: ["general", "data-infrastructure", "cyber-controls"],
    recommendation:
      "Use one evidence pack for backup/restore and DR testing, then reuse it in ISPM, Cyber Controls and governance reporting.",
  },
  {
    keywords: ["firewall", "proxy", "dns", "web filter", "network", "wifi", "wireless", "segmentation"],
    cyberControls: ["Web Filtering"],
    questionnaireSections: ["network-wifi", "cyber-controls"],
    recommendation:
      "Treat network policy and filtering findings as shared controls so remediation is planned once and reported across both frameworks.",
  },
  {
    keywords: ["patch", "vulnerability", "cve", "update", "hardening", "configuration"],
    cyberControls: ["Anti-virus / EDR", "Cyber Essentials / Accreditation"],
    questionnaireSections: ["data-infrastructure", "devices", "cyber-controls"],
    recommendation:
      "Link vulnerability and patch findings to the same lifecycle remediation tasks used in your wider audit roadmap.",
  },
];

function normalizeLabel(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function getIspmAlignmentForLabel(label: string): IspmAlignment {
  const normalized = normalizeLabel(label);
  const matchedRules = ALIGNMENT_RULES.filter((rule) =>
    rule.keywords.some((keyword) => normalized.includes(keyword))
  );

  const cyberControlMatches = Array.from(
    new Set(matchedRules.flatMap((rule) => rule.cyberControls))
  );
  const questionnaireSections = Array.from(
    new Set(
      matchedRules.flatMap((rule) =>
        rule.questionnaireSections.map((slug) => SECTION_LABEL[slug])
      )
    )
  );

  return {
    alignedToCyberControls: cyberControlMatches.length > 0,
    alignedToQuestionnaire: questionnaireSections.length > 0,
    cyberControlMatches,
    questionnaireSections,
    recommendation: matchedRules[0]?.recommendation ?? null,
  };
}

