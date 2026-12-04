export type BudgetChargeType = "one-off" | "monthly" | "reference";

export interface PricebookItem {
  section: string;
  product: string;
  unit: string;
  unitPrice: number;
  chargeType: BudgetChargeType;
  specification?: string;
}

export const PRICEBOOK: PricebookItem[] = [
  { section: "Cyber controls", product: "Inside Agent (ISPM)", unit: "Per user", unitPrice: 0.58, chargeType: "monthly" },
  { section: "Cyber controls", product: "Email Security", unit: "Per user", unitPrice: 1.35, chargeType: "monthly" },
  { section: "Cyber controls", product: "Microsoft 365 Backup / Google Backup", unit: "Per user", unitPrice: 1.15, chargeType: "monthly" },
  { section: "Cyber controls", product: "Security Awareness Training", unit: "Per user", unitPrice: 1, chargeType: "monthly" },
  { section: "Cyber controls", product: "Data Loss Prevention", unit: "Per user", unitPrice: 1.35, chargeType: "monthly" },
  { section: "Cyber controls", product: "M365 Acronis ISPM", unit: "Per user", unitPrice: 1.04, chargeType: "monthly" },
  { section: "Cyber controls", product: "M365 App Security", unit: "Per user", unitPrice: 1.14, chargeType: "monthly" },
  { section: "Cyber controls", product: "Anti-virus / EDR", unit: "Per device", unitPrice: 0.63, chargeType: "monthly" },
  { section: "Cyber controls", product: "Acronis RMM", unit: "Per device", unitPrice: 0.45, chargeType: "monthly" },
  { section: "Cyber controls", product: "MDR / SOC", unit: "Per device", unitPrice: 4, chargeType: "monthly" },
  { section: "Cyber controls", product: "Local backup / cloud backup", unit: "Per TB", unitPrice: 60, chargeType: "monthly" },
  { section: "Cyber controls", product: "Disaster recovery", unit: "Per 100 compute points", unitPrice: 100, chargeType: "reference" },
  {
    section: "Servers",
    product: "Physical Server",
    unit: "Each",
    unitPrice: 17500,
    chargeType: "one-off",
    specification: "Dell PowerEdge / Lenovo ThinkSystem, 24 Core CPU, 256GB RAM, 1TB Enterprise SSD, RAID, Dual PSU, 5 Year ProSupport",
  },
  {
    section: "Servers",
    product: "Physical Server (Premium Host)",
    unit: "Each",
    unitPrice: 19500,
    chargeType: "one-off",
    specification: "24+ Core CPU, 256GB RAM, Enterprise SSD, Dual 10Gb Networking, 5 Year ProSupport",
  },
  {
    section: "Core Switching",
    product: "Ubiquiti Pro Max 48 PoE Core Switch",
    unit: "Each",
    unitPrice: 1250,
    chargeType: "one-off",
    specification: "48 Port, 10Gb Uplinks, PoE++, 720W Budget",
  },
  {
    section: "Edge Switching",
    product: "Ubiquiti Enterprise 8 PoE",
    unit: "Each",
    unitPrice: 495,
    chargeType: "one-off",
    specification: "8 x 2.5Gb PoE+, 2 x 10Gb SFP+",
  },
  {
    section: "Edge Switching",
    product: "Ubiquiti Enterprise 16 PoE",
    unit: "Each",
    unitPrice: 695,
    chargeType: "one-off",
    specification: "16 x 2.5Gb PoE+, 10Gb Uplinks",
  },
  {
    section: "Edge Switching",
    product: "Ubiquiti Enterprise 24 PoE",
    unit: "Each",
    unitPrice: 795,
    chargeType: "one-off",
    specification: "24 Port, 12 x 2.5Gb, 12 x 1Gb, 2 x 10Gb SFP+",
  },
  {
    section: "Edge Switching",
    product: "Ubiquiti Pro Max 24 PoE",
    unit: "Each",
    unitPrice: 950,
    chargeType: "one-off",
    specification: "24 Port Multi-Gig PoE",
  },
  {
    section: "Firewalls",
    product: "Smoothwall 10Gb Firewall",
    unit: "Each",
    unitPrice: 4500,
    chargeType: "one-off",
    specification: "Enterprise Firewall Appliance, 10Gb Ready",
  },
  {
    section: "Firewalls",
    product: "Smoothwall HA Firewall Pair",
    unit: "Pair",
    unitPrice: 8500,
    chargeType: "one-off",
    specification: "High Availability Firewall Cluster",
  },
  {
    section: "Wireless",
    product: "Ubiquiti U7 Pro",
    unit: "Each",
    unitPrice: 175,
    chargeType: "one-off",
    specification: "Wi-Fi 7 Access Point",
  },
  {
    section: "Wireless",
    product: "Ubiquiti U7 Pro Wall",
    unit: "Each",
    unitPrice: 200,
    chargeType: "one-off",
    specification: "Wi-Fi 7 Wall Access Point",
  },
  {
    section: "Wireless",
    product: "Ubiquiti U7 Enterprise",
    unit: "Each",
    unitPrice: 320,
    chargeType: "one-off",
    specification: "High Density Wi-Fi 7 Access Point",
  },
];

export function pricebookItem(product: string) {
  const item = PRICEBOOK.find((entry) => entry.product === product);
  if (!item) throw new Error(`Missing pricebook item: ${product}`);
  return item;
}

function inferredEdgeSwitchPortCount(model: string | null | undefined) {
  const text = (model ?? "").toLowerCase();
  if (/\bjl322a\b/.test(text)) return 48;
  if (/\bjl323a\b/.test(text) || /\bjl324a\b/.test(text)) return 24;
  return null;
}

export function edgeSwitchProduct(portCount: number | null | undefined, model?: string | null) {
  const effectivePortCount = portCount ?? inferredEdgeSwitchPortCount(model);
  if (!effectivePortCount || effectivePortCount <= 8) return { product: "Ubiquiti Enterprise 8 PoE", qtyMultiplier: 1 };
  if (effectivePortCount <= 16) return { product: "Ubiquiti Enterprise 16 PoE", qtyMultiplier: 1 };
  if (effectivePortCount <= 24) return { product: "Ubiquiti Enterprise 24 PoE", qtyMultiplier: 1 };
  return { product: "Ubiquiti Pro Max 24 PoE", qtyMultiplier: Math.ceil(effectivePortCount / 24) };
}

function textOf(...values: unknown[]) {
  return values.filter(Boolean).join(" ").toLowerCase();
}

function normaliseControlText(...values: unknown[]) {
  return textOf(...values)
    .replace(/&/g, " and ")
    .replace(/[-_/.,()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAny(text: string, terms: string[]) {
  return terms.some((term) => text.includes(term));
}

function cyberPricebookItem(product: string) {
  return PRICEBOOK.find((item) => item.product === product) ?? null;
}

export function quantityForPricebookUnit(
  item: PricebookItem | null,
  quantities: { users: number; devices: number; localDataTb: number }
) {
  if (!item) return 0;
  const unit = item.unit.toLowerCase();
  if (unit.includes("user")) return quantities.users;
  if (unit.includes("device")) return quantities.devices;
  if (unit.includes("tb")) return quantities.localDataTb;
  return 0;
}

export function matchCyberControlPricebook(control: {
  controlArea: string;
  solutionSupplier?: string | null;
  coverage?: string | null;
}) {
  const text = normaliseControlText(control.controlArea, control.solutionSupplier, control.coverage);
  const mentionsMicrosoftOrGoogle = hasAny(text, ["365", "m365", "office 365", "microsoft", "google", "workspace"]);
  const mentionsBackup = hasAny(text, ["backup", "back up", "backups", "back ups"]);

  if (hasAny(text, ["mfa", "multi factor", "multifactor", "two factor", "2fa"])) {
    return { item: null, reason: "No specific MFA pricebook item found" };
  }
  if (hasAny(text, ["inside agent", "ispm"])) return { item: cyberPricebookItem("Inside Agent (ISPM)"), reason: "Matched ISPM / Inside Agent wording" };
  if (hasAny(text, ["app security", "app protection", "cloud app", "application security", "application protection"])) return { item: cyberPricebookItem("M365 App Security"), reason: "Matched M365 app security wording" };
  if (hasAny(text, ["email", "mail", "phishing", "anti phishing"])) return { item: cyberPricebookItem("Email Security"), reason: "Matched email security wording" };
  if (mentionsBackup && mentionsMicrosoftOrGoogle) {
    return { item: cyberPricebookItem("Microsoft 365 Backup / Google Backup"), reason: "Matched Microsoft 365 / Google backup wording" };
  }
  if (hasAny(text, ["local backup", "local back up", "cloud backup", "cloud back up", "server backup", "server back up", "workload backup", "workload back up"])) {
    return { item: cyberPricebookItem("Local backup / cloud backup"), reason: "Matched local/cloud backup wording" };
  }
  if (hasAny(text, ["awareness", "training", "user education"])) return { item: cyberPricebookItem("Security Awareness Training"), reason: "Matched security awareness training wording" };
  if (hasAny(text, ["data loss", "dlp", "data leakage"])) return { item: cyberPricebookItem("Data Loss Prevention"), reason: "Matched DLP wording" };
  if (hasAny(text, ["rmm", "remote monitoring", "remote management", "patch management", "device management"])) return { item: cyberPricebookItem("Acronis RMM"), reason: "Matched RMM wording" };
  if (hasAny(text, ["mdr", "soc", "managed detection", "managed response"])) return { item: cyberPricebookItem("MDR / SOC"), reason: "Matched MDR / SOC wording" };
  if (hasAny(text, ["anti virus", "antivirus", "endpoint detection", "endpoint protection", "endpoint security", "edr"]) || /\bav\b/.test(text)) {
    return { item: cyberPricebookItem("Anti-virus / EDR"), reason: "Matched anti-virus / EDR wording" };
  }
  if (hasAny(text, ["disaster", "dr ", "draa s", "recovery"])) return { item: cyberPricebookItem("Disaster recovery"), reason: "Matched disaster recovery wording" };
  if (mentionsMicrosoftOrGoogle) return { item: cyberPricebookItem("M365 Acronis ISPM"), reason: "Matched general M365 / Google security wording" };
  return { item: null, reason: "No cyber pricebook match found" };
}
