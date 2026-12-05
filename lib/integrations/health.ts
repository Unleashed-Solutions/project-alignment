import type {
  AcronisMetrics,
  CyberSmartMetrics,
  DefenderMetrics,
  HaloMetrics,
  HealthStatus,
  VendorKey,
  VendorMetrics,
} from "./types";

/** Turns a vendor's metrics into a 0–100 score, a status and short headline facts. */
export function assessHealth<V extends VendorKey>(vendor: V, metrics: VendorMetrics[V]) {
  switch (vendor) {
    case "DEFENDER":
      return defender(metrics as DefenderMetrics);
    case "ACRONIS":
      return acronis(metrics as AcronisMetrics);
    case "CYBERSMART":
      return cybersmart(metrics as CyberSmartMetrics);
    case "HALOPSA":
      return halo(metrics as HaloMetrics);
    default:
      return { score: null, status: "UNKNOWN" as HealthStatus, headline: [] as string[] };
  }
}

function pct(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function defender(m: DefenderMetrics) {
  const coverage = pct(m.devicesOnboarded, m.devicesTotal);
  const score = Math.round(m.secureScorePct * 0.7 + coverage * 0.3 - m.activeIncidents * 5);
  const status: HealthStatus =
    m.activeIncidents > 1 || m.secureScorePct < 45 ? "CRITICAL" : m.activeIncidents > 0 || m.secureScorePct < 65 || coverage < 90 ? "WARNING" : "HEALTHY";
  return {
    score: clamp(score),
    status,
    headline: [
      `Secure Score ${m.secureScorePct}%`,
      `${m.activeIncidents} active incident${m.activeIncidents === 1 ? "" : "s"}`,
      `${coverage}% devices onboarded`,
    ],
  };
}

function acronis(m: AcronisMetrics) {
  const coverage = pct(m.protectedWorkloads, m.totalWorkloads);
  const score = Math.round(m.backupSuccessRatePct * 0.6 + coverage * 0.4 - (m.hoursSinceLastGoodBackup > 24 ? 20 : 0));
  const status: HealthStatus =
    m.hoursSinceLastGoodBackup > 48 || m.backupSuccessRatePct < 80 ? "CRITICAL" : m.failedJobs24h > 0 || coverage < 95 ? "WARNING" : "HEALTHY";
  return {
    score: clamp(score),
    status,
    headline: [
      `${m.backupSuccessRatePct}% backup success`,
      `${m.protectedWorkloads}/${m.totalWorkloads} workloads protected`,
      `Last good backup ${m.hoursSinceLastGoodBackup}h ago`,
    ],
  };
}

function cybersmart(m: CyberSmartMetrics) {
  const compliance = pct(m.compliantDevices, m.totalDevices);
  const certBonus = m.ceStatus === "CERTIFIED" ? 20 : m.ceStatus === "IN_PROGRESS" ? 5 : 0;
  const score = Math.round(compliance * 0.6 + m.policiesAcceptedPct * 0.2 + certBonus);
  const status: HealthStatus =
    m.ceStatus === "EXPIRED" || m.ceStatus === "NONE" || compliance < 70 ? "CRITICAL" : m.ceStatus === "IN_PROGRESS" || compliance < 90 ? "WARNING" : "HEALTHY";
  const ceLabel = { CERTIFIED: "CE certified", IN_PROGRESS: "CE in progress", EXPIRED: "CE expired", NONE: "No CE" }[m.ceStatus];
  return {
    score: clamp(score),
    status,
    headline: [ceLabel, `${compliance}% devices compliant`, `${m.outstandingActions} open actions`],
  };
}

function halo(m: HaloMetrics) {
  const score = Math.round(m.csatPct * 0.6 + Math.max(0, 40 - m.slaBreaches30d * 8));
  const status: HealthStatus = m.slaBreaches30d > 3 ? "CRITICAL" : m.slaBreaches30d > 0 || m.openTickets > 25 ? "WARNING" : "HEALTHY";
  return {
    score: clamp(score),
    status,
    headline: [`${m.openTickets} open tickets`, `${m.slaBreaches30d} SLA breaches (30d)`, `CSAT ${m.csatPct}%`],
  };
}

function clamp(n: number) {
  return Math.max(0, Math.min(100, n));
}

/** Worst status wins; UNKNOWN only if nothing is known. */
export function rollupStatus(statuses: string[]): HealthStatus {
  if (statuses.includes("CRITICAL")) return "CRITICAL";
  if (statuses.includes("WARNING")) return "WARNING";
  if (statuses.includes("HEALTHY")) return "HEALTHY";
  return "UNKNOWN";
}
