import type { Connector } from "../connector";
import { ConnectorNotImplementedError, requireSettings } from "../connector";

const SETTINGS = ["ACRONIS_DATACENTER_URL", "ACRONIS_CLIENT_ID", "ACRONIS_CLIENT_SECRET"];

/**
 * Acronis Cyber Protect Cloud API, using an API client created at partner
 * level. externalId = the customer tenant ID in Acronis.
 *
 * To build: OAuth client-credentials token → resources/workloads and backup
 * activity for the customer tenant → map to AcronisMetrics.
 */
export const acronisConnector: Connector<"ACRONIS"> = {
  vendor: "ACRONIS",
  label: "Acronis Cyber Protect",
  description: "Backup success, protected workloads and storage for each customer tenant.",
  externalIdLabel: "Acronis customer tenant ID",
  requiredSettings: SETTINGS,
  docsHint: "API client created in the Acronis partner portal (Settings → API clients).",
  async fetchSnapshot() {
    requireSettings("Acronis", SETTINGS);
    throw new ConnectorNotImplementedError("Acronis");
  },
};
