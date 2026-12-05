export const SPECIALIST_META_KEY = "__specialist__";

export const MSP_SCORE_GUIDANCE = [
  { score: 0, label: "Critical / not provided", description: "The requirement is absent or presents a critical service, security or commercial gap." },
  { score: 1, label: "Poor", description: "A limited capability exists but serious weaknesses, unmanaged risks or unclear ownership remain." },
  { score: 2, label: "Significant improvement required", description: "The requirement is partly met, but material gaps prevent reliable or consistent delivery." },
  { score: 3, label: "Meets requirement", description: "The current service meets the documented organisational requirement with adequate evidence." },
  { score: 4, label: "Good", description: "The service performs well, is consistently evidenced and has only minor improvement opportunities." },
  { score: 5, label: "Excellent", description: "The requirement is exceeded through proactive management, measurable improvement and strategic value." },
] as const;

export const MSP_IMPORTANCE = ["Low", "Medium", "High", "Critical"] as const;
export const MSP_POSITIONS = ["Yes", "Partially", "No", "N/A"] as const;

export interface MspQuestionExtras {
  importance: string;
  position: string;
  risk: string;
  recommendation: string;
  futureRequirement: string;
  customerComments: string;
}

export const EMPTY_MSP_EXTRAS: MspQuestionExtras = {
  importance: "",
  position: "",
  risk: "",
  recommendation: "",
  futureRequirement: "",
  customerComments: "",
};

export function parseMspExtras(value: string | null | undefined): MspQuestionExtras {
  if (!value) return EMPTY_MSP_EXTRAS;
  try {
    const parsed = JSON.parse(value) as Partial<MspQuestionExtras>;
    return { ...EMPTY_MSP_EXTRAS, ...parsed };
  } catch {
    return { ...EMPTY_MSP_EXTRAS, customerComments: value };
  }
}

export const MSP_ORGANISATION_FIELDS = [
  ["organisationName", "Organisation name"],
  ["assessmentDate", "Assessment date"],
  ["assessor", "Assessor"],
  ["primaryContact", "Primary customer contact"],
  ["users", "Number of users"],
  ["sites", "Number of sites"],
  ["currentSupplier", "Current MSP / primary IT supplier"],
  ["purpose", "Purpose of review"],
  ["businessDrivers", "Business drivers and known concerns"],
  ["scope", "Assessment scope and exclusions"],
] as const;

export const MSP_SERVICE_CATEGORIES = [
  "MSP / support",
  "Microsoft licensing",
  "Cybersecurity",
  "Backup",
  "Connectivity",
  "Firewall / network",
  "Telephony",
  "Cloud / Azure",
  "Software / SaaS",
  "Other services",
] as const;

export const MSP_SERVICE_OUTCOMES = [
  "Retain",
  "Retain & improve",
  "Renegotiate",
  "Consolidate",
  "Replace",
  "Retender",
  "Bring in-house",
  "Further review required",
] as const;

export interface MspServiceRow {
  id: string;
  name: string;
  category: string;
  description: string;
  supplier: string;
  product: string;
  owner: string;
  criticality: string;
  quantityPurchased: string;
  quantityAssigned: string;
  quantityUsed: string;
  unitCost: string;
  monthlyCost: string;
  annualCost: string;
  oneOffCost: string;
  renewalDate: string;
  noticePeriod: string;
  endOfSupport: string;
  outcome: string;
  notes: string;
}

export function createMspServiceRow(): MspServiceRow {
  return {
    id: `svc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: "",
    category: "MSP / support",
    description: "",
    supplier: "",
    product: "",
    owner: "",
    criticality: "",
    quantityPurchased: "",
    quantityAssigned: "",
    quantityUsed: "",
    unitCost: "",
    monthlyCost: "",
    annualCost: "",
    oneOffCost: "",
    renewalDate: "",
    noticePeriod: "",
    endOfSupport: "",
    outcome: "",
    notes: "",
  };
}

export interface MspSpecialistData {
  organisation: Record<string, string>;
  sectionNotes: Record<string, string>;
  services: MspServiceRow[];
}

export function emptyMspSpecialistData(): MspSpecialistData {
  return { organisation: {}, sectionNotes: {}, services: [] };
}

export function parseMspSpecialistData(value: string | null | undefined): MspSpecialistData {
  if (!value) return emptyMspSpecialistData();
  try {
    const parsed = JSON.parse(value) as Partial<MspSpecialistData>;
    return {
      organisation: parsed.organisation ?? {},
      sectionNotes: parsed.sectionNotes ?? {},
      services: Array.isArray(parsed.services) ? parsed.services : [],
    };
  } catch {
    return emptyMspSpecialistData();
  }
}

function numberValue(value: string | undefined) {
  const number = Number.parseFloat(value ?? "");
  return Number.isFinite(number) ? number : 0;
}

export function summariseMspServices(services: MspServiceRow[]) {
  const rows = services.filter((service) => service.name.trim() || service.product.trim());
  const annual = (service: MspServiceRow) =>
    numberValue(service.monthlyCost) * 12 + numberValue(service.annualCost);
  const monthly = rows.reduce((sum, service) => sum + numberValue(service.monthlyCost), 0);
  const annualRecurring = rows.reduce((sum, service) => sum + annual(service), 0);
  const oneOff = rows.reduce((sum, service) => sum + numberValue(service.oneOffCost), 0);
  const unusedLicenceCost = rows.reduce((sum, service) => {
    const unused = Math.max(0, numberValue(service.quantityPurchased) - numberValue(service.quantityUsed));
    return sum + unused * numberValue(service.unitCost) * 12;
  }, 0);
  const seen = new Map<string, number>();
  for (const service of rows) {
    const key = (service.product || service.name).trim().toLowerCase();
    if (key) seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const now = Date.now();
  const within = (value: string, days: number) => {
    const time = Date.parse(value);
    return !Number.isNaN(time) && time >= now && time <= now + days * 86400000;
  };
  return {
    rows,
    monthly,
    annualRecurring,
    oneOff,
    firstYear: annualRecurring + oneOff,
    threeYear: annualRecurring * 3 + oneOff,
    unusedLicenceCost,
    duplicates: [...seen.entries()].filter(([, count]) => count > 1).map(([name]) => name),
    unknownCosts: rows.filter((service) => annual(service) === 0),
    unknownRenewals: rows.filter((service) => Number.isNaN(Date.parse(service.renewalDate))),
    renewingSoon: rows.filter((service) => within(service.renewalDate, 180)),
    endOfSupport: rows.filter((service) => within(service.endOfSupport, 365)),
    byCategory: MSP_SERVICE_CATEGORIES.map((category) => {
      const categoryRows = rows.filter((service) => service.category === category);
      return {
        category,
        count: categoryRows.length,
        annual: categoryRows.reduce((sum, service) => sum + annual(service), 0),
      };
    }).filter((item) => item.count > 0),
  };
}

export const M365_PILLARS = ["Identity", "Devices", "Apps", "Data", "Infrastructure"] as const;
export const M365_TENANT_FIELDS = [
  ["organisation", "Organisation"],
  ["tenant", "Tenant name"],
  ["domain", "Primary domain"],
  ["licensedUsers", "Licensed users"],
  ["activeUsers", "Active users"],
  ["licences", "Microsoft 365 licence types"],
  ["securityLicences", "Microsoft security products / licences"],
  ["assessmentDate", "Assessment date"],
  ["assessor", "Assessor"],
  ["customerContact", "Customer contact"],
  ["comments", "General comments"],
] as const;

export const M365_CONTROL_SECTIONS = [
  { id: "identity", title: "Identity Security", controls: ["MFA", "Phishing-resistant MFA for privileged users", "Conditional Access", "Privileged / admin accounts", "PIM", "Legacy authentication", "Risky users / sign-ins", "Guest accounts", "Dormant accounts", "Joiner / mover / leaver controls"] },
  { id: "device", title: "Device Security", controls: ["Intune / MDM", "Device compliance", "Defender for Endpoint", "Endpoint security policies", "BitLocker", "Local administrator control", "OS patching", "Application patching", "Unsupported devices", "Device monitoring"] },
  { id: "email", title: "Email, Apps & Collaboration", controls: ["Exchange Online protection", "Anti-phishing", "Safe Links", "Safe Attachments", "Impersonation protection", "Mail forwarding", "Teams security", "Enterprise applications", "OAuth permissions", "Third-party applications"] },
  { id: "data", title: "Data, SharePoint & OneDrive", controls: ["External sharing", "Anyone links", "SharePoint permissions", "OneDrive permissions", "Guest access", "Sensitive information", "Sensitivity labels", "DLP", "Retention", "Information protection"] },
  { id: "privileged", title: "Privileged Access & Administration", controls: ["Global Administrator membership", "Separate admin accounts", "MFA for admins", "Conditional Access for admins", "PIM", "Break-glass accounts", "Service accounts", "Service principals", "Third-party / MSP administration", "Administrative consent"] },
  { id: "monitoring", title: "Monitoring & Security Operations", controls: ["Audit logging", "Defender alerts", "Incident monitoring", "Risky sign-ins", "Risky users", "Alert ownership", "Escalation", "Incident response", "Security reporting", "Review frequency"] },
] as const;

export interface M365Improvement {
  id: string;
  action: string;
  category: string;
  currentPoints: string;
  maximumPoints: string;
  expectedPoints: string;
  risk: string;
  tier: string;
  effort: string;
  userImpact: string;
  currentConfiguration: string;
  finding: string;
  riskDetail: string;
  recommendation: string;
  implementationNotes: string;
  evidence: string;
  owner: string;
  status: string;
  targetDate: string;
  customerComments: string;
}

export function createM365Improvement(): M365Improvement {
  return {
    id: `m365-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    action: "",
    category: "Identity",
    currentPoints: "",
    maximumPoints: "",
    expectedPoints: "",
    risk: "Medium",
    tier: "Core",
    effort: "Moderate",
    userImpact: "Moderate",
    currentConfiguration: "",
    finding: "",
    riskDetail: "",
    recommendation: "",
    implementationNotes: "",
    evidence: "",
    owner: "",
    status: "Not started",
    targetDate: "",
    customerComments: "",
  };
}

export interface M365SpecialistData {
  tenant: Record<string, string>;
  secureScore: Record<string, string>;
  improvements: M365Improvement[];
}

export function emptyM365SpecialistData(): M365SpecialistData {
  return { tenant: {}, secureScore: {}, improvements: [] };
}

export function parseM365SpecialistData(value: string | null | undefined): M365SpecialistData {
  if (!value) return emptyM365SpecialistData();
  try {
    const parsed = JSON.parse(value) as Partial<M365SpecialistData>;
    return {
      tenant: parsed.tenant ?? {},
      secureScore: parsed.secureScore ?? {},
      improvements: Array.isArray(parsed.improvements) ? parsed.improvements : [],
    };
  } catch {
    return emptyM365SpecialistData();
  }
}

export function calculateM365Scenario(data: M365SpecialistData) {
  const current = numberValue(data.secureScore.currentPoints);
  const maximum = numberValue(data.secureScore.maximumPoints);
  const gain = (improvement: M365Improvement) =>
    Math.max(0, Math.min(numberValue(improvement.expectedPoints), numberValue(improvement.maximumPoints) || numberValue(improvement.expectedPoints)) - numberValue(improvement.currentPoints));
  const priority = data.improvements.filter((item) => ["Critical", "High"].includes(item.risk));
  const priorityGain = priority.reduce((sum, item) => sum + gain(item), 0);
  const allGain = data.improvements.reduce((sum, item) => sum + gain(item), 0);
  const percent = (points: number) => maximum > 0 ? Math.min(100, (points / maximum) * 100) : 0;
  return {
    current,
    maximum,
    currentPercent: percent(current),
    priorityPercent: percent(current + priorityGain),
    allPercent: percent(current + allGain),
    priorityGain,
    allGain,
    gain,
  };
}

export function formatGbp(value: number) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  }).format(value);
}
