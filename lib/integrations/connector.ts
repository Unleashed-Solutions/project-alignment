import type { SnapshotResult, VendorKey } from "./types";
import { ConnectorNotConfiguredError } from "./types";

export type Connector<V extends VendorKey = VendorKey> = {
  vendor: V;
  label: string;
  description: string;
  /** What the external ID on an IntegrationConnection means for this vendor. */
  externalIdLabel: string;
  /** Environment variables (from Azure Key Vault in production) this connector needs. */
  requiredSettings: string[];
  docsHint: string;
  /** Pull the latest metrics for one client's external record. */
  fetchSnapshot: (externalId: string) => Promise<SnapshotResult<V>>;
};

export function missingSettings(names: string[]) {
  return names.filter((name) => !process.env[name]);
}

export function isConfigured(connector: Pick<Connector, "requiredSettings">) {
  return missingSettings(connector.requiredSettings).length === 0;
}

export function requireSettings(vendor: string, names: string[]) {
  const missing = missingSettings(names);
  if (missing.length) throw new ConnectorNotConfiguredError(vendor, missing);
  return Object.fromEntries(names.map((n) => [n, process.env[n] as string]));
}

/** Thrown by connectors whose API mapping hasn't been written yet. */
export class ConnectorNotImplementedError extends Error {
  constructor(vendor: string) {
    super(`${vendor}: settings are present but the API mapping hasn't been built yet.`);
  }
}
