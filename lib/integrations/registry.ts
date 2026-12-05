import { acronisConnector } from "./acronis";
import { cybersmartConnector } from "./cybersmart";
import { defenderConnector } from "./defender";
import { halopsaConnector } from "./halopsa";
import type { Connector } from "./connector";
import type { VendorKey } from "./types";

export const CONNECTORS: Record<VendorKey, Connector> = {
  DEFENDER: defenderConnector as Connector,
  ACRONIS: acronisConnector as Connector,
  CYBERSMART: cybersmartConnector as Connector,
  HALOPSA: halopsaConnector as Connector,
};

/** Display order on Service Reporting tiles and tables. */
export const VENDOR_ORDER: VendorKey[] = ["CYBERSMART", "HALOPSA", "DEFENDER", "ACRONIS"];

export function vendorLabel(vendor: string) {
  return CONNECTORS[vendor as VendorKey]?.label ?? vendor;
}
