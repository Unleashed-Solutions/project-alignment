import type { Client, Site } from "@prisma/client";
import { CYBER_QUESTIONNAIRE, QUESTIONNAIRE_SECTIONS, type QuestionnaireQuestion } from "@/lib/cyber-questionnaire";
import type { AssetCategorySlug } from "@/lib/asset-config";
import { getDelegate } from "@/lib/asset-db";
import { prisma } from "@/lib/prisma";
import {
  ASSIGNMENT_SOURCE_TO_SLUG,
  detailForAsset,
  sourceLabel,
  statusForAsset,
  titleForAsset,
  type SolutionAssignmentSource,
} from "@/lib/solution-assignment-sources";

export type MicrosoftProjectKey =
  | "email-security"
  | "anti-virus"
  | "basic-hardening"
  | "advanced-hardening"
  | "byod"
  | "dlp"
  | "app-protection";

export interface MicrosoftProjectConfig {
  key: MicrosoftProjectKey;
  title: string;
  shortTitle: string;
  priceLow: number;
  priceHigh: number;
  licensing: "A3" | "A5" | "A3 or A5" | "A5 recommended";
  microsoftFeatures: string[];
  benefits: string[];
  keywords: string[];
  questionnaireKeys?: string[];
}

export interface MicrosoftProjectEvidence {
  id: string;
  source: "Cyber Control" | "vCTO Questionnaire" | "Data Infrastructure" | "Network & WiFi" | "Client Compute" | "Software" | "Migration Readiness";
  label: string;
  detail: string;
  status: string;
  recommendation: string;
  siteName: string | null;
}

export type MicrosoftProjectAssignmentSource =
  SolutionAssignmentSource;

export interface MicrosoftAssignmentCandidate {
  scopeId: string;
  sourceType: MicrosoftProjectAssignmentSource;
  sourceId: string;
  source: MicrosoftProjectEvidence["source"];
  label: string;
  detail: string;
  status: string;
  siteName: string | null;
  currentProjectKey: MicrosoftProjectKey | null;
  automaticallyMappedProjectKey: MicrosoftProjectKey | null;
}

export interface MicrosoftProjectLine extends MicrosoftProjectConfig {
  evidence: MicrosoftProjectEvidence[];
}

export interface MicrosoftOtherItem {
  id: string;
  source: MicrosoftProjectEvidence["source"];
  label: string;
  detail: string;
  suggestedMicrosoftArea: string;
  status: string;
  siteName: string | null;
}

export interface MicrosoftProjectReport {
  clientName: string;
  scopeName: string;
  isMultiSiteAggregate: boolean;
  projects: MicrosoftProjectLine[];
  otherItems: MicrosoftOtherItem[];
  assignmentCandidates: MicrosoftAssignmentCandidate[];
  totals: {
    projectCount: number;
    projectsWithEvidence: number;
    evidenceCount: number;
    lowConfigurationTotal: number;
    highConfigurationTotal: number;
  };
}

export const MICROSOFT_PROJECTS: MicrosoftProjectConfig[] = [
  {
    key: "email-security",
    title: "Email Security",
    shortTitle: "Email security",
    priceLow: 3500,
    priceHigh: 5000,
    licensing: "A5 recommended",
    microsoftFeatures: ["Defender for Office 365", "Exchange Online Protection", "Safe Links / Safe Attachments", "anti-phishing configuration"],
    benefits: ["stronger phishing protection", "malicious attachment/link detonation", "tenant-wide email protection standardisation"],
    keywords: ["email security", "email protection", "phishing", "spam", "spf", "dkim", "dmarc", "dcim", "mail flow", "quarantine", "impersonation"],
    questionnaireKeys: ["cm-2-3", "cw-2-5", "sec-1-3", "sec-2-2"],
  },
  {
    key: "anti-virus",
    title: "Anti Virus",
    shortTitle: "Anti-virus",
    priceLow: 3500,
    priceHigh: 5000,
    licensing: "A5 recommended",
    microsoftFeatures: ["Microsoft Defender for Endpoint", "Defender for Servers", "malware/ransomware protection", "central alerting"],
    benefits: ["consistent endpoint protection", "centralised malware and ransomware controls", "better device compliance visibility"],
    keywords: ["anti-virus", "antivirus", "anti malware", "anti-malware", "endpoint protection", "edr", "defender", "malware", "ransomware"],
    questionnaireKeys: ["ep-1-2", "ep-2-2", "sec-1-4"],
  },
  {
    key: "basic-hardening",
    title: "Basic Hardening via P1",
    shortTitle: "P1 basic hardening",
    priceLow: 2500,
    priceHigh: 2500,
    licensing: "A3 or A5",
    microsoftFeatures: ["Entra ID P1", "Conditional Access", "MFA enforcement", "standard access configuration", "password hardening"],
    benefits: ["baseline identity protection", "reduced account-takeover risk", "consistent user-access governance"],
    keywords: ["mfa", "multi factor", "multi-factor", "conditional access", "modern auth", "legacy authentication", "password", "user access", "administrator accounts", "external access", "approval", "joiners", "movers", "leavers", "teams external"],
    questionnaireKeys: ["cm-2-1", "cm-2-2", "cw-3-1", "rw-1-1", "sec-1-2", "sec-1-5", "sec-1-7", "sec-1-8", "sec-1-9", "sec-2-5"],
  },
  {
    key: "advanced-hardening",
    title: "Advanced Hardening via P2",
    shortTitle: "P2 advanced hardening",
    priceLow: 3000,
    priceHigh: 3000,
    licensing: "A5 recommended",
    microsoftFeatures: ["Entra ID P2", "Privileged Identity Management", "Identity Protection", "Access Reviews", "risky sign-in controls"],
    benefits: ["just-in-time admin elevation", "stronger privileged-access governance", "better audit trail for permissions and identity risk"],
    keywords: ["pim", "privileged", "admin accounts", "access review", "permission changes", "audited", "risky", "identity protection", "just-in-time", "sign in"],
    questionnaireKeys: ["sec-1-1", "sec-2-1", "sec-4-2", "sec-5-3"],
  },
  {
    key: "byod",
    title: "BYOD Configuration",
    shortTitle: "BYOD",
    priceLow: 2500,
    priceHigh: 2500,
    licensing: "A3 or A5",
    microsoftFeatures: ["Intune", "Conditional Access", "mobile application management", "app PIN / app data controls"],
    benefits: ["controlled personal-device access", "reduced unmanaged-device data exposure", "consistent remote-working access rules"],
    keywords: ["byod", "personal device", "personal devices", "unmanaged", "mobile worker", "remote working", "managed app", "mam", "mobile application management", "intune"],
    questionnaireKeys: ["ep-3-1"],
  },
  {
    key: "dlp",
    title: "DLP / Purview",
    shortTitle: "DLP / Purview",
    priceLow: 5000,
    priceHigh: 5000,
    licensing: "A5 recommended",
    microsoftFeatures: ["Microsoft Purview DLP", "sensitivity labels", "data classification", "audit and retention configuration"],
    benefits: ["better control of sensitive data", "reduced accidental data leakage", "clearer evidence for governance and compliance"],
    keywords: ["dlp", "data loss", "data protection", "sensitive data", "personal data", "data access", "visibility", "classification", "purview", "permissions", "only the users", "what they need", "file shares"],
    questionnaireKeys: ["if-2-5", "sec-3-4"],
  },
  {
    key: "app-protection",
    title: "365 Cloud Apps",
    shortTitle: "365 Cloud Apps",
    priceLow: 3000,
    priceHigh: 3000,
    licensing: "A3 or A5",
    microsoftFeatures: ["Microsoft Defender for Cloud Apps", "app consent governance", "cloud app discovery", "SaaS session controls"],
    benefits: ["reduced risky cloud app usage", "stronger control of Microsoft 365-connected SaaS applications", "clearer visibility of unsanctioned cloud services"],
    keywords: ["365 app protection", "app protection", "cloud apps", "defender for cloud apps", "oauth", "consent", "third party cloud", "third-party cloud", "saas", "shadow it", "unsanctioned cloud"],
    questionnaireKeys: [],
  },
];

const OTHER_MICROSOFT_KEYWORDS = [
  "backup",
  "back up",
  "back-up",
  "local backup",
  "cloud backup",
  "disaster recovery",
  "recovery",
  "rto",
  "rpo",
  "business continuity",
  "continuity",
  "failover",
  "replication",
  "bitlocker",
  "encryption",
  "intune",
  "azure ad",
  "active directory",
  "sharepoint",
  "teams",
  "microsoft",
  "defender",
  "conditional access",
  "microsoft 365",
  "m365",
  "office 365",
  "entra",
  "azure",
  "sentinel",
];

const OTHER_QUESTION_KEYS = ["nw-3-4"];

const AUTOMATIC_EXCLUDED_QUESTION_KEYS = new Set(["nw-5-1", "sec-5-2", "sec-5-4"]);

const AUTOMATIC_EXCLUDED_MICROSOFT_MAPPING_KEYWORDS = [
  "firewall",
  "firewalls",
  "security operations centre",
  "security operations center",
  "review logs",
  "log review",
  "firewall logs",
  "soc",
  "siem",
];

const EXCLUDED_MICROSOFT_MAPPING_KEYWORDS = [
  "patch",
  "patched",
  "patching",
  "security update",
  "security updates",
  "system update",
  "system updates",
  "software update",
  "software updates",
  "operating system update",
  "operating system updates",
  "unsupported operating system",
  "unsupported software",
  "end of life",
  "end-of-life",
  "policy",
  "policies",
  "plan",
  "plans",
  "planned",
  "planning",
  "document",
  "documents",
  "documented",
  "documentation",
  "smoothwall",
  "cyber essentials",
  "cyber essentials plus",
  "ce plus",
  "internally developed",
  "in-house",
  "code review",
  "pen test",
  "penetration test",
];

function suggestedMicrosoftArea(text: string) {
  const value = normalise(text);
  if (includesAny(value, ["backup", "back up", "back-up", "disaster recovery", "rto", "rpo", "failover", "replication", "business continuity", "continuity"])) {
    return "Azure Backup / Microsoft 365 Backup / Azure Site Recovery scoping";
  }
  if (includesAny(value, ["bitlocker", "encryption"])) {
    return "Intune endpoint and Windows security configuration";
  }
  if (includesAny(value, ["sharepoint", "teams", "file", "permission", "data access"])) {
    return "SharePoint, Teams and Entra access governance review";
  }
  return "Microsoft 365 / Entra / Intune configuration review";
}

function normalise(value: string | null | undefined) {
  return (value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function includesAny(text: string, keywords: string[]) {
  const value = normalise(text);
  return keywords.some((keyword) => value.includes(normalise(keyword)));
}

function isExcludedMicrosoftMapping(text: string) {
  return includesAny(text, EXCLUDED_MICROSOFT_MAPPING_KEYWORDS) || /\bce\s*\+/i.test(text);
}

export function isMicrosoftProjectAssignableText(text: string) {
  return !isExcludedMicrosoftMapping(text);
}

function isCyberEssentialsQuestion(question: QuestionnaireQuestion) {
  return question.frameworkRefs.some((ref) => /cyber essentials/i.test(ref));
}

export function isMicrosoftProjectAssignableQuestion(question: QuestionnaireQuestion) {
  return !isCyberEssentialsQuestion(question) && isMicrosoftProjectAssignableText(`${question.question} ${question.description} ${question.example}`);
}

function isExcludedAutomaticMicrosoftMapping(text: string) {
  return isExcludedMicrosoftMapping(text) || includesAny(text, AUTOMATIC_EXCLUDED_MICROSOFT_MAPPING_KEYWORDS);
}

function matchesMicrosoftProject(text: string, project: MicrosoftProjectConfig) {
  return !isExcludedAutomaticMicrosoftMapping(text) && includesAny(text, project.keywords);
}

function matchesOtherMicrosoftArea(text: string) {
  return !isExcludedAutomaticMicrosoftMapping(text) && includesAny(text, OTHER_MICROSOFT_KEYWORDS);
}

/** Text used to auto-match a cyber control to a Microsoft workstream. */
export function cyberControlMicrosoftText(control: {
  controlArea: string;
  solutionSupplier: string | null;
  coverage: string | null;
  evidenceNotes: string | null;
  actionsRequired: string | null;
  flagReasons: string | null;
  warnReasons: string | null;
}) {
  return [
    control.controlArea,
    control.solutionSupplier,
    control.coverage,
    control.evidenceNotes,
    control.actionsRequired,
    control.flagReasons,
    control.warnReasons,
  ].join(" ");
}

/** The Microsoft workstream a cyber control would be auto-mapped to, if any (first match wins, as in the report). */
export function suggestMicrosoftProjectKey(control: Parameters<typeof cyberControlMicrosoftText>[0]): MicrosoftProjectKey | null {
  const text = cyberControlMicrosoftText(control);
  return MICROSOFT_PROJECTS.find((project) => matchesMicrosoftProject(text, project))?.key ?? null;
}

/** Stored as a Microsoft assignment's projectKey when a consultant has decided a control is not Microsoft. */
export const NOT_MICROSOFT_KEY = "NONE";

function scopeLabel(client: Client, site: Site | null) {
  if (site) return site.name;
  return client.isMultiSite ? `${client.name} - all sites` : client.name;
}

function weakQuestionStatus(score: number | null) {
  if (score == null) return "Not answered";
  if (score <= 2) return "Gap";
  if (score === 3) return "Partial";
  return "Good";
}

function shouldIncludeQuestion(score: number | null) {
  return score == null || score < 4;
}

export async function getMicrosoftProjectReport(clientId: string, siteId: string | null): Promise<MicrosoftProjectReport> {
  const [client, site, sites] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId } }),
    siteId ? prisma.site.findUniqueOrThrow({ where: { id: siteId } }) : Promise.resolve(null),
    prisma.site.findMany({ where: { clientId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const where = siteId ? { clientId, siteId } : { clientId };
  const answerWhere = siteId
    ? { clientId, siteId }
    : {
        clientId,
        ...(client.isMultiSite ? { scopeId: { in: [clientId, ...sites.map((s) => s.id)] } } : {}),
      };
  const [cyberControls, answers, assignments] = await Promise.all([
    prisma.cyberControl.findMany({ where, orderBy: { controlArea: "asc" } }),
    prisma.cyberAssessmentAnswer.findMany({ where: answerWhere }),
    prisma.microsoftProjectAssignment.findMany({
      where: siteId ? { clientId, scopeId: siteId } : { clientId },
    }),
  ]);
  const assetRowsBySource = Object.fromEntries(
    await Promise.all(
      (Object.entries(ASSIGNMENT_SOURCE_TO_SLUG) as [SolutionAssignmentSource, AssetCategorySlug][])
        .filter(([sourceType]) => sourceType !== "CYBER_CONTROL")
        .map(async ([sourceType, slug]) => [
          sourceType,
          await getDelegate(slug).findMany({ where: siteId ? { clientId, siteId } : { clientId }, orderBy: { createdAt: "asc" } }),
        ])
    )
  ) as Partial<Record<SolutionAssignmentSource, Record<string, unknown>[]>>;
  const siteNameById = new Map(sites.map((s) => [s.id, s.name]));
  const sectionBySlug = new Map(QUESTIONNAIRE_SECTIONS.map((s) => [s.slug, s.label]));
  const projectKeySet = new Set(MICROSOFT_PROJECTS.map((project) => project.key));
  const assignmentByItemKey = new Map(
    assignments
      .filter((assignment) => projectKeySet.has(assignment.projectKey as MicrosoftProjectKey))
      .map((assignment) => [`${assignment.sourceType}:${assignment.scopeId}:${assignment.sourceId}`, assignment])
  );
  // Any stored decision (a workstream, or NOT_MICROSOFT_KEY) switches off automatic mapping for that item.
  const decidedItemKeys = new Set(assignments.map((assignment) => `${assignment.sourceType}:${assignment.scopeId}:${assignment.sourceId}`));
  const answerByScopeAndQuestion = new Map(answers.map((answer) => [`${answer.scopeId}:${answer.questionKey}`, answer]));
  const questionnaireScopes = site
    ? [{ scopeId: site.id, siteId: site.id }]
    : client.isMultiSite
      ? [{ scopeId: clientId, siteId: null }, ...sites.map((item) => ({ scopeId: item.id, siteId: item.id }))]
      : [{ scopeId: clientId, siteId: null }];
  const questionnaireRows = questionnaireScopes.flatMap((scope) =>
    CYBER_QUESTIONNAIRE.map((question) => ({
      ...scope,
      answer: answerByScopeAndQuestion.get(`${scope.scopeId}:${question.key}`) ?? null,
      question,
    }))
  );
  const assignedCyberControlIds = new Set<string>();
  const assignedQuestionKeys = new Set<string>();
  const automaticCyberProjectKeyById = new Map<string, MicrosoftProjectKey>();
  const automaticQuestionProjectKeyByKey = new Map<string, MicrosoftProjectKey>();

  function cyberItemKey(control: typeof cyberControls[number]) {
    return `CYBER_CONTROL:${control.siteId ?? clientId}:${control.id}`;
  }

  function questionItemKey(row: { scopeId: string; question: { key: string } }) {
    return `VCTO_QUESTIONNAIRE:${row.scopeId}:${row.question.key}`;
  }

  function assetItemKey(sourceType: SolutionAssignmentSource, asset: Record<string, unknown>) {
    return `${sourceType}:${String(asset.siteId ?? clientId)}:${String(asset.id)}`;
  }

  function cyberControlMappingText(control: typeof cyberControls[number]) {
    return [
      control.controlArea,
      control.solutionSupplier,
      control.coverage,
      control.evidenceNotes,
      control.actionsRequired,
      control.flagReasons,
      control.warnReasons,
    ].join(" ");
  }

  function questionnaireMappingText(question: QuestionnaireQuestion) {
    return `${question.question} ${question.description} ${question.example}`;
  }

  function makeCyberEvidence(control: typeof cyberControls[number], project: MicrosoftProjectConfig): MicrosoftProjectEvidence {
    return {
      id: `cyber-${control.id}`,
      source: "Cyber Control",
      label: control.controlArea,
      detail: [control.actionsRequired, control.flagReasons, control.warnReasons, control.evidenceNotes]
        .filter(Boolean)
        .join(" | ") || "Cyber Control row indicates this area needs Microsoft configuration review.",
      status: `${control.installed === true ? "Implemented" : control.installed === false ? "Not implemented" : "Partial / unknown"} · ${control.status.replace(/_/g, " ")} · ${control.riskRating}`,
      recommendation: project.microsoftFeatures.slice(0, 2).join(" + "),
      siteName: control.siteId ? siteNameById.get(control.siteId) ?? null : null,
    };
  }

  function makeQuestionnaireEvidence(
    row: typeof questionnaireRows[number],
    project: MicrosoftProjectConfig
  ): MicrosoftProjectEvidence {
    return {
      id: `question-${row.scopeId}-${row.question.key}`,
      source: "vCTO Questionnaire",
      label: row.question.question,
      detail: row.answer?.notes?.trim() || `${sectionBySlug.get(row.question.section) ?? row.question.section} · ${row.question.description}`,
      status: `${weakQuestionStatus(row.answer?.score ?? null)}${row.answer?.score ? ` (${row.answer.score}/5)` : ""}`,
      recommendation: project.microsoftFeatures.slice(0, 2).join(" + "),
      siteName: row.siteId ? siteNameById.get(row.siteId) ?? null : null,
    };
  }

  function makeAssetEvidence(
    sourceType: SolutionAssignmentSource,
    asset: Record<string, unknown>,
    project: MicrosoftProjectConfig
  ): MicrosoftProjectEvidence {
    const slug = ASSIGNMENT_SOURCE_TO_SLUG[sourceType];
    return {
      id: `${sourceType.toLowerCase()}-${String(asset.id)}`,
      source: sourceLabel(sourceType) as MicrosoftProjectEvidence["source"],
      label: slug ? titleForAsset(slug, asset) : "Untitled item",
      detail: slug ? detailForAsset(slug, asset) : "No supporting detail recorded.",
      status: slug ? statusForAsset(slug, asset).replace(/_/g, " ") : "Review",
      recommendation: project.microsoftFeatures.slice(0, 2).join(" + "),
      siteName: asset.siteId ? siteNameById.get(String(asset.siteId)) ?? null : null,
    };
  }

  const projects = MICROSOFT_PROJECTS.map((project): MicrosoftProjectLine => {
    const manualCyberControls = cyberControls.filter((control) => assignmentByItemKey.get(cyberItemKey(control))?.projectKey === project.key);
    const manualCyberEvidence = manualCyberControls.map((control) => makeCyberEvidence(control, project));

    const autoCyberControls = cyberControls
      .filter((control) => !assignedCyberControlIds.has(control.id))
      .filter((control) => !decidedItemKeys.has(cyberItemKey(control)))
      .filter((control) =>
        matchesMicrosoftProject(cyberControlMappingText(control), project)
      );
    const cyberEvidence: MicrosoftProjectEvidence[] = autoCyberControls.map((control) => {
      automaticCyberProjectKeyById.set(control.id, project.key);
      return makeCyberEvidence(control, project);
    });

    const manualQuestionnaireRows = questionnaireRows.filter((row) => assignmentByItemKey.get(questionItemKey(row))?.projectKey === project.key);
    const manualQuestionnaireEvidence = manualQuestionnaireRows.map((row) => makeQuestionnaireEvidence(row, project));

    const manualAssetEvidence = (Object.entries(assetRowsBySource) as [SolutionAssignmentSource, Record<string, unknown>[]][])
      .flatMap(([sourceType, assets]) =>
        assets
          .filter((asset) => assignmentByItemKey.get(assetItemKey(sourceType, asset))?.projectKey === project.key)
          .map((asset) => makeAssetEvidence(sourceType, asset, project))
      );

    const autoQuestionnaireRows = questionnaireRows
      .filter((row) => row.answer && !assignedQuestionKeys.has(`${row.scopeId}:${row.question.key}`))
      .filter((row) => !assignmentByItemKey.has(questionItemKey(row)))
      .filter((row) => {
        if (AUTOMATIC_EXCLUDED_QUESTION_KEYS.has(row.question.key)) return false;
        const isExplicitProjectQuestion = project.questionnaireKeys?.includes(row.question.key) ?? false;
        if (isExplicitProjectQuestion) return !isExcludedAutomaticMicrosoftMapping(questionnaireMappingText(row.question));
        return shouldIncludeQuestion(row.answer?.score ?? null) && isMicrosoftProjectAssignableQuestion(row.question) && includesAny(questionnaireMappingText(row.question), project.keywords);
      });
    const questionnaireEvidenceItems: MicrosoftProjectEvidence[] = autoQuestionnaireRows.map((row) => {
      automaticQuestionProjectKeyByKey.set(`${row.scopeId}:${row.question.key}`, project.key);
      return makeQuestionnaireEvidence(row, project);
    });

    const evidenceByKey = new Map<string, MicrosoftProjectEvidence>();
    [...manualCyberEvidence, ...cyberEvidence, ...manualQuestionnaireEvidence, ...questionnaireEvidenceItems, ...manualAssetEvidence].forEach((item) =>
      evidenceByKey.set(item.id, item)
    );
    const evidence = [...evidenceByKey.values()];
    [...manualCyberControls, ...autoCyberControls].forEach((control) => assignedCyberControlIds.add(control.id));
    [...manualQuestionnaireRows, ...autoQuestionnaireRows].forEach((row) => assignedQuestionKeys.add(`${row.scopeId}:${row.question.key}`));
    return { ...project, evidence };
  });

  const otherQuestionItems: MicrosoftOtherItem[] = questionnaireRows
    .filter((row) => row.answer && shouldIncludeQuestion(row.answer.score) && !assignedQuestionKeys.has(`${row.scopeId}:${row.question.key}`))
    .filter((row) => !assignmentByItemKey.has(questionItemKey(row)))
    .filter((row) => !AUTOMATIC_EXCLUDED_QUESTION_KEYS.has(row.question.key))
    .filter((row) =>
      isMicrosoftProjectAssignableQuestion(row.question) &&
      (OTHER_QUESTION_KEYS.includes(row.question.key) || includesAny(questionnaireMappingText(row.question), OTHER_MICROSOFT_KEYWORDS))
    )
    .map((row) => ({
      id: `other-question-${row.scopeId}-${row.question.key}`,
      source: "vCTO Questionnaire",
      label: row.question.question,
      detail: row.answer?.notes?.trim() || row.question.description,
      suggestedMicrosoftArea: suggestedMicrosoftArea(`${row.question.question} ${row.question.description} ${row.question.example} ${row.answer?.notes ?? ""}`),
      status: `${weakQuestionStatus(row.answer?.score ?? null)}${row.answer?.score ? ` (${row.answer.score}/5)` : ""}`,
      siteName: row.siteId ? siteNameById.get(row.siteId) ?? null : null,
    }));

  const otherCyberItems: MicrosoftOtherItem[] = cyberControls
    .filter((control) => !assignedCyberControlIds.has(control.id))
    .filter((control) => !decidedItemKeys.has(cyberItemKey(control)))
    .filter((control) => matchesOtherMicrosoftArea(cyberControlMappingText(control)))
    .map((control) => ({
      id: `other-cyber-${control.id}`,
      source: "Cyber Control",
      label: control.controlArea,
      detail: [control.actionsRequired, control.flagReasons, control.warnReasons, control.evidenceNotes].filter(Boolean).join(" | ") || "Review for Microsoft-native remediation options.",
      suggestedMicrosoftArea: suggestedMicrosoftArea(cyberControlMappingText(control)),
      status: `${control.status.replace(/_/g, " ")} · ${control.riskRating}`,
      siteName: control.siteId ? siteNameById.get(control.siteId) ?? null : null,
    }));

  const otherItems = [...otherQuestionItems, ...otherCyberItems];
  const assignmentCandidates: MicrosoftAssignmentCandidate[] = [
    ...cyberControls.map((control) => {
      const scopeId = control.siteId ?? clientId;
      const assignment = assignmentByItemKey.get(`CYBER_CONTROL:${scopeId}:${control.id}`);
      return {
        scopeId,
        sourceType: "CYBER_CONTROL" as const,
        sourceId: control.id,
        source: "Cyber Control" as const,
        label: control.controlArea,
        detail: [control.solutionSupplier, control.coverage, control.actionsRequired, control.evidenceNotes].filter(Boolean).join(" | ") || "No supporting notes recorded.",
        status: `${control.installed === true ? "Implemented" : control.installed === false ? "Not implemented" : "Partial / unknown"} · ${control.status.replace(/_/g, " ")} · ${control.riskRating}`,
        siteName: control.siteId ? siteNameById.get(control.siteId) ?? null : null,
        currentProjectKey: (assignment?.projectKey as MicrosoftProjectKey | undefined) ?? automaticCyberProjectKeyById.get(control.id) ?? null,
        automaticallyMappedProjectKey: automaticCyberProjectKeyById.get(control.id) ?? null,
      };
    }),
    ...questionnaireRows.map((row) => {
      const assignment = assignmentByItemKey.get(questionItemKey(row));
      const automaticProjectKey = automaticQuestionProjectKeyByKey.get(`${row.scopeId}:${row.question.key}`) ?? null;
      return {
        scopeId: row.scopeId,
        sourceType: "VCTO_QUESTIONNAIRE" as const,
        sourceId: row.question.key,
        source: "vCTO Questionnaire" as const,
        label: row.question.question,
        detail: row.answer?.notes?.trim() || `${sectionBySlug.get(row.question.section) ?? row.question.section} · ${row.question.description}`,
        status: `${weakQuestionStatus(row.answer?.score ?? null)}${row.answer?.score ? ` (${row.answer.score}/5)` : ""}`,
        siteName: row.siteId ? siteNameById.get(row.siteId) ?? null : null,
        currentProjectKey: (assignment?.projectKey as MicrosoftProjectKey | undefined) ?? automaticProjectKey,
        automaticallyMappedProjectKey: automaticProjectKey,
      };
    }),
    ...(Object.entries(assetRowsBySource) as [SolutionAssignmentSource, Record<string, unknown>[]][]).flatMap(([sourceType, assets]) => {
      const slug = ASSIGNMENT_SOURCE_TO_SLUG[sourceType];
      if (!slug) return [];
      return assets.map((asset) => {
        const scopeId = String(asset.siteId ?? clientId);
        const assignment = assignmentByItemKey.get(`${sourceType}:${scopeId}:${String(asset.id)}`);
        return {
          scopeId,
          sourceType,
          sourceId: String(asset.id),
          source: sourceLabel(sourceType) as MicrosoftProjectEvidence["source"],
          label: titleForAsset(slug, asset),
          detail: detailForAsset(slug, asset),
          status: statusForAsset(slug, asset).replace(/_/g, " "),
          siteName: asset.siteId ? siteNameById.get(String(asset.siteId)) ?? null : null,
          currentProjectKey: (assignment?.projectKey as MicrosoftProjectKey | undefined) ?? null,
          automaticallyMappedProjectKey: null,
        };
      });
    }),
  ];
  const totals = projects.reduce(
    (acc, project) => {
      acc.evidenceCount += project.evidence.length;
      acc.lowConfigurationTotal += project.priceLow;
      acc.highConfigurationTotal += project.priceHigh;
      if (project.evidence.length > 0) acc.projectsWithEvidence += 1;
      return acc;
    },
    {
      projectCount: projects.length,
      projectsWithEvidence: 0,
      evidenceCount: 0,
      lowConfigurationTotal: 0,
      highConfigurationTotal: 0,
    }
  );

  return {
    clientName: client.name,
    scopeName: scopeLabel(client, site),
    isMultiSiteAggregate: client.isMultiSite && !siteId,
    projects,
    otherItems,
    assignmentCandidates,
    totals,
  };
}
