import type { Connector } from "../connector";
import { ConnectorNotImplementedError, requireSettings } from "../connector";

const SETTINGS = ["DEFENDER_TENANT_ID", "DEFENDER_CLIENT_ID", "DEFENDER_CLIENT_SECRET"];

/**
 * Microsoft Defender via Microsoft Graph (security API), using an Entra app
 * registration with application permissions and GDAP/Lighthouse access to
 * each customer tenant. externalId = the customer's tenant ID.
 *
 * To build: client-credentials token per customer tenant → secure score,
 * incidents/alerts and device inventory → map to DefenderMetrics.
 */
export const defenderConnector: Connector<"DEFENDER"> = {
  vendor: "DEFENDER",
  label: "Microsoft Defender",
  description: "Secure Score, incidents, alerts and device onboarding from each customer's Microsoft 365 tenant.",
  externalIdLabel: "Customer tenant ID",
  requiredSettings: SETTINGS,
  docsHint: "Entra app registration with Graph security permissions, plus GDAP access to customer tenants.",
  async fetchSnapshot() {
    requireSettings("Microsoft Defender", SETTINGS);
    throw new ConnectorNotImplementedError("Microsoft Defender");
  },
};
