import { computeQuestionnaireScore } from "@/lib/cyber-score";
import { SERVICES } from "@/lib/platform-constants";

export type ServicePresence = "PRESENT" | "ABSENT" | "UNKNOWN" | "PARTIAL" | "CONFLICT";

export type StoredService = {
  clientId: string;
  serviceKey: string;
  status: string;
  presenceOverride: boolean | null;
  providedByUnleashed: boolean | null;
  vendor: string | null;
  product: string | null;
  renewalDate: string | null;
  notes: string | null;
};

export type ServiceState = Omit<StoredService, "clientId"> & {
  manualStatus: string | null;
  provenance: string;
};

export type ServiceControl = {
  clientId: string;
  siteId: string | null;
  controlArea: string;
  installed: boolean | null;
  solutionSupplier: string | null;
};

export type FoundationsAnswer = {
  clientId: string;
  siteId: string | null;
  scopeId: string;
  questionKey: string;
  score: number | null;
};

function normalizedArea(area: string) {
  return area.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\bback up\b/g, "backup")
    .replace(/\bawarness\b/g, "awareness").replace(/\s+/g, " ").trim();
}

export function matchesServiceControl(serviceKey: string, area: string): boolean {
  const text = normalizedArea(area);
  switch (serviceKey) {
    case "core-it-support": return /^(core |managed )?it support( services?)?$/.test(text);
    case "rmm": return /\brmm\b/.test(text) || /^remote monitoring (and )?management$/.test(text);
    case "m365-backup": return /\b(microsoft 365|office 365|m365|365) backup\b/.test(text);
    case "edr": return /\bedr\b|\bendpoint detection (and )?response\b/.test(text);
    case "email-security": return /\bemail security\b/.test(text);
    case "ispm": return /\bispm\b|\bidentity security posture management\b/.test(text);
    case "xdr": return /\bxdr\b|\bextended detection (and )?response\b/.test(text);
    case "mdr": return /\bmdr\b|\bmanaged detection (and )?response\b/.test(text);
    case "security-awareness-training": return /\bsecurity awareness training\b/.test(text);
    case "local-backup": return /\blocal backup\b/.test(text);
    case "cloud-backup": return /\bcloud backup\b/.test(text) && !/\b(365|m365|microsoft|office)\b/.test(text);
    case "disaster-recovery": return /\bdisaster recovery\b/.test(text) || text === "dr";
    default: return false;
  }
}

export function managedProvision(row: { status: string; providedByUnleashed?: boolean | null } | undefined): boolean | null {
  if (row?.providedByUnleashed != null) return row.providedByUnleashed;
  if (row?.status === "UNLEASHED") return true;
  if (row && ["THIRD_PARTY", "IN_HOUSE"].includes(row.status)) return false;
  return null;
}

function legacyPresence(status: string | undefined): boolean | null {
  if (status === "NONE") return false;
  if (status && ["UNLEASHED", "THIRD_PARTY", "IN_HOUSE"].includes(status)) return true;
  return null;
}

function controlPresence(controls: ServiceControl[]): ServicePresence {
  const known = new Set(controls.map((c) => c.installed).filter((value) => value !== null));
  if (known.size > 1) return "CONFLICT";
  if (known.has(true)) return "PRESENT";
  if (known.has(false)) return "ABSENT";
  return "UNKNOWN";
}

function aggregatePresence(states: ServicePresence[]): ServicePresence {
  if (!states.length) return "UNKNOWN";
  if (states.includes("CONFLICT")) return "CONFLICT";
  if (states.every((state) => state === "PRESENT")) return "PRESENT";
  if (states.every((state) => state === "ABSENT")) return "ABSENT";
  if (states.includes("PRESENT")) return "PARTIAL";
  return "UNKNOWN";
}

export function deriveClientServices(
  client: { id: string; isMultiSite: boolean; siteIds: string[] },
  stored: StoredService[],
  controls: ServiceControl[],
  answers: FoundationsAnswer[],
): ServiceState[] {
  const scopes = client.isMultiSite ? client.siteIds : [client.id];
  const ownControls = controls.filter((c) => c.clientId === client.id);
  const ownAnswers = answers.filter((a) => a.clientId === client.id);
  const scores = scopes.map((scopeId) => computeQuestionnaireScore(Object.fromEntries(
    ownAnswers.filter((a) => a.scopeId === scopeId && a.siteId === (scopeId === client.id ? null : scopeId))
      .map((a) => [a.questionKey, a.score]),
  )));
  const answered = scores.reduce((sum, score) => sum + score.answeredCount, 0);
  const questions = scores.reduce((sum, score) => sum + score.questionCount, 0);
  const foundations = questions > 0 && answered === questions ? "COMPLETE" : answered > 0 ? "IN_PROGRESS" : "NONE";

  return SERVICES.map((def) => {
    const row = stored.find((s) => s.clientId === client.id && s.serviceKey === def.key);
    const base = {
      serviceKey: def.key, vendor: row?.vendor ?? null, product: row?.product ?? null,
      renewalDate: row?.renewalDate ?? null, notes: row?.notes ?? null,
      manualStatus: row?.status ?? null,
    };
    if (def.category !== "MANAGED_IT") {
      const manual = row && row.status !== "AUDIT";
      return {
        ...base, status: manual ? row.status : def.key === "cto-foundations" ? foundations : "NONE",
        presenceOverride: null, providedByUnleashed: null,
        provenance: def.key === "cto-foundations"
          ? `${manual ? "Manual workshop override. " : ""}CTO questionnaire: ${answered}/${questions} answered${client.isMultiSite ? ` across ${scopes.length} sites` : ""}. Complete means filled out, not compliant or certified.`
          : manual ? "Manually recorded workshop status." : "No workshop completion recorded.",
      };
    }
    const override = row?.presenceOverride ?? legacyPresence(row?.status);
    const matches = ownControls.filter((c) => matchesServiceControl(def.key, c.controlArea));
    const scopeStates = scopes.map((scopeId) => controlPresence(
      matches.filter((c) => c.siteId === (scopeId === client.id ? null : scopeId)),
    ));
    const status = override != null ? override ? "PRESENT" : "ABSENT" : aggregatePresence(scopeStates);
    const used = matches.filter((c) => scopes.includes(c.siteId ?? client.id));
    const labels = [...new Set(used.map((c) => c.controlArea))];
    const suppliers = [...new Set(used.map((c) => c.solutionSupplier?.trim()).filter((s): s is string => !!s))];
    return {
      ...base, status, presenceOverride: override, providedByUnleashed: managedProvision(row),
      provenance: override != null ? "Manual presence override; audit records remain unchanged."
        : `Cyber Controls Installed Yes/No: ${labels.join(", ") || "no mapped evidence"}. ${used.filter((c) => c.installed === null).length} unconfirmed records.${client.isMultiSite ? ` ${scopeStates.filter((s) => s === "PRESENT").length}/${scopes.length} sites confirmed present; client-wide rows do not establish each site's coverage.` : ""}${suppliers.length ? ` Audit solution/supplier: ${suppliers.join(", ")} (not evidence of Unleashed provision).` : ""}`,
    };
  });
}

export function canCreateServiceGap(state: Pick<ServiceState, "providedByUnleashed">) {
  return state.providedByUnleashed === false;
}

export class ServiceChoiceError extends Error {}

export function parseManagedServiceChoices(fd: FormData) {
  const presence = fd.get("presence");
  const provider = fd.get("providedByUnleashed");
  if (!["AUDIT", "YES", "NO"].includes(String(presence)) || !["", "YES", "NO"].includes(String(provider))) {
    throw new ServiceChoiceError("Reload the service form and choose valid presence and Unleashed provision values.");
  }
  return {
    status: "AUDIT",
    presenceOverride: presence === "AUDIT" ? null : presence === "YES",
    providedByUnleashed: provider === "" ? null : provider === "YES",
  };
}
