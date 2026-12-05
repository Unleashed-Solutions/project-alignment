import type { Connector } from "../connector";
import { ConnectorNotImplementedError, requireSettings } from "../connector";

const SETTINGS = ["HALO_API_URL", "HALO_CLIENT_ID", "HALO_CLIENT_SECRET"];

/**
 * HaloPSA REST API (optional — Halo may be retired; nothing else depends on it).
 * externalId = the Halo client ID.
 *
 * To build: client-credentials token → tickets and SLA data for the client →
 * map to HaloMetrics.
 */
export const halopsaConnector: Connector<"HALOPSA"> = {
  vendor: "HALOPSA",
  label: "HaloPSA",
  description: "Open tickets, SLA breaches and satisfaction. Optional: only if Halo is kept.",
  externalIdLabel: "Halo client ID",
  requiredSettings: SETTINGS,
  docsHint: "API application in Halo (Configuration → Integrations → HaloPSA API) with client credentials.",
  async fetchSnapshot() {
    requireSettings("HaloPSA", SETTINGS);
    throw new ConnectorNotImplementedError("HaloPSA");
  },
};

/**
 * Pipeline stage → HaloPSA opportunity status, for the planned two-way sync
 * (creating a project/opportunity here also creates it in Halo). Fill in the
 * Halo status IDs once the Halo opportunity workflow is confirmed.
 */
export const HALO_STAGE_MAP: Record<string, string | null> = {
  FLAGGED: null,
  LIVE_PROJECT: null,
  QUOTING: null,
  FORECAST: null,
  WON: null,
  CLOSED_LOST: null,
};
