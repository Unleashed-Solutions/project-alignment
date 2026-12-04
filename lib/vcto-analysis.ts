/**
 * vCTO strategic standards engine.
 *
 * Analyses the raw asset inventory against a set of fixed target-state
 * standards (agreed with the client as the 2-year vCTO direction of travel)
 * and produces plain findings - counts and named examples - that
 * lib/report-content.ts weaves into the PDF report's narrative sections.
 *
 * This is deliberately heuristic (matched on model/name/role text, since the
 * audit data model doesn't capture every spec field like RAM/CPU/SSD) - the
 * goal is directionally-correct, useful commentary for a CEO-facing report,
 * not a certified compliance check. Every finding is phrased so it reads
 * sensibly even when the underlying match is a best-guess.
 */

import { assessWifi7Readiness } from "@/lib/network-capabilities";

// ---------------------------------------------------------------------
// Standards reference (kept in one place so they're easy to tune later)
// ---------------------------------------------------------------------

export const VCTO_STANDARDS = {
  wifiGeneration: "Wi-Fi 7",
  windowsVersion: "Windows 11",
  windowsRam: "16GB RAM",
  windowsCpu: "Core i7 (or equivalent)",
  windowsStorage: "512GB SSD",
  chromebookRam: "8GB RAM",
  chromebookCpu: "Core i5 (or equivalent)",
  chromebookStorage: "512GB storage",
  cyberStack: "Microsoft 365 E5/A5 and/or the Acronis stack",
};

function textIncludesAny(text: string | null | undefined, keywords: string[]): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  return keywords.some((keyword) => lower.includes(keyword));
}

// ---------------------------------------------------------------------
// Network & WiFi — Wi-Fi 7 readiness
// ---------------------------------------------------------------------

export interface RawNetworkAsset {
  assetType: string; // NetworkAssetType enum value
  name: string;
  manufacturer: string | null;
  model: string | null;
  firmwareVersion: string | null;
  wifiStandard?: string | null;
}

export interface NetworkStrategyFindings {
  totalAPs: number;
  nonWifi7APs: number;
  exampleNonWifi7APs: string[];
  possibleWifi7UpgradeAPs: number;
  examplePossibleWifi7UpgradeAPs: string[];
  edgeSwitchesTotal: number;
  edgeSwitchesNotReady: number;
  coreSwitchesTotal: number;
  coreSwitchesNotReady: number;
  meetsWifi7Readiness: boolean;
}

export function analyzeNetworkStrategy(assets: RawNetworkAsset[]): NetworkStrategyFindings {
  const aps = assets.filter((a) => a.assetType === "WIFI_AP");
  const edgeSwitches = assets.filter((a) => a.assetType === "EDGE_SWITCH");
  const coreSwitches = assets.filter((a) => a.assetType === "CORE_SWITCH");

  const wifi7Assessments = aps.map((asset) => ({ asset, readiness: assessWifi7Readiness(asset) }));
  const nonWifi7 = wifi7Assessments.filter(({ readiness }) => readiness.status === "requires-hardware-refresh" || readiness.status === "manual-review");
  const possibleUpgrades = wifi7Assessments.filter(({ readiness }) => readiness.status === "possible-upgrade");

  return {
    totalAPs: aps.length,
    nonWifi7APs: nonWifi7.length,
    exampleNonWifi7APs: nonWifi7.slice(0, 5).map(({ asset }) => asset.name),
    possibleWifi7UpgradeAPs: possibleUpgrades.length,
    examplePossibleWifi7UpgradeAPs: possibleUpgrades.slice(0, 5).map(({ asset }) => asset.name),
    edgeSwitchesTotal: edgeSwitches.length,
    edgeSwitchesNotReady: 0,
    coreSwitchesTotal: coreSwitches.length,
    coreSwitchesNotReady: 0,
    meetsWifi7Readiness: nonWifi7.length === 0 && possibleUpgrades.length === 0,
  };
}

// ---------------------------------------------------------------------
// Data Infrastructure — SaaS / Azure migration / on-prem retention
// ---------------------------------------------------------------------

// roleWorkload keyword -> named SaaS-native replacement, for workloads that
// now have a mature cloud-native equivalent from the same vendor family.
const SAAS_EQUIVALENTS: { keywords: string[]; suggestion: string }[] = [
  { keywords: ["exchange", "email", "mail server"], suggestion: "Microsoft 365 / Exchange Online" },
  { keywords: ["file server", "file share", "fileserver", "nas"], suggestion: "SharePoint Online / OneDrive" },
  { keywords: ["print"], suggestion: "Universal Print (cloud print)" },
  { keywords: ["domain controller", "active directory", " dc", "adds"], suggestion: "Microsoft Entra ID (Azure AD)" },
  { keywords: ["backup"], suggestion: "a managed backup or SaaS backup service" },
  { keywords: ["sql", "database"], suggestion: "Azure SQL Database" },
  { keywords: ["sims", "mis", "management information"], suggestion: "vendor-hosted SaaS MIS (confirm with supplier)" },
  { keywords: ["web", "iis", "intranet"], suggestion: "Azure App Service" },
  { keywords: ["voip", "3cx", "phone", "pbx"], suggestion: "cloud-hosted VoIP/UC platform" },
];

// roleWorkload keywords for workloads that typically must stay on-prem
// (hardware-integrated or latency-sensitive), even after everything
// SaaS-able has been moved off.
const MUST_STAY_ON_PREM_KEYWORDS = ["cctv", "nvr", "access control", "door entry", "time clock", "scada", "industrial"];

export interface RawDataInfraAsset {
  serverName: string;
  physicalVirtual: string | null; // PhysicalVirtual enum value
  roleWorkload: string | null;
}

export interface DataInfraStrategyFindings {
  totalServers: number;
  saasCandidates: { name: string; suggestion: string }[];
  azureMigrationCandidates: string[];
  onPremRetainCandidates: string[];
}

export function analyzeDataInfraStrategy(assets: RawDataInfraAsset[]): DataInfraStrategyFindings {
  const saasCandidates: { name: string; suggestion: string }[] = [];
  const azureMigrationCandidates: string[] = [];
  const onPremRetainCandidates: string[] = [];

  for (const a of assets) {
    const role = a.roleWorkload ?? "";
    const saasMatch = SAAS_EQUIVALENTS.find((s) => textIncludesAny(role, s.keywords));
    if (saasMatch) {
      saasCandidates.push({ name: a.serverName, suggestion: saasMatch.suggestion });
      continue;
    }
    if (textIncludesAny(role, MUST_STAY_ON_PREM_KEYWORDS)) {
      onPremRetainCandidates.push(a.serverName);
      continue;
    }
    azureMigrationCandidates.push(a.serverName);
  }

  return {
    totalServers: assets.length,
    saasCandidates,
    azureMigrationCandidates,
    onPremRetainCandidates,
  };
}

// ---------------------------------------------------------------------
// Client Compute — Windows 11 / device standard / Chromebook refresh
// ---------------------------------------------------------------------

export interface RawClientComputeAsset {
  deviceCategory: string;
  operatingSystem: string | null;
  warrantyStatus: string; // WarrantyStatus enum value
}

export interface ClientComputeStrategyFindings {
  totalDevices: number;
  windows10Count: number;
  chromebookTotal: number;
  chromebookOutOfWarrantyCount: number;
}

export function analyzeClientComputeStrategy(assets: RawClientComputeAsset[]): ClientComputeStrategyFindings {
  const isChromebook = (a: RawClientComputeAsset) =>
    a.deviceCategory.toLowerCase().includes("chromebook") || (a.operatingSystem ?? "").toLowerCase().includes("chrome os");

  const windows10 = assets.filter((a) => isWindows10OperatingSystem(a.operatingSystem));
  const chromebooks = assets.filter(isChromebook);
  const chromebooksOutOfWarranty = chromebooks.filter(
    (a) => a.warrantyStatus !== "IN_WARRANTY" && a.warrantyStatus !== "VENDOR_SUPPORT"
  );

  return {
    totalDevices: assets.length,
    windows10Count: windows10.length,
    chromebookTotal: chromebooks.length,
    chromebookOutOfWarrantyCount: chromebooksOutOfWarranty.length,
  };
}

// ---------------------------------------------------------------------
// Cyber Security — tool consolidation onto Microsoft 365 E5/A5 + Acronis
// ---------------------------------------------------------------------

const CONSOLIDATED_STACK_KEYWORDS = ["microsoft", "m365", "office 365", "defender", "entra", "acronis", "sentinel"];

export interface RawCyberControl {
  controlArea: string;
  installed: boolean | null;
  solutionSupplier: string | null;
}

export interface CyberStrategyFindings {
  totalControls: number;
  installedControls: number;
  thirdPartySuppliers: string[];
}

export function analyzeCyberStrategy(controls: RawCyberControl[]): CyberStrategyFindings {
  const installed = controls.filter((c) => c.installed);
  const thirdParty = new Set<string>();
  for (const c of installed) {
    const supplier = c.solutionSupplier?.trim();
    if (!supplier) continue;
    if (!textIncludesAny(supplier, CONSOLIDATED_STACK_KEYWORDS)) {
      thirdParty.add(supplier);
    }
  }

  return {
    totalControls: controls.length,
    installedControls: installed.length,
    thirdPartySuppliers: Array.from(thirdParty).sort(),
  };
}

// ---------------------------------------------------------------------
// Software — consolidation of duplicate-function tools
// ---------------------------------------------------------------------

export interface RawSoftwareAsset {
  softwareSystem: string;
  category: string | null;
}

export interface SoftwareStrategyFindings {
  totalSystems: number;
  duplicateCategories: { category: string; items: string[] }[];
}

export function analyzeSoftwareStrategy(systems: RawSoftwareAsset[]): SoftwareStrategyFindings {
  const byCategory = new Map<string, string[]>();
  for (const s of systems) {
    const cat = s.category?.trim();
    if (!cat) continue;
    const list = byCategory.get(cat) ?? [];
    list.push(s.softwareSystem);
    byCategory.set(cat, list);
  }
  const duplicateCategories = Array.from(byCategory.entries())
    .filter(([, items]) => items.length > 1)
    .map(([category, items]) => ({ category, items }));

  return { totalSystems: systems.length, duplicateCategories };
}

export interface VctoStrategyFindings {
  network: NetworkStrategyFindings;
  dataInfra: DataInfraStrategyFindings;
  clientCompute: ClientComputeStrategyFindings;
  cyber: CyberStrategyFindings;
  software: SoftwareStrategyFindings;
}
import { isWindows10OperatingSystem } from "@/lib/assessment";
