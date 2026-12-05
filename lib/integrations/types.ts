// Shared shapes for the Visibility module. Each vendor connector turns its
// API's response into one of these metric objects; the sync job stores it as
// JSON on an IntegrationSnapshot row.

export type VendorKey = "DEFENDER" | "ACRONIS" | "CYBERSMART" | "HALOPSA";
export type HealthStatus = "HEALTHY" | "WARNING" | "CRITICAL" | "UNKNOWN";

export type DefenderMetrics = {
  secureScorePct: number;
  activeIncidents: number;
  highSeverityAlerts: number;
  devicesOnboarded: number;
  devicesTotal: number;
  criticalVulnerabilities: number;
};

export type AcronisMetrics = {
  protectedWorkloads: number;
  totalWorkloads: number;
  backupSuccessRatePct: number;
  failedJobs24h: number;
  hoursSinceLastGoodBackup: number;
  storageUsedTb: number;
};

export type CyberSmartMetrics = {
  ceStatus: "CERTIFIED" | "IN_PROGRESS" | "EXPIRED" | "NONE";
  ceExpiry: string | null;
  compliantDevices: number;
  totalDevices: number;
  policiesAcceptedPct: number;
  outstandingActions: number;
};

export type HaloMetrics = {
  openTickets: number;
  slaBreaches30d: number;
  avgResolutionHours: number;
  csatPct: number;
};

export type VendorMetrics = {
  DEFENDER: DefenderMetrics;
  ACRONIS: AcronisMetrics;
  CYBERSMART: CyberSmartMetrics;
  HALOPSA: HaloMetrics;
};

/** What a connector returns for one client. */
export type SnapshotResult<V extends VendorKey = VendorKey> = {
  vendor: V;
  metrics: VendorMetrics[V];
};

export class ConnectorNotConfiguredError extends Error {
  constructor(vendor: string, missing: string[]) {
    super(`${vendor} is not connected yet. Missing settings: ${missing.join(", ")}.`);
  }
}
