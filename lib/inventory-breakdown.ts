import { UBIQUITI_UNIFI_SUPPORT_NOTE, isUbiquitiUnifiNetworkAsset } from "@/lib/network-infra-summary";

function textOf(...values: unknown[]): string {
  return values.filter(Boolean).join(" ").toLowerCase();
}

function countOf(value: number | null | undefined): number {
  return value && value > 0 ? value : 1;
}

export interface DataInfraBreakdownInput {
  serverName: string;
  physicalVirtual: string | null;
  manufacturer?: string | null;
  model?: string | null;
  roleWorkload: string | null;
  sourceSection?: string | null;
  currentQuantity?: number | null;
}

export interface NetworkBreakdownInput {
  assetType: string;
  name?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  currentQuantity?: number | null;
}

export interface ClientComputeBreakdownInput {
  deviceCategory: string;
  operatingSystem: string | null;
  manufacturer?: string | null;
  quantity?: number | null;
}

export type ClientComputePlatform = "windows" | "apple" | "chromebooks" | "android" | "unknown";

export interface ClientComputePlatformBreakdown {
  windows: number;
  apple: number;
  chromebooks: number;
  android: number;
  unknown: number;
}

export function classifyClientComputePlatform(asset: ClientComputeBreakdownInput): ClientComputePlatform {
  const text = textOf(asset.deviceCategory, asset.operatingSystem, asset.manufacturer);
  if (
    text.includes("chromebook") ||
    text.includes("chrome os") ||
    text.includes("chromeos") ||
    text.includes("chrome flex")
  ) {
    return "chromebooks";
  }
  if (
    text.includes("apple") ||
    text.includes("macbook") ||
    text.includes("imac") ||
    text.includes("mac os") ||
    text.includes("macos") ||
    text.includes("ipad") ||
    text.includes("ios")
  ) {
    return "apple";
  }
  if (text.includes("android")) return "android";
  if (text.includes("windows") || text.includes("microsoft")) return "windows";
  return "unknown";
}

export function buildClientComputePlatformBreakdown(
  assets: ClientComputeBreakdownInput[],
): ClientComputePlatformBreakdown {
  const counts: ClientComputePlatformBreakdown = {
    windows: 0,
    apple: 0,
    chromebooks: 0,
    android: 0,
    unknown: 0,
  };
  for (const asset of assets) {
    counts[classifyClientComputePlatform(asset)] += countOf(asset.quantity);
  }
  return counts;
}

export interface InventoryBreakdownGroup {
  title: string;
  href: string;
  items: { label: string; count: number; note?: string }[];
}

export type DataInfraSubtype = "physicalServers" | "virtualMachines" | "sanSwitches" | "sanStorage";

export function classifyDataInfraSubtype(asset: DataInfraBreakdownInput): DataInfraSubtype {
  const sourceSection = textOf(asset.sourceSection);
  const physicalVirtual = textOf(asset.physicalVirtual);
  const text = textOf(asset.serverName, asset.manufacturer, asset.model, asset.roleWorkload);
  const explicitServerType = physicalVirtual.includes("physical")
    ? "physicalServers"
    : physicalVirtual.includes("virtual")
      ? "virtualMachines"
      : null;
  const isVirtual = explicitServerType === "virtualMachines" || text.includes("virtual machine") || text.includes(" vm");

  if (sourceSection) {
    if (
      sourceSection.includes("san switch") ||
      sourceSection.includes("san switching") ||
      sourceSection.includes("fibre channel") ||
      sourceSection.includes("fiber channel")
    ) {
      return "sanSwitches";
    }
    if (sourceSection.includes("san")) {
      return "sanStorage";
    }
    if (sourceSection.includes("server")) {
      return explicitServerType ?? (isVirtual ? "virtualMachines" : "physicalServers");
    }
  }

  if (
    text.includes("san switch") ||
    text.includes("san switching") ||
    text.includes("fibre channel") ||
    text.includes("fiber channel") ||
    text.includes("brocade") ||
    text.includes("5406rzl")
  ) {
    return "sanSwitches";
  }
  if (isVirtual) {
    return "virtualMachines";
  }
  if (
    text.includes("san") ||
    text.includes("powerstore") ||
    text.includes("powervault") ||
    text.includes("equallogic") ||
    text.includes("unity") ||
    text.includes("nimble") ||
    text.includes("msa")
  ) {
    return "sanStorage";
  }
  return "physicalServers";
}

export type NetworkSubtype = "coreSwitches" | "edgeSwitches" | "firewalls" | "wifiAccessPoints" | "other";

export function classifyNetworkSubtype(asset: NetworkBreakdownInput): NetworkSubtype {
  if (asset.assetType === "CORE_SWITCH") return "coreSwitches";
  if (asset.assetType === "EDGE_SWITCH") return "edgeSwitches";
  if (asset.assetType === "FIREWALL") return "firewalls";
  if (asset.assetType === "WIFI_AP") return "wifiAccessPoints";
  return "other";
}

export type ClientComputeSubtype =
  | "chromebooks"
  | "ipads"
  | "tablets"
  | "screens"
  | "desktops"
  | "laptops"
  | "managedLaptops"
  | "unmanaged"
  | "other";

export function classifyClientComputeSubtype(asset: ClientComputeBreakdownInput): ClientComputeSubtype {
  const text = textOf(asset.deviceCategory);

  if (text.includes("chromebook")) return "chromebooks";
  if (text.includes("ipad")) return "ipads";
  if (
    text.includes("screen") ||
    text.includes("smartboard") ||
    text.includes("smart board") ||
    text.includes("digital signage") ||
    text.includes("promethean") ||
    text.includes("genee")
  ) {
    return "screens";
  }
  if (text.includes("tablet")) return "tablets";
  if (text.includes("desktop") || text.includes(" pc")) return "desktops";
  if (text.includes("unmanaged")) return "unmanaged";
  if (text.includes("managed") && (text.includes("laptop") || text.includes("laptops"))) return "managedLaptops";
  if (text.includes("laptop") || text.includes("laptops") || text.includes("notebook")) return "laptops";
  return "other";
}

export function buildDataInfraBreakdown(assets: DataInfraBreakdownInput[]) {
  const counts = {
    physicalServers: 0,
    virtualMachines: 0,
    sanSwitches: 0,
    sanStorage: 0,
  };

  for (const asset of assets) {
    const qty = countOf(asset.currentQuantity);
    const subtype = classifyDataInfraSubtype(asset);
    counts[subtype] += qty;
  }

  return counts;
}

export function buildNetworkBreakdown(assets: NetworkBreakdownInput[]) {
  const counts = {
    coreSwitches: 0,
    edgeSwitches: 0,
    firewalls: 0,
    wifiAccessPoints: 0,
    ubiquitiUnifiCoreSwitches: 0,
    ubiquitiUnifiEdgeSwitches: 0,
    ubiquitiUnifiWifiAccessPoints: 0,
  };

  for (const asset of assets) {
    const qty = countOf(asset.currentQuantity);
    const subtype = classifyNetworkSubtype(asset);
    if (subtype !== "other") {
      counts[subtype] += qty;
      if (isUbiquitiUnifiNetworkAsset(asset)) {
        if (subtype === "coreSwitches") counts.ubiquitiUnifiCoreSwitches += qty;
        if (subtype === "edgeSwitches") counts.ubiquitiUnifiEdgeSwitches += qty;
        if (subtype === "wifiAccessPoints") counts.ubiquitiUnifiWifiAccessPoints += qty;
      }
    }
  }

  return counts;
}

export function buildClientComputeBreakdown(assets: ClientComputeBreakdownInput[]) {
  const counts = {
    chromebooks: 0,
    ipads: 0,
    tablets: 0,
    screens: 0,
    desktops: 0,
    laptops: 0,
    managedLaptops: 0,
    unmanaged: 0,
    other: 0,
  };

  for (const asset of assets) {
    const qty = countOf(asset.quantity);
    const subtype = classifyClientComputeSubtype(asset);
    counts[subtype] += qty;
  }

  return counts;
}

export function buildClientComputeOtherDeviceExamples(assets: ClientComputeBreakdownInput[]) {
  const counts = new Map<string, number>();

  for (const asset of assets) {
    const subtype = classifyClientComputeSubtype(asset);
    if (subtype !== "other" && subtype !== "unmanaged") continue;
    const label = asset.deviceCategory.trim() || "Not recorded";
    counts.set(label, (counts.get(label) ?? 0) + countOf(asset.quantity));
  }

  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function buildInventoryBreakdownGroups(
  dataInfraAssets: DataInfraBreakdownInput[],
  networkAssets: NetworkBreakdownInput[],
  clientComputeAssets: ClientComputeBreakdownInput[]
): InventoryBreakdownGroup[] {
  const dataInfra = buildDataInfraBreakdown(dataInfraAssets);
  const network = buildNetworkBreakdown(networkAssets);
  const clientCompute = buildClientComputeBreakdown(clientComputeAssets);

  return [
    {
      title: "Data Infrastructure",
      href: "/assets/data-infra",
      items: [
        { label: "Physical servers", count: dataInfra.physicalServers },
        { label: "Virtual machines", count: dataInfra.virtualMachines },
        { label: "SAN switches", count: dataInfra.sanSwitches },
        { label: "SAN storage", count: dataInfra.sanStorage },
      ],
    },
    {
      title: "Network & WiFi",
      href: "/assets/network",
      items: [
        { label: "Core switches", count: network.coreSwitches, note: UBIQUITI_UNIFI_SUPPORT_NOTE },
        { label: "Edge switches", count: network.edgeSwitches, note: UBIQUITI_UNIFI_SUPPORT_NOTE },
        { label: "Firewalls", count: network.firewalls },
        { label: "Wi-Fi access points", count: network.wifiAccessPoints, note: UBIQUITI_UNIFI_SUPPORT_NOTE },
      ],
    },
    {
      title: "Client Compute",
      href: "/assets/client-compute",
      items: [
        { label: "Laptops", count: clientCompute.laptops + clientCompute.managedLaptops },
        { label: "Desktops", count: clientCompute.desktops },
        { label: "Tablets", count: clientCompute.tablets },
        { label: "iPads", count: clientCompute.ipads },
        { label: "Screens", count: clientCompute.screens },
        { label: "Chromebooks", count: clientCompute.chromebooks },
        { label: "Other", count: clientCompute.unmanaged + clientCompute.other },
      ],
    },
  ];
}
