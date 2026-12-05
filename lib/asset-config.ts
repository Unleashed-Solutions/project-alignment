import {
  WARRANTY_STATUS_OPTIONS,
  CRITICALITY_OPTIONS,
  STATUS_OPTIONS,
  SUPPORT_STATUS_OPTIONS,
  RISK_RATING_OPTIONS,
  MIGRATION_STATUS_OPTIONS,
  PHYSICAL_VIRTUAL_OPTIONS,
  DEPLOYMENT_MODEL_OPTIONS,
  NETWORK_ASSET_TYPE_OPTIONS,
} from "@/lib/enums";

export type FieldType = "text" | "textarea" | "number" | "boolean" | "select" | "date";

export interface AssetFieldConfig {
  /** Prisma model field name */
  key: string;
  /** Column / form label */
  label: string;
  type: FieldType;
  /** Options for select fields */
  options?: readonly { value: string; label: string }[];
  /** Keywords used to auto-match this field against Excel column headers (lowercased) */
  matchKeywords: string[];
  /** Whether this field is required when creating a new row */
  required?: boolean;
  /** Column width hint (tailwind class) */
  width?: string;
}

export type AssetCategorySlug =
  | "data-infra"
  | "network"
  | "client-compute"
  | "software"
  | "cyber"
  | "migration";

export interface AssetCategoryConfig {
  slug: AssetCategorySlug;
  label: string;
  /** Value of the AssetCategory / recompute-assessment enum */
  assessCategory:
    | "DATA_INFRA"
    | "NETWORK"
    | "CLIENT_COMPUTE"
    | "SOFTWARE"
    | "CYBER"
    | "MIGRATION";
  /** Field to use as the primary display name for the row */
  titleField: string;
  fields: AssetFieldConfig[];
}

export const ASSET_CATEGORIES: Record<AssetCategorySlug, AssetCategoryConfig> = {
  "data-infra": {
    slug: "data-infra",
    label: "Data Infrastructure",
    assessCategory: "DATA_INFRA",
    titleField: "serverName",
    fields: [
      { key: "assetId", label: "Asset ID", type: "text", matchKeywords: ["asset id", "asset no", "asset tag"] },
      { key: "serverName", label: "Server Name", type: "text", required: true, matchKeywords: ["server name", "hostname", "server"] },
      { key: "physicalVirtual", label: "Physical/Virtual", type: "select", options: PHYSICAL_VIRTUAL_OPTIONS, matchKeywords: ["physical", "virtual", "physical/virtual"] },
      { key: "manufacturer", label: "Manufacturer", type: "text", matchKeywords: ["manufacturer", "make", "vendor"] },
      { key: "model", label: "Model", type: "text", matchKeywords: ["model"] },
      { key: "serialNumber", label: "Serial Number", type: "text", matchKeywords: ["serial", "s/n"] },
      { key: "osHypervisor", label: "OS/Hypervisor", type: "text", matchKeywords: ["os", "hypervisor", "operating system"] },
      { key: "roleWorkload", label: "Role/Workload", type: "text", matchKeywords: ["role", "workload", "function"] },
      { key: "capacityTb", label: "Capacity TB", type: "number", matchKeywords: ["capacity tb", "capacity"] },
      { key: "usedTb", label: "Used TB", type: "number", matchKeywords: ["used tb", "used"] },
      { key: "location", label: "Location/Host", type: "text", matchKeywords: ["location", "host", "site"] },
      { key: "warrantyStatus", label: "Warranty Status", type: "select", options: WARRANTY_STATUS_OPTIONS, matchKeywords: ["warranty status"] },
      { key: "warrantyExpiry", label: "Warranty Expiry", type: "date", matchKeywords: ["warranty expiry", "warranty end", "warranty date"] },
      { key: "endOfSupport", label: "End of Support", type: "date", matchKeywords: ["end of support", "eos"] },
      { key: "endOfServiceLife", label: "End of Service Life", type: "date", matchKeywords: ["end of service life", "eosl"] },
      { key: "currentHardwareCost", label: "Current Hardware Cost (£)", type: "number", matchKeywords: ["hardware cost", "capex hardware"] },
      { key: "currentSoftwareCost", label: "Current Software Cost (£)", type: "number", matchKeywords: ["software cost", "capex software", "licence cost"] },
      { key: "currentSupportCost", label: "Current Support Cost (£)", type: "number", matchKeywords: ["support cost", "maintenance cost", "capex support"] },
      { key: "currentMonthlyCost", label: "Current Monthly Cost (£)", type: "number", matchKeywords: ["monthly cost", "recurring cost", "opex"] },
      { key: "currentQuantity", label: "Quantity", type: "number", matchKeywords: ["quantity", "qty"] },
      { key: "newHardwareCost", label: "New Hardware Cost (£)", type: "number", matchKeywords: ["new hardware cost", "replacement hardware cost"] },
      { key: "newSoftwareCost", label: "New Software Cost (£)", type: "number", matchKeywords: ["new software cost", "replacement software cost"] },
      { key: "newSupportCost", label: "New Support Cost (£)", type: "number", matchKeywords: ["new support cost", "replacement support cost"] },
      { key: "newMonthlyCost", label: "New Monthly Cost (£)", type: "number", matchKeywords: ["new monthly cost", "replacement monthly cost"] },
      { key: "newQuantity", label: "New Quantity", type: "number", matchKeywords: ["new quantity", "replacement quantity"] },
    ],
  },
  network: {
    slug: "network",
    label: "Network & WiFi",
    assessCategory: "NETWORK",
    titleField: "name",
    fields: [
      { key: "assetId", label: "Asset ID", type: "text", matchKeywords: ["asset id", "asset no", "asset tag"] },
      { key: "assetType", label: "Type", type: "select", options: NETWORK_ASSET_TYPE_OPTIONS, matchKeywords: ["type", "device type", "asset type"] },
      { key: "name", label: "Name", type: "text", required: true, matchKeywords: ["name", "device name", "hostname"] },
      { key: "manufacturer", label: "Manufacturer", type: "text", matchKeywords: ["manufacturer", "make", "vendor"] },
      { key: "model", label: "Model", type: "text", matchKeywords: ["model"] },
      { key: "serialNumber", label: "Serial Number", type: "text", matchKeywords: ["serial", "s/n"] },
      { key: "firmwareVersion", label: "Firmware Version", type: "text", matchKeywords: ["firmware"] },
      { key: "wifiStandard", label: "Wi-Fi Standard", type: "text", matchKeywords: ["wi-fi standard", "wifi standard", "wireless standard", "802.11 standard"] },
      { key: "portCount", label: "Port Count", type: "number", matchKeywords: ["port count", "ports"] },
      { key: "poe", label: "PoE?", type: "boolean", matchKeywords: ["poe"] },
      { key: "location", label: "Location", type: "text", matchKeywords: ["location", "site"] },
      { key: "warrantyStatus", label: "Warranty Status", type: "select", options: WARRANTY_STATUS_OPTIONS, matchKeywords: ["warranty status"] },
      { key: "warrantyExpiry", label: "Warranty Expiry", type: "date", matchKeywords: ["warranty expiry", "warranty end"] },
      { key: "endOfSupport", label: "End of Support", type: "date", matchKeywords: ["end of support", "eos"] },
      { key: "endOfServiceLife", label: "End of Service Life", type: "date", matchKeywords: ["end of service life", "eosl"] },
      { key: "currentHardwareCost", label: "Current Hardware Cost (£)", type: "number", matchKeywords: ["hardware cost", "capex hardware"] },
      { key: "currentSoftwareCost", label: "Current Software Cost (£)", type: "number", matchKeywords: ["software cost", "capex software", "licence cost"] },
      { key: "currentSupportCost", label: "Current Support Cost (£)", type: "number", matchKeywords: ["support cost", "maintenance cost", "capex support"] },
      { key: "currentMonthlyCost", label: "Current Monthly Cost (£)", type: "number", matchKeywords: ["monthly cost", "recurring cost", "opex"] },
      { key: "currentQuantity", label: "Quantity", type: "number", matchKeywords: ["quantity", "qty"] },
      { key: "newHardwareCost", label: "New Hardware Cost (£)", type: "number", matchKeywords: ["new hardware cost", "replacement hardware cost"] },
      { key: "newSoftwareCost", label: "New Software Cost (£)", type: "number", matchKeywords: ["new software cost", "replacement software cost"] },
      { key: "newSupportCost", label: "New Support Cost (£)", type: "number", matchKeywords: ["new support cost", "replacement support cost"] },
      { key: "newMonthlyCost", label: "New Monthly Cost (£)", type: "number", matchKeywords: ["new monthly cost", "replacement monthly cost"] },
      { key: "newQuantity", label: "New Quantity", type: "number", matchKeywords: ["new quantity", "replacement quantity"] },
    ],
  },
  "client-compute": {
    slug: "client-compute",
    label: "Client Compute",
    assessCategory: "CLIENT_COMPUTE",
    titleField: "deviceCategory",
    fields: [
      { key: "deviceCategory", label: "Device Category", type: "text", required: true, matchKeywords: ["device category", "category", "device type"] },
      { key: "manufacturer", label: "Manufacturer", type: "text", matchKeywords: ["manufacturer", "make", "vendor"] },
      { key: "model", label: "Model", type: "text", matchKeywords: ["model"] },
      { key: "operatingSystem", label: "Operating System", type: "text", matchKeywords: ["operating system", "os"] },
      { key: "quantity", label: "Quantity", type: "number", matchKeywords: ["quantity", "qty"] },
      { key: "ownerDepartment", label: "Owner/Department", type: "text", matchKeywords: ["owner", "department"] },
      { key: "location", label: "Location", type: "text", matchKeywords: ["location", "site"] },
      { key: "assetTag", label: "Asset Tag", type: "text", matchKeywords: ["asset tag", "asset id"] },
      { key: "serialNumber", label: "Serial Number", type: "text", matchKeywords: ["serial", "s/n"] },
      { key: "warrantyStatus", label: "Warranty Status", type: "select", options: WARRANTY_STATUS_OPTIONS, matchKeywords: ["warranty status"] },
      { key: "warrantyExpiry", label: "Warranty Expiry", type: "date", matchKeywords: ["warranty expiry", "warranty end"] },
      { key: "endOfSupport", label: "End of Support", type: "date", matchKeywords: ["end of support", "eos"] },
      { key: "endOfServiceLife", label: "End of Service Life", type: "date", matchKeywords: ["end of service life", "eosl"] },
      { key: "replacementPriority", label: "Replacement Priority", type: "select", options: CRITICALITY_OPTIONS, matchKeywords: ["replacement priority", "priority"] },
      { key: "currentHardwareCost", label: "Current Hardware Cost (£)", type: "number", matchKeywords: ["hardware cost", "capex hardware"] },
      { key: "currentSoftwareCost", label: "Current Software Cost (£)", type: "number", matchKeywords: ["software cost", "capex software", "licence cost"] },
      { key: "currentSupportCost", label: "Current Support Cost (£)", type: "number", matchKeywords: ["support cost", "maintenance cost", "capex support"] },
      { key: "currentMonthlyCost", label: "Current Monthly Cost (£)", type: "number", matchKeywords: ["monthly cost", "recurring cost", "opex"] },
      { key: "newHardwareCost", label: "New Hardware Cost (£)", type: "number", matchKeywords: ["new hardware cost", "replacement hardware cost"] },
      { key: "newSoftwareCost", label: "New Software Cost (£)", type: "number", matchKeywords: ["new software cost", "replacement software cost"] },
      { key: "newSupportCost", label: "New Support Cost (£)", type: "number", matchKeywords: ["new support cost", "replacement support cost"] },
      { key: "newMonthlyCost", label: "New Monthly Cost (£)", type: "number", matchKeywords: ["new monthly cost", "replacement monthly cost"] },
      { key: "newQuantity", label: "New Quantity", type: "number", matchKeywords: ["new quantity", "replacement quantity"] },
      { key: "notes", label: "Notes", type: "textarea", matchKeywords: ["notes", "comments"] },
    ],
  },
  software: {
    slug: "software",
    label: "Software",
    assessCategory: "SOFTWARE",
    titleField: "softwareSystem",
    fields: [
      { key: "softwareSystem", label: "Software/System", type: "text", required: true, matchKeywords: ["software", "system", "application"] },
      { key: "category", label: "Category", type: "text", matchKeywords: ["category"] },
      { key: "supplier", label: "Supplier", type: "text", matchKeywords: ["supplier", "vendor"] },
      { key: "purpose", label: "Purpose", type: "text", matchKeywords: ["purpose", "description"] },
      { key: "deploymentModel", label: "Cloud/On-Prem/Hybrid", type: "select", options: DEPLOYMENT_MODEL_OPTIONS, matchKeywords: ["cloud", "on-prem", "deployment", "hosting"] },
      { key: "usersLicences", label: "Users/Licences", type: "text", matchKeywords: ["users", "licences", "licenses"] },
      { key: "owner", label: "Owner", type: "text", matchKeywords: ["owner"] },
      { key: "contractRenewalDate", label: "Contract/Renewal Date", type: "date", matchKeywords: ["renewal", "contract date", "expiry"] },
      { key: "supportStatus", label: "Support Status", type: "select", options: SUPPORT_STATUS_OPTIONS, matchKeywords: ["support status", "status"] },
      { key: "currentHardwareCost", label: "Current Hardware Cost (£)", type: "number", matchKeywords: ["hardware cost", "capex hardware"] },
      { key: "currentSoftwareCost", label: "Current Software Cost (£)", type: "number", matchKeywords: ["software cost", "capex software", "licence cost"] },
      { key: "currentSupportCost", label: "Current Support Cost (£)", type: "number", matchKeywords: ["support cost", "maintenance cost", "capex support"] },
      { key: "currentMonthlyCost", label: "Current Monthly Cost (£)", type: "number", matchKeywords: ["monthly cost", "recurring cost", "opex"] },
      { key: "currentQuantity", label: "Quantity", type: "number", matchKeywords: ["quantity", "qty"] },
      { key: "newHardwareCost", label: "New Hardware Cost (£)", type: "number", matchKeywords: ["new hardware cost", "replacement hardware cost"] },
      { key: "newSoftwareCost", label: "New Software Cost (£)", type: "number", matchKeywords: ["new software cost", "replacement software cost"] },
      { key: "newSupportCost", label: "New Support Cost (£)", type: "number", matchKeywords: ["new support cost", "replacement support cost"] },
      { key: "newMonthlyCost", label: "New Monthly Cost (£)", type: "number", matchKeywords: ["new monthly cost", "replacement monthly cost"] },
      { key: "newQuantity", label: "New Quantity", type: "number", matchKeywords: ["new quantity", "replacement quantity"] },
      { key: "dataHeld", label: "Data Held", type: "textarea", matchKeywords: ["data held", "data"] },
      { key: "integrationNotes", label: "Integration Notes", type: "textarea", matchKeywords: ["integration"] },
      { key: "risksActions", label: "Risks/Actions", type: "textarea", matchKeywords: ["risks", "actions"] },
    ],
  },
  cyber: {
    slug: "cyber",
    label: "Cyber Security Controls",
    assessCategory: "CYBER",
    titleField: "controlArea",
    fields: [
      { key: "controlArea", label: "Control Area", type: "text", required: true, matchKeywords: ["control area", "control", "area"] },
      { key: "partOfBrilliantBasics", label: "Part of Brilliant Basics?", type: "boolean", matchKeywords: ["part of brilliant basics", "brilliant basics", "basic control"] },
      { key: "installed", label: "Installed", type: "boolean", matchKeywords: ["installed", "implemented", "in use", "in place", "yes no", "yes / no", "deployed", "operational", "in operation"] },
      { key: "solutionSupplier", label: "Solution/Supplier", type: "text", matchKeywords: ["solution", "supplier"] },
      { key: "coverage", label: "Coverage", type: "text", matchKeywords: ["coverage"] },
      { key: "mfaEnabled", label: "MFA Enabled?", type: "boolean", matchKeywords: ["mfa"] },
      { key: "adminOwner", label: "Admin Owner", type: "text", matchKeywords: ["admin owner", "owner"] },
      { key: "lastTestedReviewed", label: "Last Tested/Reviewed", type: "date", matchKeywords: ["last tested", "reviewed"] },
      { key: "renewalExpiryDate", label: "Renewal/Expiry Date", type: "date", matchKeywords: ["renewal", "expiry"] },
      { key: "status", label: "Status", type: "select", options: STATUS_OPTIONS, matchKeywords: ["status"] },
      { key: "riskRating", label: "Risk Rating", type: "select", options: RISK_RATING_OPTIONS, matchKeywords: ["risk rating", "risk"] },
      { key: "currentHardwareCost", label: "Current Hardware Cost (£)", type: "number", matchKeywords: ["hardware cost", "capex hardware"] },
      { key: "currentSoftwareCost", label: "Current Software Cost (£)", type: "number", matchKeywords: ["software cost", "capex software", "licence cost"] },
      { key: "currentSupportCost", label: "Current Support Cost (£)", type: "number", matchKeywords: ["support cost", "maintenance cost", "capex support"] },
      { key: "currentMonthlyCost", label: "Current Monthly Cost (£)", type: "number", matchKeywords: ["monthly cost", "recurring cost", "opex"] },
      { key: "currentQuantity", label: "Quantity", type: "number", matchKeywords: ["quantity", "qty"] },
      { key: "newHardwareCost", label: "New Hardware Cost (£)", type: "number", matchKeywords: ["new hardware cost", "replacement hardware cost"] },
      { key: "newSoftwareCost", label: "New Software Cost (£)", type: "number", matchKeywords: ["new software cost", "replacement software cost"] },
      { key: "newSupportCost", label: "New Support Cost (£)", type: "number", matchKeywords: ["new support cost", "replacement support cost"] },
      { key: "newMonthlyCost", label: "New Monthly Cost (£)", type: "number", matchKeywords: ["new monthly cost", "replacement monthly cost"] },
      { key: "newQuantity", label: "New Quantity", type: "number", matchKeywords: ["new quantity", "replacement quantity"] },
      { key: "evidenceNotes", label: "Evidence/Notes", type: "textarea", matchKeywords: ["evidence", "notes"] },
      { key: "actionsRequired", label: "Actions Required", type: "textarea", matchKeywords: ["actions required", "actions"] },
    ],
  },
  migration: {
    slug: "migration",
    label: "Migration Readiness",
    assessCategory: "MIGRATION",
    titleField: "area",
    fields: [
      { key: "area", label: "Area", type: "text", required: true, matchKeywords: ["area"] },
      { key: "checkName", label: "Check", type: "text", matchKeywords: ["check"] },
      { key: "requiredEvidence", label: "Required Evidence", type: "text", matchKeywords: ["required evidence", "evidence"] },
      { key: "status", label: "Status", type: "select", options: MIGRATION_STATUS_OPTIONS, matchKeywords: ["status"] },
      { key: "issueFinding", label: "Issue/Finding", type: "textarea", matchKeywords: ["issue", "finding"] },
      { key: "remediationRequired", label: "Remediation Required", type: "textarea", matchKeywords: ["remediation"] },
      { key: "sourcePlatform", label: "Source Platform", type: "text", matchKeywords: ["source platform", "platform"] },
      { key: "owner", label: "Owner", type: "text", matchKeywords: ["owner"] },
      { key: "riskRating", label: "Risk Rating", type: "select", options: RISK_RATING_OPTIONS, matchKeywords: ["risk rating", "risk"] },
      { key: "targetDate", label: "Target Date", type: "date", matchKeywords: ["target date"] },
      { key: "completedDate", label: "Completed Date", type: "date", matchKeywords: ["completed date", "completion date"] },
      { key: "currentHardwareCost", label: "Current Hardware Cost (£)", type: "number", matchKeywords: ["hardware cost", "capex hardware"] },
      { key: "currentSoftwareCost", label: "Current Software Cost (£)", type: "number", matchKeywords: ["software cost", "capex software", "licence cost"] },
      { key: "currentSupportCost", label: "Current Support Cost (£)", type: "number", matchKeywords: ["support cost", "maintenance cost", "capex support"] },
      { key: "currentMonthlyCost", label: "Current Monthly Cost (£)", type: "number", matchKeywords: ["monthly cost", "recurring cost", "opex"] },
      { key: "currentQuantity", label: "Quantity", type: "number", matchKeywords: ["quantity", "qty"] },
      { key: "newHardwareCost", label: "New Hardware Cost (£)", type: "number", matchKeywords: ["new hardware cost", "replacement hardware cost"] },
      { key: "newSoftwareCost", label: "New Software Cost (£)", type: "number", matchKeywords: ["new software cost", "replacement software cost"] },
      { key: "newSupportCost", label: "New Support Cost (£)", type: "number", matchKeywords: ["new support cost", "replacement support cost"] },
      { key: "newMonthlyCost", label: "New Monthly Cost (£)", type: "number", matchKeywords: ["new monthly cost", "replacement monthly cost"] },
      { key: "newQuantity", label: "New Quantity", type: "number", matchKeywords: ["new quantity", "replacement quantity"] },
      { key: "notes", label: "Notes", type: "textarea", matchKeywords: ["notes"] },
    ],
  },
};

export const ASSET_CATEGORY_SLUGS = Object.keys(ASSET_CATEGORIES) as AssetCategorySlug[];

export function isAssetCategorySlug(value: string): value is AssetCategorySlug {
  return value in ASSET_CATEGORIES;
}
