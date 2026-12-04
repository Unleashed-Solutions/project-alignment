import type { NetworkAssetType } from "@prisma/client";

export type NetworkCapabilityStatus = "meets-requirement" | "does-not-meet-requirement" | "manual-review" | "not-applicable";

export interface NetworkCapabilityAssessment {
  status: NetworkCapabilityStatus;
  summary: string;
  requirement: string;
  sourceLabel?: string;
  sourceUrl?: string;
}

export type Wifi7ReadinessStatus = "meets-requirement" | "possible-upgrade" | "requires-hardware-refresh" | "manual-review" | "not-applicable";

export interface Wifi7ReadinessAssessment {
  status: Wifi7ReadinessStatus;
  summary: string;
  requirement: string;
  currentStandardLabel?: string | null;
  capability: NetworkCapabilityAssessment;
}

interface NetworkSpecRule {
  vendorKeywords: string[];
  modelPatterns: RegExp[];
  summary: string;
  has10Gb: boolean;
  has25GbAccess: boolean;
  hasWifi7: boolean;
  sourceLabel: string;
  sourceUrl: string;
}

const NETWORK_SPEC_RULES: NetworkSpecRule[] = [
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/usw[-\s]?flex[-\s]?2\.?5g[-\s]?8[-\s]?poe/i],
    summary: "8 x 2.5GbE RJ45 PoE++ ports, 1 x 10GbE RJ45, and 1 x 10G SFP+.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "Ubiquiti UniFi Flex 2.5G PoE tech specs",
    sourceUrl: "https://techspecs.ui.com/unifi/switching/usw-flex-2-5g-8-poe",
  },
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/usw[-\s]?flex[-\s]?2\.?5g[-\s]?8\b/i],
    summary: "8 x 2.5GbE RJ45 ports with 10G uplink capability.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "Ubiquiti UniFi Flex 2.5G tech specs",
    sourceUrl: "https://techspecs.ui.com/unifi/switching/usw-flex-2-5g-8",
  },
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/usw[-\s]?pro[-\s]?xg[-\s]?24/i],
    summary: "16 x 10GbE RJ45 ports, 8 x 2.5GbE RJ45 ports, and 2 x 25G SFP28.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "Ubiquiti UniFi Pro XG 24 tech specs",
    sourceUrl: "https://techspecs.ui.com/unifi/switching/usw-pro-xg-24",
  },
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/usw[-\s]?pro[-\s]?xg[-\s]?10[-\s]?poe/i],
    summary: "10 x 10GbE RJ45 PoE+++ ports and 2 x 10G SFP+.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "Ubiquiti UniFi Pro XG 10 PoE product specs",
    sourceUrl: "https://store.ui.com/us/en/products/usw-pro-xg-10-poe",
  },
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/pro[-\s]?max/i],
    summary: "UniFi Pro Max family: multi-gig switching with 2.5GbE access ports and 10G uplinks on supported models.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "Ubiquiti UniFi switching comparison",
    sourceUrl: "https://www.ui.com/switching",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/5412r\s*zl2/i, /\bj9822a\b/i],
    summary: "HPE Aruba 5412R zl2 chassis: modular core platform with 10GbE/40GbE and Smart Rate module options.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "HPE Aruba Networking 5412R zl2 product specs",
    sourceUrl: "https://www.hpe.com/us/en/networking/switches/5400r.html",
  },
  {
    vendorKeywords: ["dell", "emc"],
    modelPatterns: [/\bs4128f\b/i, /\bs4128f[-\s]?on\b/i],
    summary: "Dell EMC S4128F-ON: 10GbE SFP+ switching platform with 100GbE uplink capability.",
    has10Gb: true,
    has25GbAccess: false,
    hasWifi7: false,
    sourceLabel: "Dell EMC Networking S4100-ON series specs",
    sourceUrl: "https://www.dell.com/support/home/product-support/product/networking-s4128f-on/docs",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/\bjl322a\b/i, /\bjl323a\b/i, /2930m/i],
    summary: "HPE Aruba 2930M JL322A/JL323A: 1GbE PoE access switching with modular uplink expansion; not a native 2.5GbE access switch.",
    has10Gb: true,
    has25GbAccess: false,
    hasWifi7: false,
    sourceLabel: "HPE Aruba Networking 2930M product specs",
    sourceUrl: "https://www.hpe.com/us/en/networking/switches/2930m.html",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/\bjl324a\b/i],
    summary: "HPE Aruba 2930M JL324A: 24-port HPE Smart Rate PoE+ switch with multi-gigabit access ports.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "HPE Aruba Networking 2930M product specs",
    sourceUrl: "https://www.hpe.com/us/en/networking/switches/2930m.html",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/cx\s*6300/i, /\bjl660a\b/i, /\bjl659a\b/i, /\br8s89a\b/i, /\br8s90a\b/i, /\bs3l75a\b/i],
    summary: "Aruba CX 6300 Smart Rate family: 1/2.5/5/10GbE access on Smart Rate models with 10G or faster uplinks.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "HPE Aruba Networking CX 6300 product specs",
    sourceUrl: "https://www.hpe.com/us/en/networking/switches/cx-6300.html",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/instant\s*on\s*1960/i, /\bs0f35a\b/i],
    summary: "Aruba Instant On 1960 12-port: 4 x 2.5GbE access ports and 10G uplinks.",
    has10Gb: true,
    has25GbAccess: true,
    hasWifi7: false,
    sourceLabel: "HPE Aruba Instant On 1960 product specs",
    sourceUrl: "https://www.hpe.com/us/en/networking/instant-on-switches.html",
  },
  {
    vendorKeywords: ["smoothwall"],
    modelPatterns: [/\bs14\b/i],
    summary: "Smoothwall S14 appliance: 5 x 1GbE RJ45 with bypass and 2 x 10G SFP+ interfaces.",
    has10Gb: true,
    has25GbAccess: false,
    hasWifi7: false,
    sourceLabel: "Smoothwall S14 appliance datasheet",
    sourceUrl: "https://cdn2.hubspot.net/hubfs/4139239/Appliance%20datasheets%20-%20All%20markets/S14%20Datasheet%20-%20All%20Markets.pdf",
  },
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/\bu7\b/i, /\bu7[-\s]?(pro|max|lite|outdoor|enterprise)?\b/i, /\be7\b/i],
    summary: "UniFi Wi-Fi 7 access point family.",
    has10Gb: false,
    has25GbAccess: false,
    hasWifi7: true,
    sourceLabel: "Ubiquiti UniFi Wi-Fi product specs",
    sourceUrl: "https://www.ui.com/wifi",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/\bap[-\s]?5\d{2}\b/i, /\bap[-\s]?6\d{2}\b/i, /\binstant\s*on\s*ap22\b/i, /\bap22\b/i],
    summary: "HPE Aruba AP-5xx/AP-6xx and Instant On AP22 families: Wi-Fi 6 / Wi-Fi 6E access points, not Wi-Fi 7 capable.",
    has10Gb: false,
    has25GbAccess: false,
    hasWifi7: false,
    sourceLabel: "HPE Aruba Networking Wi-Fi 6 / Wi-Fi 6E access point specs",
    sourceUrl: "https://www.hpe.com/us/en/networking/access-points.html",
  },
  {
    vendorKeywords: ["hpe", "aruba", "hewlett packard"],
    modelPatterns: [/\bap[-\s]?(735|745|755)\b/i],
    summary: "HPE Aruba Wi-Fi 7 access point family.",
    has10Gb: false,
    has25GbAccess: false,
    hasWifi7: true,
    sourceLabel: "HPE Aruba Networking Wi-Fi 7 access points",
    sourceUrl: "https://www.hpe.com/us/en/networking/access-points.html",
  },
  {
    vendorKeywords: ["cisco", "meraki"],
    modelPatterns: [/\bcw91(63|64|66|76|78)\b/i],
    summary: "Cisco/Meraki CW91xx Wi-Fi 7 access point family.",
    has10Gb: false,
    has25GbAccess: false,
    hasWifi7: true,
    sourceLabel: "Cisco Meraki Wi-Fi 7 access point specs",
    sourceUrl: "https://documentation.meraki.com/MR/MR_Overview_and_Specifications",
  },
  {
    vendorKeywords: ["cisco", "meraki"],
    modelPatterns: [/\bmr\d{2,3}\b/i],
    summary: "Cisco Meraki MR access point family in the imported audit is not confirmed as Wi-Fi 7 capable.",
    has10Gb: false,
    has25GbAccess: false,
    hasWifi7: false,
    sourceLabel: "Cisco Meraki MR access point specs",
    sourceUrl: "https://documentation.meraki.com/MR/MR_Overview_and_Specifications",
  },
  {
    vendorKeywords: ["ui", "ubiquiti", "unifi"],
    modelPatterns: [/\bu6\b/i, /\bu6[-\s]?(pro|lite|lr|enterprise|mesh)?\b/i, /\buap[-\s]?ac\b/i, /\bac[-\s]?(pro|lite|lr|mesh|hd|shd)\b/i, /\bnano[-\s]?hd\b/i],
    summary: "UniFi Wi-Fi 6 / Wi-Fi 5 access point family, not Wi-Fi 7.",
    has10Gb: false,
    has25GbAccess: false,
    hasWifi7: false,
    sourceLabel: "Ubiquiti UniFi Wi-Fi product specs",
    sourceUrl: "https://www.ui.com/wifi",
  },
];

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function requirementFor(assetType: NetworkAssetType | string): string {
  if (assetType === "CORE_SWITCH") return "Core switch should support 10Gb uplinks/switching.";
  if (assetType === "EDGE_SWITCH") return "Edge switch should support 2.5GbE access ports.";
  if (assetType === "FIREWALL") return "Firewall should support 10Gb interfaces.";
  if (assetType === "WIFI_AP") return "Wi-Fi access point should be Wi-Fi 7 capable.";
  return "No network capability rule applies to this asset type.";
}

export function wifiStandardGeneration(value: string | null | undefined): number | null {
  const text = normalize(value);
  if (!text) return null;
  if (/\b(7|wifi\s*7|wi[-\s]?fi\s*7|802\.11be|11be)\b/.test(text)) return 7;
  if (/\b(6e|wifi\s*6e|wi[-\s]?fi\s*6e|802\.11ax)\b/.test(text)) return 6;
  if (/\b(6|wifi\s*6|wi[-\s]?fi\s*6)\b/.test(text)) return 6;
  if (/\b(5|wifi\s*5|wi[-\s]?fi\s*5|802\.11ac|11ac)\b/.test(text)) return 5;
  if (/\b(4|wifi\s*4|wi[-\s]?fi\s*4|802\.11n|11n)\b/.test(text)) return 4;
  return null;
}

function findSpec(manufacturer: string | null | undefined, model: string | null | undefined): NetworkSpecRule | null {
  const vendor = normalize(manufacturer);
  const modelText = normalize(model);
  if (!modelText) return null;

  return (
    NETWORK_SPEC_RULES.find((rule) => {
      const vendorMatches = rule.vendorKeywords.some((keyword) => vendor.includes(keyword));
      const modelMatches = rule.modelPatterns.some((pattern) => pattern.test(modelText));
      return modelMatches && (vendorMatches || !vendor);
    }) ?? null
  );
}

function explicitCapabilitySpec(model: string | null | undefined): NetworkSpecRule | null {
  const modelText = normalize(model);
  if (!modelText) return null;
  const has25GbAccess = /\b2\.?5\s*(g|gb|gbe)\b/.test(modelText);
  const has10Gb = /\b10\s*(g|gb|gbe)\b/.test(modelText);
  const hasWifi7 = /\bwi[-\s]?fi\s*7\b/.test(modelText) || /\bwifi\s*7\b/.test(modelText);
  if (!has25GbAccess && !has10Gb && !hasWifi7) return null;
  return {
    vendorKeywords: [],
    modelPatterns: [],
    summary: "Capability identified from the imported model/specification text.",
    has10Gb,
    has25GbAccess,
    hasWifi7,
    sourceLabel: "Imported audit specification",
    sourceUrl: "",
  };
}

export function assessNetworkCapability(asset: {
  assetType: NetworkAssetType | string;
  manufacturer?: string | null;
  model?: string | null;
  wifiStandard?: string | null;
}): NetworkCapabilityAssessment {
  const requirement = requirementFor(asset.assetType);

  if (asset.assetType === "WIFI_AP" && wifiStandardGeneration(asset.wifiStandard) === 7) {
    return {
      status: "meets-requirement",
      requirement,
      summary: "Imported Wi-Fi Standard confirms Wi-Fi 7 is in use.",
      sourceLabel: "Imported audit Wi-Fi Standard",
    };
  }

  const spec = findSpec(asset.manufacturer, asset.model) ?? explicitCapabilitySpec(asset.model);
  if (!spec) {
    return {
      status: "manual-review",
      requirement,
      summary: "Manual review required - no confident vendor/model spec match found.",
    };
  }

  const meetsRequirement =
    asset.assetType === "EDGE_SWITCH"
      ? spec.has25GbAccess
      : asset.assetType === "CORE_SWITCH" || asset.assetType === "FIREWALL"
        ? spec.has10Gb
        : asset.assetType === "WIFI_AP"
          ? spec.hasWifi7
        : true;

  return {
    status: meetsRequirement ? "meets-requirement" : "does-not-meet-requirement",
    requirement,
    summary: spec.summary,
    sourceLabel: spec.sourceLabel,
    sourceUrl: spec.sourceUrl,
  };
}

export function assessWifi7Readiness(asset: {
  assetType: NetworkAssetType | string;
  manufacturer?: string | null;
  model?: string | null;
  wifiStandard?: string | null;
}): Wifi7ReadinessAssessment {
  const requirement = "Wi-Fi access point should be Wi-Fi 7 capable and using the Wi-Fi 7 standard.";
  const capability = assessNetworkCapability(asset);
  const generation = wifiStandardGeneration(asset.wifiStandard);
  const currentStandardLabel = asset.wifiStandard?.trim() || null;

  if (asset.assetType !== "WIFI_AP") {
    return {
      status: "not-applicable",
      requirement,
      summary: "Wi-Fi 7 readiness is only assessed for Wi-Fi access points.",
      currentStandardLabel,
      capability,
    };
  }

  if (generation != null && generation >= 7) {
    return {
      status: "meets-requirement",
      requirement,
      summary: `Imported Wi-Fi Standard (${currentStandardLabel}) confirms Wi-Fi 7 is already being used.`,
      currentStandardLabel,
      capability,
    };
  }

  if (capability.status === "meets-requirement") {
    return {
      status: "possible-upgrade",
      requirement,
      summary: `Model/manufacturer mapping indicates the access point is Wi-Fi 7 capable, but the imported Wi-Fi Standard is ${currentStandardLabel ?? "unknown"} rather than Wi-Fi 7. Treat this as a possible configuration or enablement upgrade; hardware replacement should not be required.`,
      currentStandardLabel,
      capability,
    };
  }

  if (capability.status === "does-not-meet-requirement") {
    return {
      status: "requires-hardware-refresh",
      requirement,
      summary: `Imported Wi-Fi Standard is ${currentStandardLabel ?? "unknown"} and the model/manufacturer mapping does not indicate Wi-Fi 7 capability.`,
      currentStandardLabel,
      capability,
    };
  }

  return {
    status: "manual-review",
    requirement,
    summary: `Imported Wi-Fi Standard is ${currentStandardLabel ?? "unknown"} and no confident model/manufacturer Wi-Fi 7 match was found.`,
    currentStandardLabel,
    capability,
  };
}
