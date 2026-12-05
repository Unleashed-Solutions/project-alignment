// Shared enum option lists + human-readable labels for UI dropdowns.

export const STATUS_OPTIONS = [
  { value: "NOT_STARTED", label: "Not Started" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETE", label: "Complete" },
  { value: "BLOCKED", label: "Expired" },
  { value: "NA", label: "N/A" },
] as const;

export const SUPPORT_STATUS_OPTIONS = [
  { value: "IN_PROGRESS", label: "Active" },
  { value: "BLOCKED", label: "Expired" },
  { value: "NA", label: "N/A" },
] as const;

export const WARRANTY_STATUS_OPTIONS = [
  { value: "UNKNOWN", label: "Unknown" },
  { value: "IN_WARRANTY", label: "In Warranty" },
  { value: "EXPIRED", label: "Expired" },
  { value: "VENDOR_SUPPORT", label: "Limited / Lifetime Warranty" },
  { value: "END_OF_SUPPORT", label: "End of Support" },
  { value: "END_OF_SERVICE_LIFE", label: "End of Service Life" },
] as const;

export const CRITICALITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
] as const;

export const RISK_RATING_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
  { value: "NA", label: "N/A" },
] as const;

export const MIGRATION_STATUS_OPTIONS = [
  { value: "NOT_CHECKED", label: "Post Project" },
  { value: "READY", label: "Ready" },
  { value: "IN_PROGRESS", label: "Analysis / Remediation" },
  { value: "ISSUE_FOUND", label: "Issue Found" },
  { value: "REMEDIATION_REQUIRED", label: "Analysis / Remediation" },
  { value: "NA", label: "N/A" },
] as const;

export const PHYSICAL_VIRTUAL_OPTIONS = [
  { value: "PHYSICAL", label: "Physical" },
  { value: "VIRTUAL", label: "Virtual" },
] as const;

export const DEPLOYMENT_MODEL_OPTIONS = [
  { value: "CLOUD", label: "Cloud" },
  { value: "ON_PREM", label: "On-Prem" },
  { value: "HYBRID", label: "Hybrid" },
] as const;

export const NETWORK_ASSET_TYPE_OPTIONS = [
  { value: "CORE_SWITCH", label: "Core Switch" },
  { value: "EDGE_SWITCH", label: "Edge Switch" },
  { value: "FIREWALL", label: "Firewall" },
  { value: "WIFI_AP", label: "Wi-Fi AP" },
] as const;

export const PROJECT_PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
] as const;

export const PROJECT_STATUS_OPTIONS = [
  { value: "PLANNED", label: "Planned" },
  { value: "ACTIVE", label: "Active" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "COMPLETE", label: "Complete" },
] as const;

export const TASK_STATUS_OPTIONS = [
  { value: "TODO", label: "To Do" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "DONE", label: "Done" },
] as const;

export const TASK_CRITICALITY_OPTIONS = [
  { value: "STANDARD", label: "Standard" },
  { value: "CRITICAL", label: "Critical" },
] as const;

export const ASSET_CATEGORY_OPTIONS = [
  { value: "DATA_INFRA", label: "Data Infrastructure" },
  { value: "NETWORK", label: "Network & WiFi" },
  { value: "CLIENT_COMPUTE", label: "Client Compute" },
  { value: "SOFTWARE", label: "Software" },
  { value: "CYBER", label: "Cyber Security Controls" },
  { value: "MIGRATION", label: "Migration Readiness" },
] as const;

function buildLabelMap(options: readonly { value: string; label: string }[]) {
  return Object.fromEntries(options.map((o) => [o.value, o.label])) as Record<string, string>;
}

export const STATUS_LABELS = buildLabelMap(STATUS_OPTIONS);
export const SUPPORT_STATUS_LABELS = buildLabelMap(SUPPORT_STATUS_OPTIONS);
export const WARRANTY_STATUS_LABELS = buildLabelMap(WARRANTY_STATUS_OPTIONS);
export const CRITICALITY_LABELS = buildLabelMap(CRITICALITY_OPTIONS);
export const RISK_RATING_LABELS = buildLabelMap(RISK_RATING_OPTIONS);
export const MIGRATION_STATUS_LABELS = buildLabelMap(MIGRATION_STATUS_OPTIONS);
export const PHYSICAL_VIRTUAL_LABELS = buildLabelMap(PHYSICAL_VIRTUAL_OPTIONS);
export const DEPLOYMENT_MODEL_LABELS = buildLabelMap(DEPLOYMENT_MODEL_OPTIONS);
export const NETWORK_ASSET_TYPE_LABELS = buildLabelMap(NETWORK_ASSET_TYPE_OPTIONS);
export const PROJECT_PRIORITY_LABELS = buildLabelMap(PROJECT_PRIORITY_OPTIONS);
export const PROJECT_STATUS_LABELS = buildLabelMap(PROJECT_STATUS_OPTIONS);
export const TASK_STATUS_LABELS = buildLabelMap(TASK_STATUS_OPTIONS);
export const TASK_CRITICALITY_LABELS = buildLabelMap(TASK_CRITICALITY_OPTIONS);
export const ASSET_CATEGORY_LABELS = buildLabelMap(ASSET_CATEGORY_OPTIONS);
