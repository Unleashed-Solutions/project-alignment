// Allowed values for the platform modules' status/type fields. Stored as plain
// strings in the database (Azure SQL has no Prisma enum support), so this file
// is the single source of truth for what each field may hold.

type Option<T extends string> = { value: T; label: string; tone: Tone };
export type Tone = "neutral" | "info" | "good" | "warning" | "danger" | "accent";

function options<T extends string>(list: readonly Option<T>[]) {
  const labels = Object.fromEntries(list.map((o) => [o.value, o.label])) as Record<T, string>;
  const tones = Object.fromEntries(list.map((o) => [o.value, o.tone])) as Record<T, Tone>;
  const values = list.map((o) => o.value);
  return {
    list,
    values,
    label: (v: string | null | undefined) => (v && v in labels ? labels[v as T] : v ?? "—"),
    tone: (v: string | null | undefined): Tone => (v && v in tones ? tones[v as T] : "neutral"),
    parse: (v: unknown, fallback: T): T => (typeof v === "string" && values.includes(v as T) ? (v as T) : fallback),
  };
}

export const PIPELINE_STAGE = options([
  { value: "FLAGGED", label: "Flagged", tone: "danger" },
  { value: "LIVE_PROJECT", label: "Live project", tone: "info" },
  { value: "QUOTING", label: "Quoting", tone: "accent" },
  { value: "FORECAST", label: "Forecast", tone: "warning" },
  { value: "WON", label: "Closed won", tone: "good" },
  { value: "CLOSED_LOST", label: "Closed lost", tone: "neutral" },
] as const);

/** Default win probability when a project moves into a pipeline stage. */
export const STAGE_PROBABILITY: Record<string, number> = {
  FLAGGED: 5,
  LIVE_PROJECT: 20,
  QUOTING: 40,
  FORECAST: 75,
  WON: 100,
  CLOSED_LOST: 0,
};

export const OPEN_STAGES = ["FLAGGED", "LIVE_PROJECT", "QUOTING", "FORECAST"];
export const CLOSED_STAGES = ["WON", "CLOSED_LOST"];

export const PROJECT_SOURCE = options([
  { value: "ASSESSMENT", label: "Assessment flag", tone: "danger" },
  { value: "SERVICE_GAP", label: "Service gap", tone: "warning" },
  { value: "SERVICE_REPORTING", label: "Service reporting", tone: "info" },
  { value: "MANUAL", label: "Manual", tone: "neutral" },
] as const);

export const ACTIVITY_TYPE = options([
  { value: "NOTE", label: "Note", tone: "neutral" },
  { value: "CALL", label: "Call", tone: "info" },
  { value: "MEETING", label: "Meeting", tone: "accent" },
  { value: "EMAIL", label: "Email", tone: "neutral" },
  { value: "TASK", label: "Task", tone: "warning" },
] as const);

export const HEALTH_STATUS = options([
  { value: "HEALTHY", label: "Healthy", tone: "good" },
  { value: "WARNING", label: "Needs attention", tone: "warning" },
  { value: "CRITICAL", label: "Critical", tone: "danger" },
  { value: "UNKNOWN", label: "No data", tone: "neutral" },
] as const);

// ---------- Current services (client record) ----------

export type ServiceCategory = "FRACTIONAL_CTO" | "FRACTIONAL_CISO" | "MANAGED_IT";

export type ServiceDefinition = {
  key: string;
  label: string;
  category: ServiceCategory;
  /** Where the workshop/assessment lives in the app (CTO/CISO only). */
  href?: string;
  /** Sub-items shown under a workshop (e.g. CTO Foundations). */
  includes?: { label: string; href: string }[];
};

export const SERVICE_CATEGORIES: { key: ServiceCategory; label: string; description: string }[] = [
  { key: "FRACTIONAL_CTO", label: "Fractional CTO", description: "CTO workshops delivered or in progress." },
  { key: "FRACTIONAL_CISO", label: "Fractional CISO", description: "CISO workshops delivered or in progress." },
  { key: "MANAGED_IT", label: "Managed IT services", description: "What's in place today and who provides it." },
];

export const SERVICES: ServiceDefinition[] = [
  // Fractional CTO workshops
  { key: "ai-copilot-adoption", label: "AI Copilot Adoption", category: "FRACTIONAL_CTO", href: "/assessments/copilot-adoption" },
  { key: "ai-data-readiness", label: "AI Data Readiness Assessment", category: "FRACTIONAL_CTO", href: "/assessments/service/ai-data-readiness" },
  { key: "backup-business-continuity", label: "Backup and Business Continuity", category: "FRACTIONAL_CTO", href: "/assessments/backup-business-continuity" },
  { key: "msp-it-services-evaluation", label: "MSP / IT Services Evaluation", category: "FRACTIONAL_CTO", href: "/assessments/service/msp-supplier-review" },
  // Fractional CISO workshops
  {
    key: "cto-foundations",
    label: "CTO Foundations",
    category: "FRACTIONAL_CISO",
    href: "/best-practice-cyber-compliance",
    includes: [
      { label: "CTO Questionnaire", href: "/assessments/cyber" },
      { label: "Cyber Essentials Readiness", href: "/cyber-essentials-readiness" },
      { label: "Brilliant Basics", href: "/best-practice-cyber-compliance?tab=brilliant-basics" },
      { label: "Backup and DR", href: "/best-practice-cyber-compliance?tab=backup-dr" },
    ],
  },
  { key: "cyber-essentials-full", label: "Cyber Essentials Full Assessment", category: "FRACTIONAL_CISO", href: "/assessments/service/cyber-essentials-pre-assessment" },
  { key: "cyber-essentials-plus", label: "Cyber Essentials Plus Alignment", category: "FRACTIONAL_CISO", href: "/assessments/service/cyber-essentials-plus" },
  { key: "iso-27001", label: "ISO 27001 Gap Analysis", category: "FRACTIONAL_CISO", href: "/assessments/service/iso-27001" },
  { key: "m365-hardening", label: "M365 Tenancy Hardening", category: "FRACTIONAL_CISO", href: "/assessments/m365-hardening" },
  { key: "core-it-policy", label: "Core IT Policy Review and Creation", category: "FRACTIONAL_CISO", href: "/assessments/policy-review" },
  // Managed IT services
  { key: "core-it-support", label: "Core IT Support", category: "MANAGED_IT" },
  { key: "rmm", label: "RMM", category: "MANAGED_IT" },
  { key: "m365-backup", label: "365 Backup", category: "MANAGED_IT" },
  { key: "edr", label: "EDR", category: "MANAGED_IT" },
  { key: "email-security", label: "Email Security", category: "MANAGED_IT" },
  { key: "ispm", label: "ISPM", category: "MANAGED_IT" },
  { key: "xdr", label: "XDR", category: "MANAGED_IT" },
  { key: "mdr", label: "MDR", category: "MANAGED_IT" },
  { key: "security-awareness-training", label: "Security Awareness Training", category: "MANAGED_IT" },
  { key: "local-backup", label: "Local Backup", category: "MANAGED_IT" },
  { key: "cloud-backup", label: "Cloud Backup", category: "MANAGED_IT" },
  { key: "disaster-recovery", label: "Disaster Recovery", category: "MANAGED_IT" },
];

export const WORKSHOP_SERVICE_STATUS = options([
  { value: "NONE", label: "Not started", tone: "neutral" },
  { value: "PLANNED", label: "Planned", tone: "info" },
  { value: "IN_PROGRESS", label: "In progress", tone: "warning" },
  { value: "COMPLETE", label: "Complete", tone: "good" },
] as const);

export const MANAGED_SERVICE_STATUS = options([
  { value: "PRESENT", label: "Yes", tone: "good" },
  { value: "ABSENT", label: "No", tone: "danger" },
  { value: "UNKNOWN", label: "Unknown", tone: "neutral" },
  { value: "PARTIAL", label: "Partial across sites", tone: "warning" },
  { value: "CONFLICT", label: "Conflicting evidence", tone: "warning" },
] as const);

export function serviceStatusOptions(category: ServiceCategory) {
  return category === "MANAGED_IT" ? MANAGED_SERVICE_STATUS : WORKSHOP_SERVICE_STATUS;
}

export const LICENCE_PLATFORM = options([
  { value: "MICROSOFT", label: "Microsoft", tone: "info" },
  { value: "GOOGLE", label: "Google", tone: "good" },
] as const);

/** Common licence types offered as suggestions; any text is allowed. */
export const LICENCE_SUGGESTIONS: Record<string, string[]> = {
  MICROSOFT: [
    "Microsoft 365 Business Basic",
    "Microsoft 365 Business Standard",
    "Microsoft 365 Business Premium",
    "Microsoft 365 E3",
    "Microsoft 365 E5",
    "Office 365 E1",
    "Exchange Online Plan 1",
    "Microsoft 365 Copilot",
    "Defender for Business",
    "Entra ID P1",
    "Intune Plan 1",
  ],
  GOOGLE: [
    "Google Workspace Business Starter",
    "Google Workspace Business Standard",
    "Google Workspace Business Plus",
    "Google Workspace Enterprise Standard",
    "Gemini for Google Workspace",
  ],
};
