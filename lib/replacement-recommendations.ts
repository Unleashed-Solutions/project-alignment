import type { NetworkAssetType } from "@prisma/client";
import { buildDataInfraBreakdown } from "@/lib/inventory-breakdown";
import { assessNetworkCapability } from "@/lib/network-capabilities";
import { edgeSwitchProduct, pricebookItem } from "@/lib/pricebook";

export interface ReplacementRecommendation {
  product: string;
  specification: string | null;
  reason: string;
  unitPrice: number;
  quantityMultiplier: number;
  description: string;
}

function clean(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function existingModelLabel(name: string, manufacturer?: string | null, model?: string | null) {
  const device = clean(name);
  const modelLabel = [manufacturer, model].map(clean).filter(Boolean).join(" ");
  return [device, modelLabel].filter(Boolean).join(" - ") || "Existing asset";
}

export function replacementDescription(
  existing: string,
  product: string,
  reason: string
): ReplacementRecommendation {
  const item = pricebookItem(product);
  const specification = item.specification ?? null;
  const recommended = specification ? `${item.product} (${specification})` : item.product;
  return {
    product: item.product,
    specification,
    reason,
    unitPrice: item.unitPrice,
    quantityMultiplier: 1,
    description: `Existing model: ${existing}. Recommended replacement: ${recommended}. Why: ${reason}`,
  };
}

function classifyDataInfra(asset: {
  serverName: string;
  physicalVirtual: string | null;
  manufacturer: string | null;
  model: string | null;
  roleWorkload: string | null;
  sourceSection?: string | null;
}) {
  const breakdown = buildDataInfraBreakdown([{ ...asset, currentQuantity: 1 }]);
  if (breakdown.sanSwitches > 0) return "san-switch";
  if (breakdown.sanStorage > 0) return "san-storage";
  if (breakdown.virtualMachines > 0) return "virtual-server";
  return "physical-server";
}

export function dataInfraReplacementRecommendation(asset: {
  serverName: string;
  physicalVirtual: string | null;
  manufacturer: string | null;
  model: string | null;
  roleWorkload: string | null;
  sourceSection?: string | null;
}) {
  if (classifyDataInfra(asset) !== "physical-server") return null;
  return replacementDescription(
    existingModelLabel(asset.serverName, asset.manufacturer, asset.model),
    "Physical Server",
    "Unleashed preferred server standard for flagged lifecycle, support, warranty, or operating-system risk, using the Dell-aligned enterprise host specification from the pricebook."
  );
}

export function networkReplacementRecommendation(
  asset: {
    assetType: NetworkAssetType | string;
    name: string;
    manufacturer: string | null;
    model: string | null;
    portCount?: number | null;
  },
  context?: { firewallCount?: number }
) {
  const existing = existingModelLabel(asset.name, asset.manufacturer, asset.model);

  if (asset.assetType === "CORE_SWITCH") {
    return replacementDescription(
      existing,
      "Ubiquiti Pro Max 48 PoE Core Switch",
      "Unleashed preferred core-switching standard for 10Gb uplinks, modern PoE capacity, and a consistent Ubiquiti management model."
    );
  }

  if (asset.assetType === "EDGE_SWITCH") {
    const replacement = edgeSwitchProduct(asset.portCount, asset.model);
    const recommendation = replacementDescription(
      existing,
      replacement.product,
      "Unleashed preferred edge-switching standard to provide the required 2.5GbE access capability and Ubiquiti management consistency."
    );
    return { ...recommendation, quantityMultiplier: replacement.qtyMultiplier };
  }

  if (asset.assetType === "FIREWALL") {
    const product = context?.firewallCount === 1 ? "Smoothwall HA Firewall Pair" : "Smoothwall 10Gb Firewall";
    return replacementDescription(
      existing,
      product,
      context?.firewallCount === 1
        ? "Unleashed preferred firewall standard because only one firewall is listed, so a high-availability pair removes the single point of failure."
        : "Unleashed preferred firewall standard for increased bandwidth, lifecycle resilience, and 10Gb-ready edge security."
    );
  }

  if (asset.assetType === "WIFI_AP") {
    const capability = assessNetworkCapability(asset);
    return replacementDescription(
      existing,
      "Ubiquiti U7 Pro",
      capability.status === "does-not-meet-requirement"
        ? "Unleashed preferred wireless standard because the existing access point is not Wi-Fi 7 capable."
        : capability.status === "manual-review"
          ? "Unleashed preferred wireless standard because the existing access point could not be verified as Wi-Fi 7 capable."
        : "Unleashed preferred wireless standard for Wi-Fi 7 capability and Ubiquiti management consistency."
    );
  }

  return null;
}
