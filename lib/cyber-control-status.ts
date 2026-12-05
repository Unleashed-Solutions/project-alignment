export type ControlImplementationState = "present" | "missing" | "partial" | "unknown";

export interface CyberControlStatusInput {
  title?: string | null;
  controlArea?: string | null;
  implemented?: boolean | null;
  installed?: boolean | null;
  status?: string | null;
  coverage?: string | null;
  solutionSupplier?: string | null;
}

export interface BackupDrControlStatus {
  key: "local-backup" | "cloud-backup" | "m365-backup" | "disaster-recovery";
  label: string;
  shortLabel: string;
  state: ControlImplementationState;
  solutionSupplier: string | null;
  coverage: string | null;
}

export interface BackupDrSupplierProfile {
  suppliers: string[];
  multiPlatform: boolean;
}

const SCHOOLS_WITHOUT_AUTHORITATIVE_CYBER_AUDIT = new Set([
  "camelford community primary school",
]);

export function hasAuthoritativeCyberAuditEvidence(schoolName: string | null | undefined): boolean {
  return !SCHOOLS_WITHOUT_AUTHORITATIVE_CYBER_AUDIT.has((schoolName ?? "").trim().toLowerCase());
}

const BACKUP_DR_CONTROLS = [
  {
    key: "local-backup",
    label: "Local backup",
    shortLabel: "LOCAL",
    match: (value: string) => value.includes("local backup"),
  },
  {
    key: "cloud-backup",
    label: "Cloud backup",
    shortLabel: "CLOUD",
    match: (value: string) =>
      value.includes("cloud backup") &&
      !value.includes("365") &&
      !value.includes("m365") &&
      !value.includes("microsoft"),
  },
  {
    key: "m365-backup",
    label: "Microsoft 365 backup",
    shortLabel: "365",
    match: (value: string) =>
      value.includes("microsoft 365 backup") ||
      value.includes("m365 backup") ||
      value.includes("office 365 backup") ||
      value.includes("365 backup"),
  },
  {
    key: "disaster-recovery",
    label: "Disaster recovery",
    shortLabel: "DR",
    match: (value: string) => value.includes("disaster recovery") || /\bdr\b/.test(value),
  },
] as const;

function normalizeControlLabel(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bback up\b/g, "backup")
    .trim();
}

export function controlImplementationState(
  control: CyberControlStatusInput,
): ControlImplementationState {
  const implemented = control.implemented ?? control.installed ?? null;
  const evidence =
    `${control.title ?? ""} ${control.controlArea ?? ""} ${control.status ?? ""} ${control.coverage ?? ""}`.toLowerCase();
  if (/\b(partial|partially|limited|some)\b/.test(evidence) || control.status === "IN_PROGRESS") {
    return "partial";
  }
  if (implemented === true) return "present";
  if (implemented === false) return "missing";
  if (/\b(complete|installed|implemented|in place|yes)\b/.test(evidence)) return "present";
  if (/\b(not installed|not implemented|missing|none|no)\b/.test(evidence)) return "missing";
  return "unknown";
}

export function buildBackupDrControlStatuses(
  controls: CyberControlStatusInput[],
): BackupDrControlStatus[] {
  return BACKUP_DR_CONTROLS.map((definition) => {
    const matches = controls.filter((control) =>
      definition.match(normalizeControlLabel(control.title ?? control.controlArea)),
    );
    const states = matches.map(controlImplementationState);
    let state: ControlImplementationState = "unknown";
    if (states.includes("partial") || (states.includes("present") && states.includes("missing"))) {
      state = "partial";
    } else if (states.includes("present")) {
      state = "present";
    } else if (states.includes("missing")) {
      state = "missing";
    }
    return {
      key: definition.key,
      label: definition.label,
      shortLabel: definition.shortLabel,
      state,
      solutionSupplier:
        matches
          .map((control) => normalizeBackupDrSupplier(control.solutionSupplier))
          .find(Boolean) ?? null,
      coverage: matches.map((control) => control.coverage).find(Boolean) ?? null,
    };
  });
}

function normalizeBackupDrSupplier(value: string | null | undefined): string | null {
  const label = (value ?? "").replace(/\s+/g, " ").trim();
  const normalized = label.toLowerCase();
  if (
    !label ||
    /^(yes|no|n\/?a|na|none|unknown|not recorded|not applicable|tbc|partial|implemented|installed)\b/.test(normalized) ||
    /^[-—]$/.test(normalized)
  ) {
    return null;
  }
  if (normalized.includes("acronis")) return "Acronis";
  if (normalized.includes("veeam")) return "Veeam";
  if (normalized.includes("dropsuite")) return "Dropsuite";
  if (normalized.includes("datto")) return "Datto";
  if (normalized.includes("barracuda") || normalized.includes("baracuda")) return "Barracuda";
  if (normalized.includes("synology")) return "Synology";
  if (normalized.includes("backupify")) return "Backupify";
  if (normalized.includes("commvault")) return "Commvault";
  if (normalized.includes("rubrik")) return "Rubrik";
  if (normalized.includes("carbonite")) return "Carbonite";
  if (normalized.includes("n-able") || normalized.includes("nable") || normalized.includes("cove")) {
    return "N-able Cove";
  }
  if (normalized.includes("microsoft") || normalized.includes("azure")) return "Microsoft";
  return label;
}

export function buildBackupDrSupplierProfile(
  controls: CyberControlStatusInput[],
): BackupDrSupplierProfile {
  const suppliers = [
    ...new Map(
      controls
        .filter((control) => {
          const value = normalizeControlLabel(control.title ?? control.controlArea);
          return BACKUP_DR_CONTROLS.some((definition) => definition.match(value));
        })
        .map((control) => normalizeBackupDrSupplier(control.solutionSupplier))
        .filter((supplier): supplier is string => Boolean(supplier))
        .map((supplier) => [supplier.toLowerCase(), supplier]),
    ).values(),
  ].sort((left, right) => left.localeCompare(right));
  return {
    suppliers,
    multiPlatform: suppliers.length > 1,
  };
}
