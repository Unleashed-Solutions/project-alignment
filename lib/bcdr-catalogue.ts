export type BcdrFieldType =
  | "text"
  | "area"
  | "date"
  | "num"
  | "gbp"
  | "hours"
  | "yn"
  | "ynp"
  | "select"
  | "size";

export interface BcdrField {
  key: string;
  label: string;
  type: BcdrFieldType;
  options?: readonly string[];
}

export interface BcdrSection {
  id: string;
  title: string;
  intro: string;
  fields: BcdrField[];
}

export type BcdrApplication = Record<string, string> & { id: string };
export type BcdrCategory = "Critical" | "Standard" | "Non-critical";
export type BcdrBenchmark = {
  locRto: string;
  locRpo: string;
  cldRto: string;
  cldRpo: string;
  drRto: string;
  drRpo: string;
};
export type BcdrBenchmarks = Record<BcdrCategory, BcdrBenchmark>;
export type BcdrCatalogueData = {
  benchmarks: BcdrBenchmarks;
  applications: BcdrApplication[];
};

const emptyBenchmark = (): BcdrBenchmark => ({
  locRto: "",
  locRpo: "",
  cldRto: "",
  cldRpo: "",
  drRto: "",
  drRpo: "",
});

export const createBcdrBenchmarks = (): BcdrBenchmarks => ({
  Critical: emptyBenchmark(),
  Standard: emptyBenchmark(),
  "Non-critical": emptyBenchmark(),
});

const field = (
  key: string,
  label: string,
  type: BcdrFieldType = "text",
  options?: readonly string[],
): BcdrField => ({ key, label, type, options });
const notes = (key: string) => field(key, "Manual comments / notes", "area");

export const BCDR_SECTIONS: BcdrSection[] = [
  {
    id: "impact",
    title: "1. Application & Business Impact",
    intro: "Identify the service, its owner and the business consequence of an outage.",
    fields: [
      field("name", "Application / service name"),
      field("description", "Application / service description", "area"),
      field("bizOwner", "Business owner"),
      field("vendor", "Primary supplier / vendor"),
      field("critical", "Is it business critical?", "select", ["Yes", "No"]),
      field("category", "Benchmark category", "select", ["Critical", "Standard", "Non-critical"]),
      field("unavailable", "Effect of downtime", "area"),
      field("mtd", "Maximum tolerable downtime (hours)", "hours"),
      field("costHour", "Cost of downtime per hour (£)", "gbp"),
    ],
  },
  {
    id: "platform",
    title: "2. Hosting & Data",
    intro: "Record where the service and its protected data reside.",
    fields: [
      field("hostModel", "Hosting model", "select", ["On-premises", "Private cloud", "Azure", "AWS", "SaaS", "Hybrid", "Other"]),
      field("hostPrimary", "Primary hosting location"),
      field("hostDeps", "Infrastructure dependencies", "area"),
      field("dataTotal", "Approximate data size", "size"),
      field("dataSensitive", "Contains sensitive / confidential data?", "yn"),
    ],
  },
  {
    id: "backup",
    title: "3. Backup Protection",
    intro: "Confirm whether usable, separate and secure backup copies exist.",
    fields: [
      field("bkProtected", "Is the application backed up?", "select", ["Yes", "No", "Partially"]),
      field("bkProduct", "Backup solution / product"),
      field("bkFreq", "Backup frequency"),
      field("bkRetention", "Retention period"),
      field("bkMonitored", "Are backups monitored?", "yn"),
      field("locAvail", "Local backup available?", "yn"),
      field("cldAvail", "Cloud / offsite backup available?", "yn"),
      field("cldImmutable", "Immutable?", "yn"),
    ],
  },
  {
    id: "recovery",
    title: "4. Recovery & Continuity",
    intro: "Compare the business requirement with the recovery capability.",
    fields: [
      field("drAvail", "Offsite DR capability?", "yn"),
      field("drRunbook", "Is there a DR runbook?", "yn"),
      field("bcIncluded", "Application included in BCP?", "yn"),
    ],
  },
  {
    id: "assurance",
    title: "5. Testing & Assurance",
    intro: "A backup is not proven until recovery has been tested and evidenced.",
    fields: [
      field("locTested", "Local recovery tested?", "yn"),
      field("locAchievedRto", "Local test achieved RTO (hours)", "hours"),
      field("locAchievedRpo", "Local test achieved RPO (hours)", "hours"),
      field("cldTested", "Cloud / offsite recovery tested?", "yn"),
      field("cldAchievedRto", "Cloud / offsite test achieved RTO (hours)", "hours"),
      field("cldAchievedRpo", "Cloud / offsite test achieved RPO (hours)", "hours"),
      field("drTested", "Disaster recovery tested?", "yn"),
      field("drAchievedRto", "DR test achieved RTO (hours)", "hours"),
      field("drAchievedRpo", "DR test achieved RPO (hours)", "hours"),
      field("tsEvidence", "Evidence available?", "yn"),
      field("tsNotes", "Manual test / evidence comments", "area"),
    ],
  },
  {
    id: "assessment",
    title: "6. Risk, Cost & Required Action",
    intro: "Record the residual risk, commercial position and the action required.",
    fields: [
      field("bkAnnual", "Backup annual cost (£)", "gbp"),
      field("drAnnual", "DR annual cost (£)", "gbp"),
      field("risk", "Risk", "select", ["Critical", "High", "Medium", "Low"]),
      field("findings", "Key findings", "area"),
      field("recommendations", "Recommendations", "area"),
      field("assessorComments", "Comments / evidence notes", "area"),
      field("action", "Recommended action", "select", [
        "No action",
        "Improve backup",
        "Add local backup",
        "Add offsite/cloud backup",
        "Increase retention",
        "Improve RPO",
        "Improve RTO",
        "Introduce immutable backup",
        "Introduce DR",
        "Improve DR",
        "Create BCP",
        "Test recovery",
        "Replace backup solution",
        "Review supplier",
        "Further assessment required",
      ]),
    ],
  },
];

export function createBcdrApplication(): BcdrApplication {
  return {
    id: `app-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    hostModel: "",
  };
}

const numberValue = (value: string | undefined) => {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
};
const hasNumber = (value: string | undefined) =>
  (value ?? "").trim() !== "" && Number.isFinite(Number.parseFloat(value ?? ""));

export const sizeUnitKey = (key: string) => `${key}_u`;

export function sizeToGb(application: BcdrApplication, key: string) {
  const value = numberValue(application[key]);
  const unit = application[sizeUnitKey(key)] || "GB";
  return unit === "MB" ? value / 1024 : unit === "TB" ? value * 1024 : value;
}

export function formatSize(gb: number) {
  if (gb <= 0) return "—";
  return gb >= 1024
    ? `${(gb / 1024).toFixed(1)} TB`
    : gb >= 1
      ? `${Math.round(gb)} GB`
      : `${Math.round(gb * 1024)} MB`;
}

export function formatGbp(value: number) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(value);
}

export const hoursLabel = (value: string | undefined) =>
  hasNumber(value) ? `${numberValue(value)}h` : "—";

export function benchmarkFor(
  application: BcdrApplication,
  benchmarks?: BcdrBenchmarks,
): BcdrBenchmark {
  const category = application.category as BcdrCategory | undefined;
  if (category && benchmarks?.[category]) return benchmarks[category];
  return {
    locRto: application.locDesiredRto || "",
    locRpo: application.locDesiredRpo || "",
    cldRto: application.cldDesiredRto || "",
    cldRpo: application.cldDesiredRpo || "",
    drRto: application.drDesiredRto || "",
    drRpo: application.drDesiredRpo || "",
  };
}

export function calculateBcdr(application: BcdrApplication, benchmarks?: BcdrBenchmarks) {
  const costPerHour = hasNumber(application.costHour)
    ? numberValue(application.costHour)
    : hasNumber(application.costMin)
      ? numberValue(application.costMin) * 60
      : hasNumber(application.costDay)
        ? numberValue(application.costDay) / 24
        : 0;
  const costPerDay = hasNumber(application.costDay)
    ? numberValue(application.costDay)
    : costPerHour * 24;
  const annualProtection =
    numberValue(application.bkMonthly) * 12 +
    numberValue(application.bkAnnual) +
    numberValue(application.bkStorage) +
    numberValue(application.bkExtraStorage) +
    numberValue(application.drMonthly) * 12 +
    numberValue(application.drAnnual) +
    numberValue(application.drCompute) +
    numberValue(application.drStorage) +
    numberValue(application.drUsage) +
    numberValue(application.supMonthly) * 12 +
    numberValue(application.supAnnual);
  const upfront = numberValue(application.bkUpfront) + numberValue(application.drUpfront);
  const gap = (required: string | undefined, achievable: string | undefined) =>
    hasNumber(required) && hasNumber(achievable)
      ? numberValue(achievable) - numberValue(required)
      : null;
  const target = benchmarkFor(application, benchmarks);
  const routeGaps = [
    {
      rto: gap(target.locRto, application.locAchievedRto),
      rpo: gap(target.locRpo, application.locAchievedRpo),
    },
    {
      rto: gap(target.cldRto, application.cldAchievedRto),
      rpo: gap(target.cldRpo, application.cldAchievedRpo),
    },
    {
      rto: gap(target.drRto, application.drAchievedRto),
      rpo: gap(target.drRpo, application.drAchievedRpo),
    },
  ];
  const rtoValues = routeGaps.map((route) => route.rto).filter((value): value is number => value !== null);
  const rpoValues = routeGaps.map((route) => route.rpo).filter((value): value is number => value !== null);
  const rtoGap = rtoValues.length ? Math.max(...rtoValues) : null;
  const rpoGap = rpoValues.length ? Math.max(...rpoValues) : null;
  const knownGaps = [...rtoValues, ...rpoValues];
  const gapRisk =
    knownGaps.length === 0
      ? "Not assessed"
      : knownGaps.every((value) => value <= 0)
        ? "Within requirement"
        : knownGaps.some((value) => value >= 4)
          ? "High"
          : "Medium";
  return {
    costPerHour,
    costPerDay,
    outageCost: numberValue(application.mtd) * costPerHour + numberValue(application.costOther),
    monthlyProtection: annualProtection / 12,
    annualProtection,
    upfront,
    firstYear: annualProtection + upfront,
    rtoGap,
    rpoGap,
    gapRisk,
    dataGb:
      sizeToGb(application, "dataTotal") ||
      sizeToGb(application, "dataDb") + sizeToGb(application, "dataFiles"),
  };
}

export const gapText = (gap: number | null) =>
  gap === null ? "—" : gap > 0 ? `+${gap}h over` : "met";

export const rtoRpo = (rto: string | undefined, rpo: string | undefined) =>
  hasNumber(rto) || hasNumber(rpo) ? `${hoursLabel(rto)} / ${hoursLabel(rpo)}` : "N/A";

