import type { Connector } from "../connector";
import { ConnectorNotImplementedError, requireSettings } from "../connector";

const SETTINGS = ["CYBERSMART_API_URL", "CYBERSMART_API_KEY"];

/**
 * CyberSmart REST API using an API key (never a user login).
 * externalId = the organisation ID in CyberSmart.
 *
 * To build: confirm with CyberSmart which endpoints the partner plan exposes
 * (certification status/expiry, device compliance, policy acceptance) and
 * map them to CyberSmartMetrics.
 */
export const cybersmartConnector: Connector<"CYBERSMART"> = {
  vendor: "CYBERSMART",
  label: "CyberSmart",
  description: "Cyber Essentials status, device compliance and policy acceptance per organisation.",
  externalIdLabel: "CyberSmart organisation ID",
  requiredSettings: SETTINGS,
  docsHint: "API key from CyberSmart; confirm available endpoints for your partner plan.",
  async fetchSnapshot() {
    requireSettings("CyberSmart", SETTINGS);
    throw new ConnectorNotImplementedError("CyberSmart");
  },
};
