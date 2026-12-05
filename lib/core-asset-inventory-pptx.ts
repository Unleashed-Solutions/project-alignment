import PptxGenJS from "pptxgenjs";
import type {
  FullAuditReportProps,
  ReportCategorySummary,
  ReportFlaggedItem,
} from "@/lib/full-audit-report-types";
import type { AssetCategorySlug } from "@/lib/asset-config";
import {
  buildBackupDrControlStatuses,
  buildBackupDrSupplierProfile,
  hasAuthoritativeCyberAuditEvidence,
  type BackupDrSupplierProfile,
  type BackupDrControlStatus,
} from "@/lib/cyber-control-status";
import { loadReportLogoDataUrl } from "@/lib/report-logo";
import {
  buildClientComputeBreakdown,
  buildClientComputeOtherDeviceExamples,
  buildClientComputePlatformBreakdown,
  classifyDataInfraSubtype,
} from "@/lib/inventory-breakdown";
import {
  buildNetworkManufacturerProfile,
  buildSupportedNetworkVendorProfile,
  buildNetworkWifiProfile,
  buildUbiquitiUnifiProfile,
  type NetworkWifiProfile,
  type SupportedNetworkVendorProfile,
  type UbiquitiUnifiProfile,
} from "@/lib/network-infra-summary";

type Slide = ReturnType<PptxGenJS["addSlide"]>;

export interface CoreAssetInventoryCoveredSchool {
  name: string;
  totalAssets: number;
  flaggedItems: number;
}

export interface CoreAssetInventoryCategoryStats {
  slug: AssetCategorySlug;
  dataInfraInsights: ReturnType<typeof dataInfraInsights> | null;
  clientComputeInsights: ReturnType<typeof clientComputeInsights> | null;
  warningCount: number;
  groups: Array<{ label: string; count: number }>;
  themes: Array<{ label: string; count: number }>;
  schoolSummaries: CoreAssetInventorySchoolCategorySummary[];
  networkManufacturers: string[];
  networkWifiProfile: NetworkWifiProfile;
  ubiquitiUnifiProfile: UbiquitiUnifiProfile;
  hpeArubaProfile: SupportedNetworkVendorProfile;
  ruckusProfile: SupportedNetworkVendorProfile;
  businessContinuitySupplierProfile: BackupDrSupplierProfile;
  networkCoreSwitches: number;
  networkFirewalls: number;
}

export interface CoreAssetInventorySchoolCategorySummary {
  schoolName: string;
  total: number;
  flagged: number;
  warningCount: number;
  inventoryProfile: string;
  priorityIssues: string;
  operatingSystems: string;
  locations: string;
  warrantyProfile: string;
  brilliantBasics: Array<{
    key: string;
    state: InsightState;
  }>;
  clientComputePlatformBreakdown: {
    windows: number;
    apple: number;
    chromebooks: number;
    android: number;
    unknown: number;
  };
  clientComputeDeviceBreakdown: {
    laptops: number;
    desktops: number;
    tablets: number;
    ipads: number;
    screens: number;
    chromebooks: number;
    other: number;
  };
  otherDeviceExamples: Array<{ label: string; count: number }>;
  networkManufacturers: string[];
  networkWifiProfile: NetworkWifiProfile;
  ubiquitiUnifiProfile: UbiquitiUnifiProfile;
  hpeArubaProfile: SupportedNetworkVendorProfile;
  ruckusProfile: SupportedNetworkVendorProfile;
  networkCoreSwitches: number;
  networkFirewalls: number;
  businessContinuityControls: BackupDrControlStatus[];
  businessContinuitySupplierProfile: BackupDrSupplierProfile;
}

export interface CoreAssetInventoryPresentationOptions {
  coveredSchools?: CoreAssetInventoryCoveredSchool[];
  categoryStats?: CoreAssetInventoryCategoryStats[];
}

const COLORS = {
  navy: "071A3F",
  cyan: "00D4FF",
  purple: "7E3AED",
  pink: "FF2AA0",
  orange: "F88C22",
  slate: "64748B",
  bg: "EBF8FF",
  white: "FFFFFF",
  line: "D9E7F5",
  pale: "F8FCFF",
  green: "19A974",
  red: "E5484D",
  amber: "F4A62A",
};

const CORE_CATEGORIES: AssetCategorySlug[] = [
  "data-infra",
  "network",
  "client-compute",
  "software",
  "cyber",
];

const CATEGORY_COLOR: Record<string, string> = {
  "data-infra": COLORS.navy,
  network: COLORS.cyan,
  "client-compute": COLORS.purple,
  software: COLORS.purple,
  cyber: COLORS.orange,
};

const CATEGORY_LABEL: Record<string, string> = {
  "data-infra": "Data Infrastructure",
  network: "Network & WiFi",
  "client-compute": "Client Compute",
  software: "Software",
  cyber: "Cyber Security Controls",
};

const WINDOWS_SERVER_LIFECYCLE_ROWS = [
  ["Windows Server 2008", "13/01/2015", "14/01/2020", "EOL", "red"],
  ["Windows Server 2008 R2", "13/01/2015", "14/01/2020", "EOL", "red"],
  ["Windows Server 2012", "09/10/2018", "10/10/2023", "EOL / ESU only", "red"],
  ["Windows Server 2012 R2", "09/10/2018", "10/10/2023", "EOL / ESU only", "red"],
  ["Windows Server 2016", "11/01/2022", "12/01/2027", "Extended support", "amber"],
  ["Windows Server 2019", "09/01/2024", "09/01/2029", "Extended support", "amber"],
  ["Windows Server 2022", "13/10/2026", "14/10/2031", "Supported", "green"],
  ["Windows Server 2025", "09/10/2029", "10/10/2034", "Supported", "green"],
] as const;

const CATEGORY_STRATEGY: Record<
  string,
  {
    whatThisMeans: string;
    whatIfNothing: string;
    plan3Months: string[];
    plan12Months: string[];
    plan2Years: string[];
  }
> = {
  "data-infra": {
    whatThisMeans:
      "The server, storage and infrastructure estate should be managed through a cloud-first service catalogue with clear ownership, lifecycle dates, support status, recovery dependencies and replacement assumptions. Applications and workloads should be assessed for SaaS, public-cloud IaaS or justified on-premises delivery.",
    whatIfNothing:
      "Unsupported or out-of-warranty infrastructure increases outage duration, recovery uncertainty, security exposure and unplanned capital demand. Without a cloud-first assessment, avoidable on-premises dependencies and replacement costs may remain embedded in the estate.",
    plan3Months: [
      "Create a service catalogue covering applications, workloads, ownership and dependencies.",
      "Categorise services for SaaS, public-cloud IaaS or justified on-premises delivery.",
      "Test cloud functionality and migration assumptions for priority candidate services.",
      "Confirm warranty, End of Support and End of Service Life dates.",
    ],
    plan12Months: [
      "Migrate agreed priority services to suitable SaaS or public-cloud IaaS platforms.",
      "Fund only the on-premises replacements supported by the target architecture.",
      "Standardise monitoring, patching, backup and recovery evidence.",
      "Document and test service dependencies, recovery objectives and cloud operating controls.",
    ],
    plan2Years: [
      "Move every approved cloud-migration candidate to SaaS or public-cloud IaaS.",
      "Retain on-premises services only where a documented technical, security or commercial case exists.",
      "Maintain cloud cost, lifecycle, resilience and recovery governance across the target estate.",
    ],
  },
  network: {
    whatThisMeans:
      "The network is the operational foundation for cloud, voice, safeguarding, teaching and security services. Lifecycle, support, resilience and management coverage must be visible, with future wireless refresh decisions considering Wi-Fi 7 where demand and device capability justify it.",
    whatIfNothing:
      "Expired support, single points of failure and unmanaged firmware increase outage, security and performance risk across every dependent service.",
    plan3Months: [
      "Review core-switching and firewall redundancy across every site.",
      "Identify single points of failure, failover dependencies and configuration gaps.",
      "Validate support, licensing, firmware, capacity and Wi-Fi 7 suitability for the target resilient design.",
    ],
    plan12Months: [
      "Implement resilient core switching and firewall high availability where gaps were identified.",
      "Standardise management, firmware and secure configuration backup.",
      "Test failover, document recovery procedures and validate Wi-Fi 7 through targeted refreshes or pilots.",
    ],
    plan2Years: [
      "Enable additional firewall security capabilities appropriate to the organisation's risk profile.",
      "Mature intrusion prevention, application control, web protection and threat-intelligence services.",
      "Maintain tested redundancy and adopt Wi-Fi 7 as part of the planned wireless lifecycle where it provides measurable benefit.",
    ],
  },
  "client-compute": {
    whatThisMeans:
      "Client devices should be treated as managed service cohorts with clear quantities, operating-system lifecycle, ownership, encryption, endpoint protection and replacement priority.",
    whatIfNothing:
      "Unsupported or inconsistent devices increase support effort, cyber exposure, user disruption and urgent replacement cost.",
    plan3Months: [
      "Create a replacement plan for all Windows 10 devices.",
      "Identify and prioritise devices that are already more than five years old.",
      "Validate quantities, ownership, age and critical user requirements before procurement.",
    ],
    plan12Months: [
      "Procure the approved replacement devices against the prioritised plan.",
      "Roll out replacements in managed phases with minimal user disruption.",
      "Standardise deployment, patching, encryption and device-management policies.",
    ],
    plan2Years: [
      "Ensure every client device is less than five years old.",
      "Maintain a funded lifecycle plan that replaces each device by its fifth anniversary.",
      "Use accurate age and inventory data to forecast procurement and prevent future replacement backlogs.",
    ],
  },
  software: {
    whatThisMeans:
      "The software register provides visibility of business systems, suppliers, ownership, deployment and renewal obligations. It should become the source for application rationalisation and assurance.",
    whatIfNothing:
      "Unknown ownership, renewal dates, support status and duplicated tools create cost, continuity, licensing and data-protection risk.",
    plan3Months: [
      "Confirm owners, suppliers, purpose and renewal dates.",
      "Identify unsupported, duplicated and business-critical systems.",
      "Record deployment model and data dependencies.",
    ],
    plan12Months: [
      "Rationalise duplication and unmanaged applications.",
      "Formalise renewal, support and supplier assurance reviews.",
      "Link critical systems to continuity and recovery plans.",
    ],
    plan2Years: [
      "Maintain an approved application portfolio.",
      "Use architecture standards for new system selection.",
      "Track value, risk and lifecycle through annual reviews.",
    ],
  },
  cyber: {
    whatThisMeans:
      "Cyber controls show the operational safeguards supporting resilience and compliance. Installed status, coverage, evidence, ownership and supplier alignment must remain current.",
    whatIfNothing:
      "Missing or partially implemented controls create direct exposure and weaken Cyber Essentials, DfE and leadership assurance.",
    plan3Months: [
      "Implement the Brilliant Basics across identity, endpoint, backup, email security and monitoring.",
      "Assign accountable owners and completion dates to every missing or partial control.",
      "Validate coverage and retain evidence that each priority control is operating effectively.",
    ],
    plan12Months: [
      "Review the remaining control gaps and reassess risk following the Brilliant Basics programme.",
      "Identify and deliver further quick wins that improve resilience, assurance and user protection.",
      "Establish repeatable control testing, evidence collection and leadership reporting.",
    ],
    plan2Years: [
      "Implement a mature cyber strategy aligned with CIS Controls and Cyber Essentials Plus.",
      "Embed continuous monitoring, vulnerability management, incident response and exception governance.",
      "Use independent assurance and control evidence to maintain compliance and drive future investment.",
    ],
  },
};

const compact = (value: unknown, maximum = 80) => {
  const result = String(value ?? "").trim() || "—";
  return result.length > maximum ? `${result.slice(0, maximum - 1)}…` : result;
};

function tableRows(rows: string[][], headerColor: string): PptxGenJS.TableRow[] {
  return rows.map((row, rowIndex) =>
    row.map((cell) => ({
      text: cell,
      options:
        rowIndex === 0
          ? {
              bold: true,
              color: COLORS.white,
              fill: { color: headerColor },
              valign: "middle",
            }
          : {
              color: "1E293B",
              fill: { color: COLORS.white },
              valign: "middle",
            },
    })),
  );
}

const scopeName = (data: FullAuditReportProps) =>
  data.siteName ? `${data.clientName} — ${data.siteName}` : data.clientName;

function addHeader(
  pptx: PptxGenJS,
  slide: Slide,
  index: number,
  title: string,
  subtitle: string,
  color = COLORS.purple,
) {
  const logoDataUrl = (
    pptx as PptxGenJS & { reportLogoDataUrl?: string }
  ).reportLogoDataUrl;
  slide.background = { color: COLORS.bg };
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.28,
    y: 0.18,
    w: 12.77,
    h: 0.78,
    rectRadius: 0.08,
    fill: { color: COLORS.navy },
    line: { color: COLORS.navy },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.52,
    y: 0.38,
    w: 0.68,
    h: 0.37,
    fill: { color },
    line: { color },
  });
  slide.addText(String(index).padStart(2, "0"), {
    x: 0.52,
    y: 0.42,
    w: 0.68,
    h: 0.2,
    bold: true,
    fontSize: 10,
    color: COLORS.navy,
    align: "center",
    margin: 0,
  });
  slide.addText(title, {
    x: 1.42,
    y: 0.31,
    w: 8.2,
    h: 0.3,
    bold: true,
    fontSize: 20,
    color: COLORS.white,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(subtitle, {
    x: 1.42,
    y: 0.65,
    w: 8.5,
    h: 0.16,
    fontSize: 8,
    color: "D8F3FF",
    margin: 0,
    fit: "shrink",
  });
  if (logoDataUrl) {
    slide.addImage({
      data: logoDataUrl,
      x: 10.55,
      y: 0.35,
      w: 2.05,
      h: 0.45,
    });
  } else {
    slide.addText("UNLEASHED", {
      x: 10.65,
      y: 0.36,
      w: 1.95,
      h: 0.26,
      color: COLORS.white,
      bold: true,
      charSpacing: 2,
      fontSize: 12,
      align: "right",
      margin: 0,
    });
  }
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.28,
    y: 0.96,
    w: 4.26,
    h: 0.05,
    fill: { color: COLORS.cyan },
    line: { color: COLORS.cyan },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 4.54,
    y: 0.96,
    w: 4.26,
    h: 0.05,
    fill: { color: COLORS.purple },
    line: { color: COLORS.purple },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x: 8.8,
    y: 0.96,
    w: 4.25,
    h: 0.05,
    fill: { color: COLORS.pink },
    line: { color: COLORS.pink },
  });
}

function addFooter(slide: Slide, message: string) {
  slide.addText(message, {
    x: 0.55,
    y: 7.16,
    w: 12.2,
    h: 0.16,
    fontSize: 7.5,
    italic: true,
    color: COLORS.slate,
    margin: 0,
  });
}

function addCard(
  pptx: PptxGenJS,
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  body: string | string[],
  fill = COLORS.white,
  dark = false,
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.06,
    fill: { color: fill },
    line: { color: dark ? fill : COLORS.line, width: 1 },
  });
  slide.addText(title, {
    x: x + 0.22,
    y: y + 0.2,
    w: w - 0.44,
    h: 0.26,
    bold: true,
    fontSize: 13,
    color: dark ? COLORS.white : COLORS.navy,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(Array.isArray(body) ? body.map((item) => `• ${item}`).join("\n") : body, {
    x: x + 0.22,
    y: y + 0.62,
    w: w - 0.44,
    h: h - 0.82,
    fontSize: Array.isArray(body) ? 9.2 : 10.2,
    color: dark ? COLORS.white : COLORS.slate,
    valign: "top",
    margin: 0,
    fit: "shrink",
  });
}

function addMetric(
  pptx: PptxGenJS,
  slide: Slide,
  x: number,
  y: number,
  w: number,
  label: string,
  value: string,
  color: string,
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h: 1.05,
    rectRadius: 0.05,
    fill: { color: COLORS.white },
    line: { color: COLORS.line, width: 1 },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w: 0.08,
    h: 1.05,
    fill: { color },
    line: { color },
  });
  slide.addText(value, {
    x: x + 0.25,
    y: y + 0.2,
    w: w - 0.45,
    h: 0.35,
    fontSize: 21,
    bold: true,
    color,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(label, {
    x: x + 0.25,
    y: y + 0.66,
    w: w - 0.45,
    h: 0.18,
    fontSize: 7.5,
    bold: true,
    color: COLORS.navy,
    margin: 0,
    fit: "shrink",
  });
}

function quantityOf(item: ReportFlaggedItem) {
  return item.currentQuantity && item.currentQuantity > 0 ? item.currentQuantity : 1;
}

function addMiniMetric(
  pptx: PptxGenJS,
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  color: string,
) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.04,
    fill: { color: COLORS.white },
    line: { color: COLORS.line, width: 1 },
  });
  slide.addShape(pptx.ShapeType.rect, {
    x,
    y,
    w: 0.07,
    h,
    fill: { color },
    line: { color },
  });
  slide.addText(value, {
    x: x + 0.2,
    y: y + 0.13,
    w: w - 0.35,
    h: 0.3,
    fontSize: 17,
    bold: true,
    color,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(label, {
    x: x + 0.2,
    y: y + h - 0.3,
    w: w - 0.35,
    h: 0.15,
    fontSize: 6.8,
    bold: true,
    color: COLORS.navy,
    margin: 0,
    fit: "shrink",
  });
}

function addHorizontalBar(
  pptx: PptxGenJS,
  slide: Slide,
  x: number,
  y: number,
  w: number,
  label: string,
  value: number,
  maximum: number,
  color: string,
) {
  slide.addText(label, {
    x,
    y,
    w: 1.45,
    h: 0.18,
    fontSize: 7.3,
    bold: true,
    color: COLORS.navy,
    margin: 0,
    fit: "shrink",
  });
  slide.addShape(pptx.ShapeType.roundRect, {
    x: x + 1.55,
    y: y + 0.01,
    w: w - 2.15,
    h: 0.15,
    rectRadius: 0.03,
    fill: { color: "E6EEF7" },
    line: { color: "E6EEF7" },
  });
  if (value > 0) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: x + 1.55,
      y: y + 0.01,
      w: Math.max(0.08, ((w - 2.15) * value) / Math.max(1, maximum)),
      h: 0.15,
      rectRadius: 0.03,
      fill: { color },
      line: { color },
    });
  }
  slide.addText(value.toLocaleString("en-GB"), {
    x: x + w - 0.5,
    y: y - 0.01,
    w: 0.5,
    h: 0.18,
    fontSize: 7.3,
    bold: true,
    color,
    align: "right",
    margin: 0,
  });
}

type InsightState = "present" | "missing" | "partial" | "unknown";

const INSIGHT_STATE_STYLE: Record<InsightState, { label: string; color: string; fill: string }> = {
  present: { label: "In place", color: COLORS.green, fill: "E8F8F1" },
  missing: { label: "Missing", color: COLORS.red, fill: "FDECEC" },
  partial: { label: "Partial", color: COLORS.amber, fill: "FFF5E3" },
  unknown: { label: "Absent evidence", color: COLORS.slate, fill: "EEF2F7" },
};

function addStatusPill(
  pptx: PptxGenJS,
  slide: Slide,
  x: number,
  y: number,
  w: number,
  state: InsightState,
  text?: string,
) {
  const style = INSIGHT_STATE_STYLE[state];
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h: 0.26,
    rectRadius: 0.06,
    fill: { color: style.fill },
    line: { color: style.color, width: 0.8 },
  });
  slide.addText(text ?? style.label, {
    x: x + 0.08,
    y: y + 0.065,
    w: w - 0.16,
    h: 0.12,
    fontSize: 6.2,
    bold: true,
    color: style.color,
    align: "center",
    margin: 0,
    fit: "shrink",
  });
}

function dataInfraInsights(items: ReportFlaggedItem[]) {
  const operatingSystems = {
    "2008": 0,
    "2012": 0,
    "2016": 0,
    "2019": 0,
    "2022": 0,
    "2025": 0,
    other: 0,
  };
  const otherOperatingSystems = new Map<string, number>();
  let physicalServers = 0;
  let virtualMachines = 0;
  let sanStorage = 0;
  let sanSwitches = 0;
  let warrantyExpired = 0;
  let warrantyUnknown = 0;
  const lifecycle = {
    physicalServers: { red: 0, amber: 0, green: 0 },
    sanStorage: { red: 0, amber: 0, green: 0 },
    sanSwitches: { red: 0, amber: 0, green: 0 },
  };

  const warrantyLifecycleState = (item: ReportFlaggedItem): keyof typeof lifecycle.physicalServers => {
    const warrantyStatus = item.warrantyStatus?.trim().toUpperCase() ?? "UNKNOWN";
    const warrantyExpiry = item.warrantyExpiry ? new Date(item.warrantyExpiry) : null;
    const expiryTime = warrantyExpiry && !Number.isNaN(warrantyExpiry.getTime()) ? warrantyExpiry.getTime() : null;
    const now = Date.now();
    const twelveMonthsFromNow = now + 365 * 24 * 60 * 60 * 1000;
    const activeStatus = warrantyStatus === "IN_WARRANTY" || warrantyStatus === "VENDOR_SUPPORT";

    if (
      warrantyStatus === "UNKNOWN" ||
      warrantyStatus === "EXPIRED" ||
      warrantyStatus === "END_OF_SUPPORT" ||
      warrantyStatus === "END_OF_SERVICE_LIFE" ||
      expiryTime === null ||
      expiryTime <= now
    ) {
      return "red";
    }
    if (expiryTime <= twelveMonthsFromNow) return "amber";
    return activeStatus ? "green" : "red";
  };

  for (const item of items) {
    const quantity = quantityOf(item);
    const subtype = classifyDataInfraSubtype({
      serverName: item.title,
      physicalVirtual: item.physicalVirtual ?? null,
      manufacturer: item.manufacturer ?? null,
      model: item.model ?? null,
      roleWorkload: item.roleWorkload ?? null,
      sourceSection: item.sourceSection ?? null,
      currentQuantity: item.currentQuantity ?? null,
    });
    if (subtype === "physicalServers") physicalServers += quantity;
    if (subtype === "virtualMachines") virtualMachines += quantity;
    if (subtype === "sanStorage") sanStorage += quantity;
    if (subtype === "sanSwitches") sanSwitches += quantity;

    if (subtype !== "virtualMachines") {
      lifecycle[subtype][warrantyLifecycleState(item)] += quantity;
    }

    if (subtype === "physicalServers" || subtype === "virtualMachines") {
      const operatingSystem = item.osHypervisor?.trim() || "Not recorded";
      const version = (["2008", "2012", "2016", "2019", "2022", "2025"] as const).find((candidate) =>
        operatingSystem.includes(candidate),
      );
      if (version) {
        operatingSystems[version] += quantity;
      } else {
        operatingSystems.other += quantity;
        otherOperatingSystems.set(
          operatingSystem,
          (otherOperatingSystems.get(operatingSystem) ?? 0) + quantity,
        );
      }
    }

    if (subtype === "physicalServers") {
      const warrantyStatus = item.warrantyStatus?.trim().toUpperCase();
      if (warrantyStatus === "EXPIRED") warrantyExpired += quantity;
      if (!warrantyStatus || warrantyStatus === "UNKNOWN" || warrantyStatus === "NOT RECORDED") {
        warrantyUnknown += quantity;
      }
    }
  }

  return {
    physicalServers,
    virtualMachines,
    sanStorage,
    sanSwitches,
    totalServersAndVms: physicalServers + virtualMachines,
    totalDataInfrastructure: physicalServers + virtualMachines + sanStorage + sanSwitches,
    lifecycle,
    sanSwitchRedundancy: sanSwitches === 0 ? "unknown" : sanSwitches === 1 ? "missing" : "present",
    operatingSystems,
    otherOperatingSystems: [...otherOperatingSystems.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    warrantyExpired,
    warrantyUnknown,
  };
}

function clientComputeInsights(items: ReportFlaggedItem[]) {
  const breakdown = buildClientComputeBreakdown(
    items.map((item) => ({
      deviceCategory: item.title,
      operatingSystem: item.osHypervisor ?? null,
      manufacturer: item.manufacturer ?? null,
      quantity: item.currentQuantity ?? null,
    })),
  );
  let total = 0;
  let windows10 = 0;
  let warrantyExpired = 0;
  let warrantyUnknown = 0;
  for (const item of items) {
    const quantity = quantityOf(item);
    total += quantity;
    const operatingSystem = item.osHypervisor?.toLowerCase() ?? "";
    if (/\bwindows\s*10\b|\bwin\s*10\b/.test(operatingSystem)) windows10 += quantity;
    const warrantyStatus = item.warrantyStatus?.trim().toUpperCase();
    if (warrantyStatus === "EXPIRED") warrantyExpired += quantity;
    if (!warrantyStatus || warrantyStatus === "UNKNOWN" || warrantyStatus === "NOT RECORDED") {
      warrantyUnknown += quantity;
    }
  }
  return {
    total,
    laptops: breakdown.laptops + breakdown.managedLaptops,
    desktops: breakdown.desktops,
    tablets: breakdown.tablets,
    ipads: breakdown.ipads,
    chromebooks: breakdown.chromebooks,
    windows10,
    warrantyExpired,
    warrantyUnknown,
  };
}

function networkCounts(items: ReportFlaggedItem[]) {
  let coreSwitches = 0;
  let firewalls = 0;
  for (const item of items) {
    if (item.assetType === "CORE_SWITCH") coreSwitches += quantityOf(item);
    if (item.assetType === "FIREWALL") firewalls += quantityOf(item);
  }
  return {
    coreSwitches,
    firewalls,
    coreRedundancy: coreSwitches >= 2 ? "present" : coreSwitches === 1 ? "missing" : "unknown",
    firewallRedundancy: firewalls >= 2 ? "present" : firewalls === 1 ? "missing" : "unknown",
  } satisfies {
    coreSwitches: number;
    firewalls: number;
    coreRedundancy: InsightState;
    firewallRedundancy: InsightState;
  };
}

const BRILLIANT_BASIC_CONTROLS = [
  { key: "rmm", label: "RMM", shortLabel: "RMM", matches: ["rmm", "remote monitoring", "remote management"] },
  { key: "mfa", label: "MFA", shortLabel: "MFA", matches: ["mfa", "multi-factor", "multifactor"] },
  {
    key: "m365-backup",
    label: "Microsoft 365 backup",
    shortLabel: "365",
    matches: ["microsoft 365 backup", "microsoft 365 back-up", "m365 backup", "office 365 backup", "365 backup"],
  },
  {
    key: "antivirus",
    label: "Antivirus / EDR",
    shortLabel: "AV",
    matches: ["anti-virus", "antivirus", "anti virus", "endpoint protection", "edr"],
  },
  {
    key: "email-security",
    label: "Email security",
    shortLabel: "EMAIL",
    matches: ["email security", "mail filtering", "email filtering", "anti-spam", "antispam"],
  },
] as const;

function matchingBrilliantBasic(item: ReportFlaggedItem) {
  const text = `${item.title} ${item.subtitle ?? ""}`.toLowerCase();
  return BRILLIANT_BASIC_CONTROLS.find((control) =>
    control.matches.some((candidate) => text.includes(candidate)),
  );
}

function cyberItemState(item: ReportFlaggedItem): InsightState {
  const statusText =
    `${item.title} ${item.status ?? ""} ${item.coverage ?? ""}`.toLowerCase();
  if (item.status === "IN_PROGRESS" || /\b(partial|partially|limited|some)\b/.test(statusText)) {
    return "partial";
  }
  if (item.implemented === true) return "present";
  if (item.implemented === false) return "missing";
  if (item.status === "COMPLETE" || /\b(installed|implemented|in place|complete|yes)\b/.test(statusText)) {
    return "present";
  }
  if (/\b(missing|not installed|not implemented|none|no)\b/.test(statusText)) return "missing";
  return "unknown";
}

function combineCyberStates(states: InsightState[]): InsightState {
  if (states.length === 0) return "unknown";
  const unique = new Set(states);
  if (unique.size === 1) return states[0];
  if (unique.has("partial") || (unique.has("present") && unique.has("missing"))) return "partial";
  if (unique.has("present")) return "present";
  if (unique.has("missing")) return "missing";
  return "unknown";
}

function cyberInsights(items: ReportFlaggedItem[]) {
  return BRILLIANT_BASIC_CONTROLS.map((control) => {
    const matches = items.filter((item) => matchingBrilliantBasic(item)?.key === control.key);
    return {
      ...control,
      state: combineCyberStates(matches.map(cyberItemState)),
      supplier: matches.map((item) => item.solutionSupplier).find(Boolean) ?? null,
      coverage: matches.map((item) => item.coverage).find(Boolean) ?? null,
    };
  });
}

function businessContinuityEvidenceItems(items: ReportFlaggedItem[], schoolName: string) {
  if (hasAuthoritativeCyberAuditEvidence(schoolName)) return items;
  return items.filter((item) => /\bdisaster recovery\b|\bdr\b/i.test(item.title));
}

function groupCounts(items: ReportFlaggedItem[], selector: (item: ReportFlaggedItem) => string) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = selector(item) || "Not recorded";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

function cyberControlArea(item: ReportFlaggedItem) {
  const schoolPrefix = item.schoolName ? `${item.schoolName} · ` : "";
  return schoolPrefix && item.title.startsWith(schoolPrefix)
    ? item.title.slice(schoolPrefix.length)
    : item.title;
}

function flagThemes(items: ReportFlaggedItem[], useQuantities = false) {
  const counts = new Map<string, number>();
  for (const item of items) {
    const count = useQuantities ? quantityOf(item) : 1;
    for (const reason of item.reasons) counts.set(reason, (counts.get(reason) ?? 0) + count);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

function categoryTable(
  slug: AssetCategorySlug,
  rows: ReportFlaggedItem[],
): { headers: string[]; rows: string[][]; widths: number[] } {
  if (slug === "data-infra") {
    return {
      headers: ["Item", "School / Location", "OS / Hypervisor", "Warranty", "Type", "Support / Service Life"],
      rows: rows.map((row) => [
        compact(row.title, 28),
        compact([row.schoolName, row.location].filter(Boolean).join(" · "), 28),
        compact(row.osHypervisor, 24),
        compact(row.warrantyStatus, 18),
        compact(row.physicalVirtual, 14),
        compact([row.endOfSupport, row.endOfServiceLife].filter(Boolean).join(" · "), 34),
      ]),
      widths: [2.45, 2.25, 2.15, 1.25, 0.95, 3.15],
    };
  }
  if (slug === "network") {
    return {
      headers: ["Item", "Type", "Manufacturer / Model", "Status", "Section", "Lifecycle"],
      rows: rows.map((row) => [
        compact(row.title, 28),
        compact(row.assetType, 18),
        compact([row.manufacturer, row.model].filter(Boolean).join(" · "), 28),
        compact(row.status, 20),
        compact(row.sourceSection, 24),
        compact([row.warrantyStatus, row.endOfSupport, row.endOfServiceLife].filter(Boolean).join(" · "), 34),
      ]),
      widths: [2.05, 1.2, 2.25, 1.4, 2.0, 2.95],
    };
  }
  if (slug === "client-compute") {
    return {
      headers: ["Device category", "Manufacturer / Model", "Operating system", "Qty", "Status", "Priority / Lifecycle"],
      rows: rows.map((row) => [
        compact(row.title, 28),
        compact([row.manufacturer, row.model].filter(Boolean).join(" · "), 28),
        compact(row.osHypervisor ?? row.subtitle, 24),
        compact(row.currentQuantity, 8),
        compact(row.status, 18),
        compact([row.riskRating, row.warrantyStatus, row.endOfSupport].filter(Boolean).join(" · "), 32),
      ]),
      widths: [2.15, 2.25, 2.0, 0.55, 1.45, 3.2],
    };
  }
  if (slug === "software") {
    return {
      headers: ["Software / System", "Supplier", "Purpose / comments", "Deployment / Status", "Owner / Section", "Support"],
      rows: rows.map((row) => [
        compact(row.title, 34),
        compact(row.solutionSupplier ?? row.manufacturer, 24),
        compact(row.purpose ?? row.subtitle, 90),
        compact([row.sourcePlatform, row.status].filter(Boolean).join(" · "), 24),
        compact(row.sourceSection, 22),
        compact([row.warrantyStatus, row.endOfSupport].filter(Boolean).join(" · "), 28),
      ]),
      widths: [2.1, 1.5, 2.7, 1.7, 1.6, 2.75],
    };
  }
  return {
    headers: ["Control", "Brilliant Basics", "Installed", "Solution / Supplier", "Coverage", "Status / Risk", "Evidence / Actions"],
    rows: rows.map((row) => [
      compact(row.title, 34),
      row.partOfBrilliantBasics ? "Yes" : "No",
      cyberItemState(row) === "partial"
        ? "Partial"
        : row.implemented === true
          ? "Yes"
          : row.implemented === false
            ? "No"
            : "Unknown",
      compact(row.solutionSupplier, 30),
      compact(row.coverage, 30),
      compact([row.status, row.riskRating].filter(Boolean).join(" · "), 24),
      compact([row.requiredEvidence, row.remediationRequired].filter(Boolean).join(" · "), 46),
    ]),
    widths: [1.9, 0.8, 0.75, 1.65, 1.6, 1.35, 3.85],
  };
}

function categorySummary(data: FullAuditReportProps, slug: AssetCategorySlug): ReportCategorySummary {
  return (
    data.summary.find((item) => item.slug === slug) ?? {
      slug,
      label: CATEGORY_LABEL[slug],
      total: 0,
      flagged: 0,
    }
  );
}

export async function createCoreAssetInventoryPresentation(
  data: FullAuditReportProps,
  options: CoreAssetInventoryPresentationOptions = {},
) {
  const pptx = new PptxGenJS();
  const logoDataUrl = await loadReportLogoDataUrl();
  (
    pptx as PptxGenJS & { reportLogoDataUrl?: string }
  ).reportLogoDataUrl = logoDataUrl ?? undefined;
  const name = scopeName(data);
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Unleashed";
  pptx.company = "Unleashed";
  pptx.subject = "Editable Core Asset Inventory Report";
  pptx.title = `Core Asset Inventory Report — ${name}`;
  pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos" };
  let slideCount = 0;
  const addSlide = () => {
    slideCount += 1;
    return pptx.addSlide();
  };
  const addBlankEditingSlide = (title: string, prompt: string, color: string) => {
    const slide = addSlide();
    addHeader(pptx, slide, slideCount, title, `${name} · editable PowerPoint narrative page`, color);
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.62,
      y: 1.35,
      w: 12.08,
      h: 5.45,
      rectRadius: 0.08,
      fill: { color: COLORS.white },
      line: { color: COLORS.line, width: 1.5 },
    });
    slide.addText(prompt, {
      x: 0.92,
      y: 1.72,
      w: 11.45,
      h: 0.42,
      bold: true,
      fontSize: 19,
      color,
      margin: 0,
    });
    slide.addText("Click here to add the manually prepared narrative.", {
      x: 0.92,
      y: 2.25,
      w: 11.45,
      h: 0.3,
      fontSize: 11,
      italic: true,
      color: COLORS.slate,
      margin: 0,
    });
    slide.addText(" ", {
      x: 0.92,
      y: 2.85,
      w: 11.45,
      h: 3.35,
      fontSize: 16,
      color: COLORS.navy,
      margin: 0,
      breakLine: false,
    });
    addFooter(slide, `${title} is intentionally blank and editable in PowerPoint.`);
  };

  const allCoreItems = data.allAssetItems.filter((item) => CORE_CATEGORIES.includes(item.category));
  const flaggedCoreItems = data.flaggedItems.filter((item) => CORE_CATEGORIES.includes(item.category));
  const totalAssets = data.summary
    .filter((item) => CORE_CATEGORIES.includes(item.slug))
    .reduce((sum, item) => sum + item.total, 0);
  const totalFlagged = data.summary
    .filter((item) => CORE_CATEGORIES.includes(item.slug))
    .reduce((sum, item) => sum + item.flagged, 0);
  const isMultiSite = (options.coveredSchools?.length ?? 0) > 0;
  const money = new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    maximumFractionDigits: 0,
  });

  // Cover
  {
    const slide = addSlide();
    slide.background = { color: COLORS.navy };
    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 0.22,
      h: 7.5,
      fill: { color: COLORS.pink },
      line: { color: COLORS.pink },
    });
    slide.addShape(pptx.ShapeType.ellipse, {
      x: 10.95,
      y: 0.45,
      w: 2.45,
      h: 2.45,
      fill: { color: COLORS.cyan, transparency: 78 },
      line: { color: COLORS.cyan, transparency: 100 },
    });
    slide.addShape(pptx.ShapeType.ellipse, {
      x: 11.55,
      y: 0.95,
      w: 1.65,
      h: 1.65,
      fill: { color: COLORS.purple, transparency: 55 },
      line: { color: COLORS.purple, transparency: 100 },
    });
    slide.addShape(pptx.ShapeType.ellipse, {
      x: 10.55,
      y: 1.65,
      w: 0.85,
      h: 0.85,
      fill: { color: COLORS.pink, transparency: 20 },
      line: { color: COLORS.pink, transparency: 100 },
    });
    if (logoDataUrl) {
      slide.addImage({
        data: logoDataUrl,
        x: 0.82,
        y: 0.64,
        w: 2.35,
        h: 0.51,
      });
    } else {
      slide.addText("U N L E A S H E D", {
        x: 0.82,
        y: 0.72,
        w: 2.5,
        h: 0.2,
        fontSize: 8,
        bold: true,
        charSpacing: 2,
        color: COLORS.white,
        margin: 0,
      });
    }
    slide.addText(name.toUpperCase(), {
      x: 0.82,
      y: 1.58,
      w: 8.8,
      h: 0.25,
      fontSize: 9,
      bold: true,
      charSpacing: 2,
      color: COLORS.cyan,
      margin: 0,
      fit: "shrink",
    });
    slide.addText("Core Asset Inventory Report", {
      x: 0.82,
      y: 2.2,
      w: 9.7,
      h: 0.8,
      fontSize: 36,
      bold: true,
      color: COLORS.white,
      margin: 0,
    });
    slide.addText("IT and Cyber Audit", {
      x: 0.82,
      y: 3.25,
      w: 8,
      h: 0.45,
      fontSize: 20,
      color: "D8F3FF",
      margin: 0,
    });
    slide.addText(
      `${totalAssets.toLocaleString("en-GB")} assets tracked  •  ${totalFlagged.toLocaleString("en-GB")} flagged  •  ${isMultiSite ? `${options.coveredSchools?.length} schools` : "5 audit workspaces"}`,
      {
        x: 0.82,
        y: 4.25,
        w: 9.8,
        h: 0.28,
        fontSize: 11,
        color: COLORS.white,
        margin: 0,
      },
    );
    slide.addText(
      `Audit date ${data.auditDate ? new Date(data.auditDate).toLocaleDateString("en-GB") : "not recorded"}  •  Auditor ${data.auditor || "not recorded"}`,
      {
        x: 0.82,
        y: 6.55,
        w: 8,
        h: 0.2,
        fontSize: 7.5,
        color: "91A0BF",
        margin: 0,
      },
    );
  }

  // Report guide
  {
    const slide = addSlide();
    addHeader(pptx, slide, slideCount, "How to read this report", `${name} · audit flagging and reporting guide`, COLORS.cyan);
    const guides = [
      {
        title: "Data infrastructure",
        color: COLORS.navy,
        body: [
          "Physical assets: warranty, End of Support and End of Service Life.",
          "Virtual workloads: operating-system lifecycle and support.",
          "Flagged only where the agreed lifecycle rule is triggered.",
        ],
      },
      {
        title: "Network infrastructure",
        color: COLORS.cyan,
        body: [
          "Warranty and support lifecycle.",
          "Core, firewall and resilience dependencies.",
          "Management and firmware evidence.",
        ],
      },
      {
        title: "Client compute",
        color: COLORS.purple,
        body: [
          "Operating-system lifecycle and replacement priority.",
          "Quantities, ownership and managed-device coverage.",
          "Warranty context where supplied.",
        ],
      },
      {
        title: "Software",
        color: COLORS.purple,
        body: [
          "Inventory of systems, licences, suppliers and renewals.",
          "No automatic flagging unless an explicit issue is recorded.",
          "Use as the application portfolio baseline.",
        ],
      },
      {
        title: "Cyber controls",
        color: COLORS.orange,
        body: [
          "Control not installed or only partially implemented.",
          "Coverage, evidence, ownership and supplier context.",
          "Brilliant Basics identified separately.",
        ],
      },
    ];
    guides.forEach((guide, index) => {
      const x = 0.55 + (index % 3) * 4.12;
      const y = 1.45 + Math.floor(index / 3) * 2.55;
      addCard(pptx, slide, x, y, 3.9, 2.15, guide.title, guide.body, COLORS.white);
      slide.addShape(pptx.ShapeType.rect, {
        x,
        y,
        w: 3.9,
        h: 0.08,
        fill: { color: guide.color },
        line: { color: guide.color },
      });
    });
    addFooter(slide, "The report follows the same category structure and flagging approach as the Audit Builder.");
  }

  // Audit overview
  {
    const slide = addSlide();
    addHeader(pptx, slide, slideCount, "Audit overview", `${name} · imported audit scope and current risk position`, COLORS.pink);
    addMetric(pptx, slide, 0.55, 1.35, 2.9, "Assets tracked", totalAssets.toLocaleString("en-GB"), COLORS.navy);
    addMetric(pptx, slide, 3.65, 1.35, 2.9, "Flagged items", totalFlagged.toLocaleString("en-GB"), COLORS.pink);
    addMetric(pptx, slide, 6.75, 1.35, 2.9, "Audit categories", "5", COLORS.purple);
    addMetric(
      pptx,
      slide,
      9.85,
      1.35,
      2.9,
      "Known investment",
      data.assetInvestmentTotal === null ? "Not recorded" : money.format(data.assetInvestmentTotal),
      COLORS.orange,
    );
    CORE_CATEGORIES.forEach((slug, index) => {
      const summary = categorySummary(data, slug);
      const color = CATEGORY_COLOR[slug];
      const y = 2.85 + index * 0.72;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.55,
        y,
        w: 12.2,
        h: 0.55,
        rectRadius: 0.04,
        fill: { color: COLORS.white },
        line: { color: COLORS.line, width: 1 },
      });
      slide.addShape(pptx.ShapeType.rect, { x: 0.55, y, w: 0.09, h: 0.55, fill: { color }, line: { color } });
      slide.addText(summary.label, {
        x: 0.8,
        y: y + 0.17,
        w: 3.2,
        h: 0.18,
        fontSize: 8.5,
        bold: true,
        color: COLORS.navy,
        margin: 0,
      });
      slide.addText(`${summary.total.toLocaleString("en-GB")} item(s)`, {
        x: 5.6,
        y: y + 0.17,
        w: 1.5,
        h: 0.18,
        fontSize: 8,
        color: COLORS.slate,
        margin: 0,
      });
      slide.addText(`${summary.flagged.toLocaleString("en-GB")} flagged`, {
        x: 8.1,
        y: y + 0.17,
        w: 1.5,
        h: 0.18,
        fontSize: 8,
        bold: true,
        color: summary.flagged > 0 ? COLORS.pink : COLORS.green,
        margin: 0,
      });
      slide.addText(`${summary.total ? Math.round((summary.flagged / summary.total) * 100) : 0}% flag rate`, {
        x: 10.7,
        y: y + 0.17,
        w: 1.35,
        h: 0.18,
        fontSize: 8,
        color: COLORS.slate,
        align: "right",
        margin: 0,
      });
    });
    addFooter(
      slide,
      isMultiSite
        ? "Counts consolidate only the schools selected in the Multi-Site Reports workspace."
        : "Counts reflect the current selected client/site scope in the main app.",
    );
  }

  if (isMultiSite) {
    const slide = addSlide();
    addHeader(
      pptx,
      slide,
      slideCount,
      "School coverage",
      `${name} · schools included in this consolidated audit`,
      COLORS.cyan,
    );
    slide.addText(`${options.coveredSchools?.length ?? 0} schools covered`, {
      x: 0.62,
      y: 1.3,
      w: 4.2,
      h: 0.4,
      fontSize: 22,
      bold: true,
      color: COLORS.navy,
      margin: 0,
    });
    slide.addText("Asset and flagged-item totals are shown for each included school.", {
      x: 7.1,
      y: 1.42,
      w: 5.55,
      h: 0.25,
      fontSize: 9,
      color: COLORS.slate,
      align: "right",
      margin: 0,
    });
    options.coveredSchools?.forEach((school, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      const x = 0.62 + column * 4.02;
      const y = 1.95 + row * 0.42;
      slide.addShape(pptx.ShapeType.ellipse, {
        x,
        y: y + 0.06,
        w: 0.12,
        h: 0.12,
        fill: { color: [COLORS.cyan, COLORS.purple, COLORS.pink][column] },
        line: { color: [COLORS.cyan, COLORS.purple, COLORS.pink][column] },
      });
      slide.addText(school.name, {
        x: x + 0.23,
        y,
        w: 2.2,
        h: 0.25,
        fontSize: 7.5,
        bold: true,
        color: COLORS.navy,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(`${school.totalAssets.toLocaleString("en-GB")} assets · ${school.flaggedItems.toLocaleString("en-GB")} flagged`, {
        x: x + 2.5,
        y,
        w: 1.2,
        h: 0.25,
        fontSize: 7,
        color: school.flaggedItems > 0 ? COLORS.pink : COLORS.green,
        align: "right",
        margin: 0,
        fit: "shrink",
      });
    });
    addFooter(slide, "No unselected school data is included in this report.");
  }

  addBlankEditingSlide("Executive Summary", "Executive Summary", COLORS.navy);
  addBlankEditingSlide("CTO Overview", "CTO Overview", COLORS.purple);
  addBlankEditingSlide("DfE Alignment", "DfE Alignment", COLORS.orange);

  // High Level Information
  {
    const slide = addSlide();
    addHeader(pptx, slide, slideCount, "High Level Information", `${name} · organisation, audit and estate profile`, COLORS.purple);
    const facts = [
      ["Client / site", name],
      ["Audit date", data.auditDate ? new Date(data.auditDate).toLocaleDateString("en-GB") : "Not recorded"],
      ["Auditor", data.auditor || "Not recorded"],
      ["Assets tracked", totalAssets.toLocaleString("en-GB")],
      ["Flagged items", totalFlagged.toLocaleString("en-GB")],
      ["Known asset investment", data.assetInvestmentTotal === null ? "Not recorded" : money.format(data.assetInvestmentTotal)],
      ["Monthly running cost", money.format(data.monthlyRunningCost)],
      ["Active / planned projects", data.activeProjectCount.toLocaleString("en-GB")],
    ];
    facts.forEach(([label, value], index) => {
      const x = 0.55 + (index % 2) * 6.18;
      const y = 1.35 + Math.floor(index / 2) * 1.25;
      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y,
        w: 5.95,
        h: 0.95,
        rectRadius: 0.05,
        fill: { color: COLORS.white },
        line: { color: COLORS.line, width: 1 },
      });
      slide.addText(label, {
        x: x + 0.25,
        y: y + 0.2,
        w: 2.2,
        h: 0.16,
        fontSize: 7,
        bold: true,
        color: COLORS.slate,
        margin: 0,
      });
      slide.addText(value, {
        x: x + 2.45,
        y: y + 0.16,
        w: 3.1,
        h: 0.28,
        fontSize: 13,
        bold: true,
        color: COLORS.navy,
        align: "right",
        margin: 0,
        fit: "shrink",
      });
    });
    addFooter(slide, "High Level Information is derived from the selected main-app client or site scope.");
  }

  for (const slug of CORE_CATEGORIES) {
    const label = CATEGORY_LABEL[slug];
    const color = CATEGORY_COLOR[slug];
    const recordedSummary = categorySummary(data, slug);
    const allItems = allCoreItems.filter((item) => item.category === slug);
    const flaggedItems = flaggedCoreItems.filter((item) => item.category === slug);
    const suppliedStats = options.categoryStats?.find((item) => item.slug === slug);
    const summary =
      slug === "client-compute"
        ? {
            ...recordedSummary,
            total:
              suppliedStats?.clientComputeInsights?.total ??
              allItems.reduce((sum, item) => sum + quantityOf(item), 0),
            flagged: flaggedItems.reduce((sum, item) => sum + quantityOf(item), 0),
          }
        : recordedSummary;
    const warningCount = suppliedStats
      ? suppliedStats.warningCount
      : slug === "client-compute"
        ? allItems
            .filter((item) => item.warnings.length > 0)
            .reduce((sum, item) => sum + quantityOf(item), 0)
        : allItems.filter((item) => item.warnings.length > 0).length;
    const clientComputeItems = allItems.map((item) => ({
        deviceCategory: item.title,
        operatingSystem: item.osHypervisor ?? null,
        manufacturer: item.manufacturer ?? null,
        quantity: item.currentQuantity ?? null,
      }));
    const clientComputePlatformBreakdown = buildClientComputePlatformBreakdown(clientComputeItems);
    const rawClientComputeDeviceBreakdown = buildClientComputeBreakdown(clientComputeItems);
    const clientComputeDeviceBreakdown = {
      laptops: rawClientComputeDeviceBreakdown.laptops + rawClientComputeDeviceBreakdown.managedLaptops,
      desktops: rawClientComputeDeviceBreakdown.desktops,
      tablets: rawClientComputeDeviceBreakdown.tablets,
      ipads: rawClientComputeDeviceBreakdown.ipads,
      screens: rawClientComputeDeviceBreakdown.screens,
      chromebooks: rawClientComputeDeviceBreakdown.chromebooks,
      other: rawClientComputeDeviceBreakdown.unmanaged + rawClientComputeDeviceBreakdown.other,
    };
    const otherDeviceExamples = buildClientComputeOtherDeviceExamples(clientComputeItems);
    const groups =
      suppliedStats?.groups ??
      (slug === "data-infra"
        ? (() => {
            const insights = dataInfraInsights(allItems);
            return [
              { label: "Physical servers", count: insights.physicalServers },
              { label: "Virtual machines", count: insights.virtualMachines },
              { label: "SAN storage", count: insights.sanStorage },
              { label: "SAN switches", count: insights.sanSwitches },
            ];
          })()
        : slug === "client-compute"
        ? [
            { label: "Laptops", count: clientComputeDeviceBreakdown.laptops },
            { label: "Desktops", count: clientComputeDeviceBreakdown.desktops },
            { label: "Tablets", count: clientComputeDeviceBreakdown.tablets },
            { label: "iPads", count: clientComputeDeviceBreakdown.ipads },
            { label: "Screens", count: clientComputeDeviceBreakdown.screens },
            { label: "Chromebooks", count: clientComputeDeviceBreakdown.chromebooks },
            { label: "Other", count: clientComputeDeviceBreakdown.other },
          ]
        : slug === "cyber"
          ? groupCounts(allItems, cyberControlArea)
        : groupCounts(allItems, (item) => item.sourceSection || item.assetType || item.physicalVirtual || "Other"));
    const themes = suppliedStats?.themes ?? flagThemes(flaggedItems, slug === "client-compute");

    // Highlights
    {
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        `${label} — highlights`,
        `${name} · ${summary.total} audited · ${summary.flagged} flagged · ${warningCount} warnings`,
        color,
      );
      addMetric(pptx, slide, 0.55, 1.32, 2.75, "Items audited", summary.total.toLocaleString("en-GB"), color);
      addMetric(pptx, slide, 3.48, 1.32, 2.75, "Flagged", summary.flagged.toLocaleString("en-GB"), COLORS.pink);
      addMetric(pptx, slide, 6.41, 1.32, 2.75, "Warnings", warningCount.toLocaleString("en-GB"), COLORS.orange);
      addMetric(
        pptx,
        slide,
        9.34,
        1.32,
        3.41,
        "Flag rate",
        `${summary.total ? Math.round((summary.flagged / summary.total) * 100) : 0}%`,
        COLORS.navy,
      );
      addCard(
        pptx,
        slide,
        0.55,
        2.75,
        5.95,
        3.65,
        slug === "client-compute" ? "Device category breakdown" : "Inventory breakdown",
        groups.length ? groups.map((group) => `${group.label}: ${group.count}`) : ["No inventory rows recorded."],
        COLORS.white,
      );
      addCard(
        pptx,
        slide,
        6.8,
        2.75,
        5.95,
        3.65,
        "Flag themes",
        themes.length ? themes.map((theme) => `${theme.label}: ${theme.count}`) : ["No flagged themes currently recorded."],
        COLORS.white,
      );
      addFooter(
        slide,
        slug === "client-compute"
          ? `The ${summary.flagged} flagged figure represents recorded device quantities matching the agreed ${label} rules.`
          : `The ${summary.flagged} flagged figure represents unique records matching the agreed ${label} rules.`,
      );
    }

    if (slug === "data-infra") {
      const insights = isMultiSite && suppliedStats?.dataInfraInsights
        ? suppliedStats.dataInfraInsights
        : dataInfraInsights(allItems);
      const osRows = [
        { label: "Windows Server 2008", value: insights.operatingSystems["2008"], color: COLORS.red },
        { label: "Windows Server 2012", value: insights.operatingSystems["2012"], color: COLORS.orange },
        { label: "Windows Server 2016", value: insights.operatingSystems["2016"], color: COLORS.amber },
        { label: "Windows Server 2019", value: insights.operatingSystems["2019"], color: COLORS.purple },
        { label: "Windows Server 2022", value: insights.operatingSystems["2022"], color: COLORS.cyan },
        { label: "Windows Server 2025", value: insights.operatingSystems["2025"], color: COLORS.green },
        { label: "Other / not recorded", value: insights.operatingSystems.other, color: COLORS.slate },
      ];
      const maximumOsCount = Math.max(1, ...osRows.map((row) => row.value));
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        "Data Infrastructure — estate overview",
        `${name} · audited servers and virtual machines, operating systems and warranty position`,
        COLORS.navy,
      );
      addMetric(
        pptx,
        slide,
        0.55,
        1.3,
        3.75,
        "Servers and virtual machines audited",
        insights.totalServersAndVms.toLocaleString("en-GB"),
        COLORS.navy,
      );
      addMetric(
        pptx,
        slide,
        4.55,
        1.3,
        3.75,
        "Physical servers",
        insights.physicalServers.toLocaleString("en-GB"),
        COLORS.purple,
      );
      addMetric(
        pptx,
        slide,
        8.55,
        1.3,
        4.2,
        "Virtual machines",
        insights.virtualMachines.toLocaleString("en-GB"),
        COLORS.cyan,
      );
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.55,
        y: 2.65,
        w: 7.45,
        h: 3.9,
        rectRadius: 0.06,
        fill: { color: COLORS.white },
        line: { color: COLORS.line, width: 1 },
      });
      slide.addText("Operating system profile", {
        x: 0.8,
        y: 2.9,
        w: 3.8,
        h: 0.25,
        fontSize: 13,
        bold: true,
        color: COLORS.navy,
        margin: 0,
      });
      osRows.forEach((row, index) => {
        addHorizontalBar(pptx, slide, 0.8, 3.32 + index * 0.4, 6.95, row.label, row.value, maximumOsCount, row.color);
      });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 8.25,
        y: 2.65,
        w: 4.5,
        h: 3.9,
        rectRadius: 0.06,
        fill: { color: COLORS.white },
        line: { color: COLORS.line, width: 1 },
      });
      slide.addText("Warranty position", {
        x: 8.5,
        y: 2.9,
        w: 3.9,
        h: 0.25,
        fontSize: 13,
        bold: true,
        color: COLORS.navy,
        margin: 0,
      });
      addMiniMetric(
        pptx,
        slide,
        8.5,
        3.35,
        1.85,
        1.05,
        "Physical warranty expired",
        insights.warrantyExpired.toLocaleString("en-GB"),
        COLORS.red,
      );
      addMiniMetric(
        pptx,
        slide,
        10.55,
        3.35,
        1.95,
        1.05,
        "Physical warranty unknown",
        insights.warrantyUnknown.toLocaleString("en-GB"),
        COLORS.amber,
      );
      slide.addText("Other operating systems", {
        x: 8.5,
        y: 4.8,
        w: 3.9,
        h: 0.2,
        fontSize: 8,
        bold: true,
        color: COLORS.navy,
        margin: 0,
      });
      slide.addText(
        insights.otherOperatingSystems.length
          ? insights.otherOperatingSystems
              .slice(0, 6)
              .map((item) => `${item.label}: ${item.count.toLocaleString("en-GB")}`)
              .join("\n")
          : "No additional operating systems recorded.",
        {
          x: 8.5,
          y: 5.12,
          w: 3.9,
          h: 1.05,
          fontSize: 7.3,
          color: COLORS.slate,
          margin: 0,
          breakLine: false,
          fit: "shrink",
        },
      );
      addFooter(slide, "Operating-system quantities include physical servers and virtual machines; warranty figures apply only to physical servers.");

      const infrastructureLifecycleSlide = addSlide();
      addHeader(
        pptx,
        infrastructureLifecycleSlide,
        slideCount,
        "Data Infrastructure — 12-month lifecycle and SAN resilience",
        `${name} · physical servers, SAN storage and SAN switches`,
        COLORS.navy,
      );
      addMetric(
        pptx,
        infrastructureLifecycleSlide,
        0.55,
        1.3,
        2.85,
        "Physical servers",
        insights.physicalServers.toLocaleString("en-GB"),
        COLORS.purple,
      );
      addMetric(
        pptx,
        infrastructureLifecycleSlide,
        3.58,
        1.3,
        2.85,
        "SAN storage",
        insights.sanStorage.toLocaleString("en-GB"),
        COLORS.cyan,
      );
      addMetric(
        pptx,
        infrastructureLifecycleSlide,
        6.61,
        1.3,
        2.85,
        "SAN switches",
        insights.sanSwitches.toLocaleString("en-GB"),
        COLORS.navy,
      );
      addMetric(
        pptx,
        infrastructureLifecycleSlide,
        9.64,
        1.3,
        3.11,
        "SAN switch redundancy",
        insights.sanSwitchRedundancy === "present"
          ? "Redundant"
          : insights.sanSwitchRedundancy === "missing"
            ? "Single switch"
            : "No evidence",
        insights.sanSwitchRedundancy === "present"
          ? COLORS.green
          : insights.sanSwitchRedundancy === "missing"
            ? COLORS.red
            : COLORS.slate,
      );
      (
        [
          { title: "Physical server warranty", key: "physicalServers" },
          { title: "SAN storage warranty", key: "sanStorage" },
          { title: "SAN switch warranty", key: "sanSwitches" },
        ] as const
      ).forEach((section, index) => {
        const x = 0.55 + index * 4.12;
        const values = insights.lifecycle[section.key];
        infrastructureLifecycleSlide.addShape(pptx.ShapeType.roundRect, {
          x,
          y: 3.05,
          w: 3.85,
          h: 2.75,
          rectRadius: 0.06,
          fill: { color: COLORS.white },
          line: { color: COLORS.line, width: 1 },
        });
        infrastructureLifecycleSlide.addText(section.title, {
          x: x + 0.2,
          y: 3.3,
          w: 3.45,
          h: 0.3,
          fontSize: 13,
          bold: true,
          color: COLORS.navy,
          margin: 0,
          align: "center",
        });
        addMiniMetric(pptx, infrastructureLifecycleSlide, x + 0.2, 3.85, 1.02, 1.25, "Expired / unknown", values.red.toLocaleString("en-GB"), COLORS.red);
        addMiniMetric(pptx, infrastructureLifecycleSlide, x + 1.41, 3.85, 1.02, 1.25, "Next 12 months", values.amber.toLocaleString("en-GB"), COLORS.amber);
        addMiniMetric(pptx, infrastructureLifecycleSlide, x + 2.62, 3.85, 1.02, 1.25, "Later than 12 months", values.green.toLocaleString("en-GB"), COLORS.green);
      });
      addFooter(
        infrastructureLifecycleSlide,
        "Red = expired or unknown. Amber = warranty expiry within 12 months. Green = active warranty with expiry later than 12 months. A single SAN switch is flagged red for resilience.",
      );

      const lifecycleSlide = addSlide();
      addHeader(
        pptx,
        lifecycleSlide,
        slideCount,
        "Data Infrastructure — Windows Server lifecycle",
        `${name} · mainstream support, extended support and audit position`,
        COLORS.navy,
      );
      lifecycleSlide.addText(
        "Mainstream support maps to End of Support. Extended support maps to End of Service Life.",
        {
          x: 0.55,
          y: 1.22,
          w: 12.2,
          h: 0.25,
          fontSize: 9,
          bold: true,
          color: COLORS.navy,
          margin: 0,
        },
      );
      const lifecycleRows: PptxGenJS.TableRow[] = [
        ["Windows Server version", "Mainstream support ends", "Extended support ends", "Audit position"].map(
          (text) => ({
            text,
            options: {
              bold: true,
              color: COLORS.white,
              fill: { color: COLORS.navy },
              valign: "middle" as const,
            },
          }),
        ),
        ...WINDOWS_SERVER_LIFECYCLE_ROWS.map(([version, mainstream, extended, position, state]) => {
          const color = state === "red" ? COLORS.red : state === "amber" ? COLORS.amber : COLORS.green;
          const fill = state === "red" ? "FDECEC" : state === "amber" ? "FFF5E3" : "E8F8F1";
          return [
            { text: version, options: { bold: true, color: COLORS.navy, fill: { color: COLORS.white }, valign: "middle" as const } },
            { text: mainstream, options: { color: COLORS.navy, fill: { color: COLORS.white }, valign: "middle" as const } },
            { text: extended, options: { color: COLORS.navy, fill: { color: COLORS.white }, valign: "middle" as const } },
            { text: position, options: { bold: true, color, fill: { color: fill }, valign: "middle" as const, align: "center" as const } },
          ];
        }),
      ];
      lifecycleSlide.addTable(lifecycleRows, {
        x: 0.75,
        y: 1.72,
        w: 11.8,
        h: 4.95,
        border: { type: "solid", color: COLORS.line, pt: 0.6 },
        fill: { color: COLORS.white },
        color: COLORS.navy,
        fontFace: "Aptos",
        fontSize: 9,
        margin: 0.08,
        rowH: 0.54,
        colW: [3.7, 2.65, 2.65, 2.8],
        valign: "middle",
      });
      addFooter(
        lifecycleSlide,
        "Some audits record the following calendar day as the first unsupported day; this one-day convention does not change the audit position.",
      );
    }

    if (slug === "client-compute") {
      const insights = suppliedStats?.clientComputeInsights ?? clientComputeInsights(allItems);
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        "Client Compute — device overview",
        `${name} · audited device quantities, device types and Windows 10 exposure`,
        COLORS.purple,
      );
      addMetric(
        pptx,
        slide,
        0.55,
        1.3,
        2.65,
        "Client compute devices",
        insights.total.toLocaleString("en-GB"),
        COLORS.purple,
      );
      const deviceTiles = [
        ["Laptops", insights.laptops, COLORS.navy],
        ["Desktops", insights.desktops, COLORS.cyan],
        ["Tablets", insights.tablets, COLORS.orange],
        ["iPads", insights.ipads, COLORS.pink],
        ["Chromebooks", insights.chromebooks, COLORS.green],
      ] as const;
      deviceTiles.forEach(([deviceLabel, value, deviceColor], index) => {
        addMiniMetric(
          pptx,
          slide,
          3.45 + index * 1.86,
          1.3,
          1.68,
          1.05,
          deviceLabel,
          value.toLocaleString("en-GB"),
          deviceColor,
        );
      });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.55,
        y: 2.72,
        w: 12.2,
        h: 3.82,
        rectRadius: 0.06,
        fill: { color: COLORS.white },
        line: { color: COLORS.line, width: 1 },
      });
      slide.addText("Lifecycle focus", {
        x: 0.85,
        y: 3.02,
        w: 3.5,
        h: 0.25,
        fontSize: 14,
        bold: true,
        color: COLORS.navy,
        margin: 0,
      });
      addMetric(
        pptx,
        slide,
        0.85,
        3.55,
        3.55,
        "Windows 10 devices",
        insights.windows10.toLocaleString("en-GB"),
        COLORS.amber,
      );
      addMetric(
        pptx,
        slide,
        4.87,
        3.55,
        3.55,
        "Warranty expired",
        insights.warrantyExpired.toLocaleString("en-GB"),
        COLORS.orange,
      );
      addMetric(
        pptx,
        slide,
        8.89,
        3.55,
        3.55,
        "Warranty unknown",
        insights.warrantyUnknown.toLocaleString("en-GB"),
        COLORS.amber,
      );
      slide.addText(
        "Windows 10 is shown separately because the platform requires a planned move to a supported operating-system standard. Warranty figures use recorded quantities and should be validated where status is unknown.",
        {
          x: 0.85,
          y: 5.08,
          w: 11.55,
          h: 0.62,
          fontSize: 9.2,
          color: COLORS.slate,
          margin: 0,
          fit: "shrink",
        },
      );
      addFooter(slide, "Device counts use source quantities; blank or invalid quantities count as one audited device.");
    }

    if (slug === "network") {
      const calculatedInsights = networkCounts(allItems);
      const insights = isMultiSite && suppliedStats
        ? {
            coreSwitches: suppliedStats.networkCoreSwitches,
            firewalls: suppliedStats.networkFirewalls,
            coreRedundancy: suppliedStats.networkCoreSwitches >= 2
              ? "present"
              : suppliedStats.networkCoreSwitches === 1
                ? "missing"
                : "unknown",
            firewallRedundancy: suppliedStats.networkFirewalls >= 2
              ? "present"
              : suppliedStats.networkFirewalls === 1
                ? "missing"
                : "unknown",
          } satisfies ReturnType<typeof networkCounts>
        : calculatedInsights;
      const manufacturerProfile = isMultiSite && suppliedStats
        ? {
            manufacturers: suppliedStats.networkManufacturers,
            mixed: suppliedStats.networkManufacturers.length > 1,
          }
        : buildNetworkManufacturerProfile(allItems);
      const wifiProfile = isMultiSite && suppliedStats
        ? suppliedStats.networkWifiProfile
        : buildNetworkWifiProfile(allItems);
      const ubiquitiProfile = isMultiSite && suppliedStats
        ? suppliedStats.ubiquitiUnifiProfile
        : buildUbiquitiUnifiProfile(allItems);
      const hpeArubaProfile = isMultiSite && suppliedStats
        ? suppliedStats.hpeArubaProfile
        : buildSupportedNetworkVendorProfile(allItems, "HPE Aruba");
      const ruckusProfile = isMultiSite && suppliedStats
        ? suppliedStats.ruckusProfile
        : buildSupportedNetworkVendorProfile(allItems, "Ruckus");
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        "Network Infrastructure — resilience overview",
        `${name} · core switching, firewall quantities and inferred redundancy`,
        COLORS.cyan,
      );
      addMetric(
        pptx,
        slide,
        0.55,
        1.3,
        3.75,
        "Core switches",
        insights.coreSwitches.toLocaleString("en-GB"),
        COLORS.navy,
      );
      addMetric(
        pptx,
        slide,
        4.55,
        1.3,
        3.75,
        "Firewalls",
        insights.firewalls.toLocaleString("en-GB"),
        COLORS.cyan,
      );
      addMetric(
        pptx,
        slide,
        8.55,
        1.3,
        4.2,
        "Manufacturers tracked",
        manufacturerProfile.manufacturers.length.toLocaleString("en-GB"),
        manufacturerProfile.mixed ? COLORS.red : COLORS.green,
      );

      if (isMultiSite) {
        const schools = options.coveredSchools ?? [];
        const rowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
        const cardHeight = Math.min(0.47, 4.55 / rowsPerColumn);
        const top = 2.55;
        schools.forEach((school, index) => {
          const column = Math.floor(index / rowsPerColumn);
          const row = index % rowsPerColumn;
          const x = 0.55 + column * 4.12;
          const y = top + row * cardHeight;
          const schoolSummary = suppliedStats?.schoolSummaries.find(
            (summaryItem) => summaryItem.schoolName === school.name,
          );
          const schoolInsights = schoolSummary
            ? {
                coreSwitches: schoolSummary.networkCoreSwitches,
                firewalls: schoolSummary.networkFirewalls,
                coreRedundancy: schoolSummary.networkCoreSwitches >= 2
                  ? "present"
                  : schoolSummary.networkCoreSwitches === 1
                    ? "missing"
                    : "unknown",
                firewallRedundancy: schoolSummary.networkFirewalls >= 2
                  ? "present"
                  : schoolSummary.networkFirewalls === 1
                    ? "missing"
                    : "unknown",
              } satisfies ReturnType<typeof networkCounts>
            : networkCounts(allItems.filter((item) => item.schoolName === school.name));
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w: 3.9,
            h: Math.max(0.38, cardHeight - 0.04),
            rectRadius: 0.025,
            fill: { color: COLORS.white },
            line: { color: COLORS.line, width: 0.7 },
          });
          slide.addText(school.name, {
            x: x + 0.12,
            y: y + 0.11,
            w: 1.42,
            h: 0.12,
            fontSize: 6.1,
            bold: true,
            color: COLORS.navy,
            margin: 0,
            fit: "shrink",
          });
          addStatusPill(
            pptx,
            slide,
            x + 1.62,
            y + 0.065,
            1.02,
            schoolInsights.coreRedundancy,
            `Core ${schoolInsights.coreSwitches}`,
          );
          addStatusPill(
            pptx,
            slide,
            x + 2.72,
            y + 0.065,
            1.02,
            schoolInsights.firewallRedundancy,
            `FW ${schoolInsights.firewalls}`,
          );
        });
        addFooter(
          slide,
          "Redundancy is inferred from audited quantity: 2+ assets = present, 1 = no redundancy, 0 = absent evidence and shown grey as a flagged attention item. 'Not announced' support/service life is positive: the vendor has not announced an end date.",
        );

        const manufacturerSlide = addSlide();
        addHeader(
          pptx,
          manufacturerSlide,
          slideCount,
          "Network Infrastructure — manufacturers by site",
          `${name} · core switches, edge switches and Wi-Fi access points; firewalls excluded`,
          COLORS.cyan,
        );
        addMetric(
          pptx,
          manufacturerSlide,
          0.55,
          1.25,
          3.75,
          "Portfolio manufacturers",
          manufacturerProfile.manufacturers.length.toLocaleString("en-GB"),
          manufacturerProfile.mixed ? COLORS.red : COLORS.green,
        );
        addMetric(
          pptx,
          manufacturerSlide,
          4.55,
          1.25,
          3.75,
          "Portfolio status",
          manufacturerProfile.mixed ? "Mixed" : manufacturerProfile.manufacturers.length === 1 ? "Consistent" : "Unknown",
          manufacturerProfile.mixed ? COLORS.red : manufacturerProfile.manufacturers.length === 1 ? COLORS.green : COLORS.slate,
        );
        const mixedSchoolCount = suppliedStats?.schoolSummaries.filter(
          (schoolSummary) => schoolSummary.networkManufacturers.length > 1,
        ).length ?? 0;
        addMetric(
          pptx,
          manufacturerSlide,
          8.55,
          1.25,
          4.2,
          "Sites with mixed manufacturers",
          mixedSchoolCount.toLocaleString("en-GB"),
          mixedSchoolCount > 0 ? COLORS.red : COLORS.green,
        );
        const manufacturerRowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
        const manufacturerCardHeight = Math.min(0.42, 4.35 / manufacturerRowsPerColumn);
        schools.forEach((school, index) => {
          const column = Math.floor(index / manufacturerRowsPerColumn);
          const row = index % manufacturerRowsPerColumn;
          const x = 0.55 + column * 4.12;
          const y = 2.65 + row * manufacturerCardHeight;
          const schoolManufacturers =
            suppliedStats?.schoolSummaries.find(
              (schoolSummary) => schoolSummary.schoolName === school.name,
            )?.networkManufacturers ?? [];
          const mixed = schoolManufacturers.length > 1;
          manufacturerSlide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w: 3.9,
            h: Math.max(0.34, manufacturerCardHeight - 0.035),
            rectRadius: 0.025,
            fill: { color: COLORS.white },
            line: { color: mixed ? COLORS.red : COLORS.line, width: mixed ? 1 : 0.7 },
          });
          manufacturerSlide.addText(school.name, {
            x: x + 0.12,
            y: y + 0.1,
            w: 1.48,
            h: 0.12,
            fontSize: 5.8,
            bold: true,
            color: COLORS.navy,
            margin: 0,
            fit: "shrink",
          });
          manufacturerSlide.addText(
            schoolManufacturers.length ? schoolManufacturers.join(" / ") : "Not recorded",
            {
              x: x + 1.68,
              y: y + 0.1,
              w: 2.05,
              h: 0.12,
              fontSize: 5.6,
              bold: mixed,
              color: mixed ? COLORS.red : schoolManufacturers.length ? COLORS.green : COLORS.slate,
              align: "right",
              margin: 0,
              fit: "shrink",
            },
          );
        });
        addFooter(
          manufacturerSlide,
          `Portfolio profile: ${manufacturerProfile.manufacturers.length ? manufacturerProfile.manufacturers.join(", ") : "no known manufacturers recorded"}. Mixed status compares all known core, edge and Wi-Fi manufacturers.`,
        );
      } else {
        const resilienceCards = [
          {
            title: "Core switch redundancy",
            count: insights.coreSwitches,
            state: insights.coreRedundancy,
            detail:
              insights.coreSwitches >= 2
                ? "At least two core switches were audited."
                : insights.coreSwitches === 1
                  ? "A single core switch was audited."
                  : "No core switch was recorded.",
          },
          {
            title: "Firewall redundancy",
            count: insights.firewalls,
            state: insights.firewallRedundancy,
            detail:
              insights.firewalls >= 2
                ? "At least two firewalls were audited."
                : insights.firewalls === 1
                  ? "A single firewall was audited."
                  : "No firewall was recorded.",
          },
        ];
        resilienceCards.forEach((card, index) => {
          const x = 0.75 + index * 6.15;
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 2.85,
            w: 5.7,
            h: 2.95,
            rectRadius: 0.07,
            fill: { color: COLORS.white },
            line: { color: COLORS.line, width: 1 },
          });
          slide.addText(card.title, {
            x: x + 0.32,
            y: 3.2,
            w: 3.45,
            h: 0.28,
            fontSize: 15,
            bold: true,
            color: COLORS.navy,
            margin: 0,
          });
          addStatusPill(pptx, slide, x + 3.9, 3.15, 1.42, card.state);
          slide.addText(card.count.toLocaleString("en-GB"), {
            x: x + 0.32,
            y: 3.85,
            w: 1.2,
            h: 0.55,
            fontSize: 30,
            bold: true,
            color: INSIGHT_STATE_STYLE[card.state].color,
            margin: 0,
          });
          slide.addText(card.detail, {
            x: x + 1.65,
            y: 3.98,
            w: 3.65,
            h: 0.38,
            fontSize: 9.2,
            color: COLORS.slate,
            margin: 0,
            fit: "shrink",
          });
          slide.addText(
            "Quantity indicates potential resilience only. Validate physical topology, clustering, licensing and tested failover.",
            {
              x: x + 0.32,
              y: 4.78,
              w: 5.05,
              h: 0.45,
              fontSize: 8,
              color: COLORS.slate,
              italic: true,
              margin: 0,
              fit: "shrink",
            },
          );
        });
        slide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: 6.05,
          w: 11.85,
          h: 0.62,
          rectRadius: 0.04,
          fill: { color: manufacturerProfile.mixed ? "FDECEC" : "E8F8F1" },
          line: { color: manufacturerProfile.mixed ? COLORS.red : COLORS.green, width: 1 },
        });
        slide.addText(
          `Core / edge / Wi-Fi manufacturers: ${
            manufacturerProfile.manufacturers.length
              ? manufacturerProfile.manufacturers.join(", ")
              : "Not recorded"
          }`,
          {
            x: 1,
            y: 6.25,
            w: 11.35,
            h: 0.16,
            fontSize: 8,
            bold: true,
            color: manufacturerProfile.mixed ? COLORS.red : manufacturerProfile.manufacturers.length ? COLORS.green : COLORS.slate,
            margin: 0,
            fit: "shrink",
          },
        );
        addFooter(slide, "Redundancy is inferred from audited quantities. 'Not announced' support/service life is positive because the vendor has not announced when support will cease.");
      }

      const wifiSlide = addSlide();
      addHeader(
        pptx,
        wifiSlide,
        slideCount,
        "Network Infrastructure — Wi-Fi standards",
        `${name} · audited access points by Wi-Fi generation`,
        COLORS.cyan,
      );
      if (isMultiSite) {
        const schools = options.coveredSchools ?? [];
        const sitesWithWifi5 = suppliedStats
          ? suppliedStats.schoolSummaries.filter(
              (schoolSummary) => schoolSummary.networkWifiProfile.hasWifi5,
            ).length
          : schools.filter((school) =>
              buildNetworkWifiProfile(
                allItems.filter((item) => item.schoolName === school.name),
              ).hasWifi5,
            ).length;
        const metricWidth = 2.85;
        [
          { label: "Wi-Fi 5 APs", value: wifiProfile.wifi5, color: wifiProfile.hasWifi5 ? COLORS.red : COLORS.green },
          { label: "Sites needing attention", value: sitesWithWifi5, color: sitesWithWifi5 > 0 ? COLORS.red : COLORS.green },
          { label: "Wi-Fi 6 / 6E APs", value: wifiProfile.wifi6, color: COLORS.cyan },
          { label: "Wi-Fi 7 APs", value: wifiProfile.wifi7, color: COLORS.purple },
        ].forEach((metric, index) => {
          addMetric(
            pptx,
            wifiSlide,
            0.55 + index * 3.1,
            1.25,
            metricWidth,
            metric.label,
            metric.value.toLocaleString("en-GB"),
            metric.color,
          );
        });
        const rowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
        const cardHeight = Math.min(0.42, 4.35 / rowsPerColumn);
        schools.forEach((school, index) => {
          const column = Math.floor(index / rowsPerColumn);
          const row = index % rowsPerColumn;
          const x = 0.55 + column * 4.12;
          const y = 2.65 + row * cardHeight;
          const schoolProfile =
            suppliedStats?.schoolSummaries.find(
              (schoolSummary) => schoolSummary.schoolName === school.name,
            )?.networkWifiProfile ??
            buildNetworkWifiProfile(allItems.filter((item) => item.schoolName === school.name));
          wifiSlide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w: 3.9,
            h: Math.max(0.34, cardHeight - 0.035),
            rectRadius: 0.025,
            fill: { color: COLORS.white },
            line: { color: schoolProfile.hasWifi5 ? COLORS.red : COLORS.line, width: schoolProfile.hasWifi5 ? 1 : 0.7 },
          });
          wifiSlide.addText(school.name, {
            x: x + 0.12,
            y: y + 0.1,
            w: 1.48,
            h: 0.12,
            fontSize: 5.8,
            bold: true,
            color: COLORS.navy,
            margin: 0,
            fit: "shrink",
          });
          wifiSlide.addText(
            schoolProfile.total > 0
              ? `5: ${schoolProfile.wifi5}  |  6: ${schoolProfile.wifi6}  |  7: ${schoolProfile.wifi7}  |  ?: ${schoolProfile.unknown + schoolProfile.other}`
              : "No Wi-Fi APs recorded",
            {
              x: x + 1.68,
              y: y + 0.1,
              w: 2.05,
              h: 0.12,
              fontSize: 5.6,
              bold: schoolProfile.hasWifi5,
              color: schoolProfile.hasWifi5 ? COLORS.red : schoolProfile.total > 0 ? COLORS.green : COLORS.slate,
              align: "right",
              margin: 0,
              fit: "shrink",
            },
          );
        });
        addFooter(
          wifiSlide,
          `Wi-Fi 5 is flagged for lifecycle attention. Counts use audited quantities. Unknown or unrecognised standards: ${(wifiProfile.unknown + wifiProfile.other).toLocaleString("en-GB")}.`,
        );
      } else {
        [
          { label: "Wi-Fi 5", value: wifiProfile.wifi5, color: wifiProfile.hasWifi5 ? COLORS.red : COLORS.green, detail: "Needs attention where present" },
          { label: "Wi-Fi 6 / 6E", value: wifiProfile.wifi6, color: COLORS.cyan, detail: "Current mainstream generation" },
          { label: "Wi-Fi 7", value: wifiProfile.wifi7, color: COLORS.purple, detail: "Latest generation recorded" },
        ].forEach((metric, index) => {
          const x = 0.65 + index * 4.15;
          wifiSlide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 1.45,
            w: 3.85,
            h: 2.45,
            rectRadius: 0.07,
            fill: { color: COLORS.white },
            line: { color: metric.color, width: 1.2 },
          });
          wifiSlide.addText(metric.label, {
            x: x + 0.3,
            y: 1.82,
            w: 3.25,
            h: 0.3,
            fontSize: 16,
            bold: true,
            color: COLORS.navy,
            align: "center",
            margin: 0,
          });
          wifiSlide.addText(metric.value.toLocaleString("en-GB"), {
            x: x + 0.3,
            y: 2.35,
            w: 3.25,
            h: 0.62,
            fontSize: 34,
            bold: true,
            color: metric.color,
            align: "center",
            margin: 0,
          });
          wifiSlide.addText(metric.detail, {
            x: x + 0.3,
            y: 3.25,
            w: 3.25,
            h: 0.24,
            fontSize: 8.5,
            color: COLORS.slate,
            align: "center",
            margin: 0,
          });
        });
        wifiSlide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: 4.45,
          w: 11.85,
          h: 1.35,
          rectRadius: 0.05,
          fill: { color: wifiProfile.hasWifi5 ? "FDECEC" : wifiProfile.total > 0 ? "E8F8F1" : "F1F5F9" },
          line: { color: wifiProfile.hasWifi5 ? COLORS.red : wifiProfile.total > 0 ? COLORS.green : COLORS.slate, width: 1 },
        });
        wifiSlide.addText(
          wifiProfile.hasWifi5
            ? "Attention required: Wi-Fi 5 access points are present and should be included in the wireless lifecycle plan."
            : wifiProfile.total > 0
              ? "No Wi-Fi 5 access points were identified in the audited inventory."
              : "No Wi-Fi access points were recorded in the audited inventory.",
          {
            x: 1.05,
            y: 4.82,
            w: 11.25,
            h: 0.3,
            fontSize: 13,
            bold: true,
            color: wifiProfile.hasWifi5 ? COLORS.red : wifiProfile.total > 0 ? COLORS.green : COLORS.slate,
            align: "center",
            margin: 0,
            fit: "shrink",
          },
        );
        wifiSlide.addText(
          `Unknown or unrecognised standards: ${(wifiProfile.unknown + wifiProfile.other).toLocaleString("en-GB")}. Counts use audited access-point quantities.`,
          {
            x: 1.05,
            y: 5.35,
            w: 11.25,
            h: 0.2,
            fontSize: 8.5,
            color: COLORS.slate,
            align: "center",
            margin: 0,
          },
        );
        addFooter(wifiSlide, "Wi-Fi 6E is grouped with Wi-Fi 6. Wi-Fi 5 is reported as an attention item rather than as installed/current.");
      }

      if (ubiquitiProfile.total > 0) {
        const ubiquitiSlide = addSlide();
        addHeader(
          pptx,
          ubiquitiSlide,
          slideCount,
          "Network Infrastructure — Ubiquiti / UniFi estate",
          `${name} · low-cost replacement model and recorded warranty position`,
          COLORS.cyan,
        );
        [
          { label: "Total assets", value: ubiquitiProfile.total, color: COLORS.navy },
          { label: "Core switches", value: ubiquitiProfile.coreSwitches, color: COLORS.purple },
          { label: "Edge switches", value: ubiquitiProfile.edgeSwitches, color: COLORS.cyan },
          { label: "Wi-Fi access points", value: ubiquitiProfile.wifiAccessPoints, color: COLORS.pink },
        ].forEach((metric, index) => {
          addMetric(
            pptx,
            ubiquitiSlide,
            0.55 + index * 3.1,
            1.22,
            2.85,
            metric.label,
            metric.value.toLocaleString("en-GB"),
            metric.color,
          );
        });
        if (isMultiSite) {
          ubiquitiSlide.addText(
            `Warranty position — expired: ${ubiquitiProfile.warrantyExpired.toLocaleString("en-GB")}  |  limited: ${ubiquitiProfile.warrantyLimited.toLocaleString("en-GB")}  |  unknown: ${ubiquitiProfile.warrantyUnknown.toLocaleString("en-GB")}`,
            {
              x: 0.75,
              y: 2.42,
              w: 11.85,
              h: 0.28,
              fontSize: 11,
              bold: true,
              color: COLORS.navy,
              align: "center",
              margin: 0,
            },
          );
          const schools = (options.coveredSchools ?? []).filter((school) => {
            const profile =
              suppliedStats?.schoolSummaries.find(
                (schoolSummary) => schoolSummary.schoolName === school.name,
              )?.ubiquitiUnifiProfile ??
              buildUbiquitiUnifiProfile(allItems.filter((item) => item.schoolName === school.name));
            return (profile?.total ?? 0) > 0;
          });
          const rowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
          const cardHeight = Math.min(0.5, 3.55 / rowsPerColumn);
          schools.forEach((school, index) => {
            const column = Math.floor(index / rowsPerColumn);
            const row = index % rowsPerColumn;
            const x = 0.55 + column * 4.12;
            const y = 2.92 + row * cardHeight;
            const profile = suppliedStats?.schoolSummaries.find(
              (schoolSummary) => schoolSummary.schoolName === school.name,
            )?.ubiquitiUnifiProfile ??
              buildUbiquitiUnifiProfile(allItems.filter((item) => item.schoolName === school.name));
            ubiquitiSlide.addShape(pptx.ShapeType.roundRect, {
              x,
              y,
              w: 3.9,
              h: Math.max(0.41, cardHeight - 0.04),
              rectRadius: 0.025,
              fill: { color: COLORS.white },
              line: { color: COLORS.line, width: 0.7 },
            });
            ubiquitiSlide.addText(school.name, {
              x: x + 0.12,
              y: y + 0.08,
              w: 1.35,
              h: 0.12,
              fontSize: 5.8,
              bold: true,
              color: COLORS.navy,
              margin: 0,
              fit: "shrink",
            });
            ubiquitiSlide.addText(
              `C ${profile.coreSwitches} · E ${profile.edgeSwitches} · Wi-Fi ${profile.wifiAccessPoints}`,
              {
                x: x + 1.52,
                y: y + 0.08,
                w: 2.2,
                h: 0.12,
                fontSize: 5.6,
                bold: true,
                color: COLORS.cyan,
                align: "right",
                margin: 0,
              },
            );
            ubiquitiSlide.addText(
              `Expired ${profile.warrantyExpired} · Limited ${profile.warrantyLimited} · Unknown ${profile.warrantyUnknown}`,
              {
                x: x + 0.12,
                y: y + 0.25,
                w: 3.6,
                h: 0.11,
                fontSize: 5.2,
                color: COLORS.slate,
                align: "right",
                margin: 0,
                fit: "shrink",
              },
            );
          });
        } else {
          [
            { label: "Expired warranty", value: ubiquitiProfile.warrantyExpired },
            { label: "Limited warranty", value: ubiquitiProfile.warrantyLimited },
            { label: "Unknown warranty", value: ubiquitiProfile.warrantyUnknown },
          ].forEach((metric, index) => {
            const x = 0.75 + index * 4.05;
            ubiquitiSlide.addShape(pptx.ShapeType.roundRect, {
              x,
              y: 3,
              w: 3.65,
              h: 1.35,
              rectRadius: 0.05,
              fill: { color: "F8FAFC" },
              line: { color: COLORS.line, width: 0.8 },
            });
            ubiquitiSlide.addText(metric.label, {
              x: x + 0.2,
              y: 3.25,
              w: 3.25,
              h: 0.2,
              fontSize: 11,
              bold: true,
              color: COLORS.navy,
              align: "center",
              margin: 0,
            });
            ubiquitiSlide.addText(metric.value.toLocaleString("en-GB"), {
              x: x + 0.2,
              y: 3.66,
              w: 3.25,
              h: 0.35,
              fontSize: 23,
              bold: true,
              color: COLORS.slate,
              align: "center",
              margin: 0,
            });
          });
        }
        ubiquitiSlide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: isMultiSite ? 6.15 : 4.85,
          w: 11.85,
          h: isMultiSite ? 0.55 : 1,
          rectRadius: 0.04,
          fill: { color: "E8F8F1" },
          line: { color: COLORS.green, width: 1 },
        });
        ubiquitiSlide.addText(
          "Expired, limited or unknown warranty is not treated as a material concern for Ubiquiti / UniFi equipment because individual devices are comparatively inexpensive to replace.",
          {
            x: 1,
            y: isMultiSite ? 6.31 : 5.17,
            w: 11.35,
            h: isMultiSite ? 0.18 : 0.35,
            fontSize: isMultiSite ? 7.5 : 10,
            bold: true,
            color: COLORS.green,
            align: "center",
            margin: 0,
            fit: "shrink",
          },
        );
        addFooter(ubiquitiSlide, "Comment: this exception does not apply to HPE Aruba or Ruckus, where Active or Limited/Lifetime cover is accepted as the baseline. Maintain sensible Ubiquiti/UniFi spares and a documented replacement approach.");
      }

      for (const vendorProfile of [hpeArubaProfile, ruckusProfile]) {
        if (vendorProfile.total === 0) continue;
        const acceptedWarrantyCount = vendorProfile.warrantyActive + vendorProfile.warrantyLimited;
        const vendorStatusColor =
          vendorProfile.warrantyExpired > 0
            ? COLORS.red
            : vendorProfile.warrantyUnknown > 0
              ? COLORS.amber
              : COLORS.green;
        const vendorSlide = addSlide();
        addHeader(
          pptx,
          vendorSlide,
          slideCount,
          `Network Infrastructure — ${vendorProfile.vendor} estate`,
          `${name} · higher-value infrastructure and minimum warranty baseline`,
          COLORS.cyan,
        );
        [
          { label: "Total assets", value: vendorProfile.total, color: COLORS.navy },
          { label: "Core switches", value: vendorProfile.coreSwitches, color: COLORS.purple },
          { label: "Edge switches", value: vendorProfile.edgeSwitches, color: COLORS.cyan },
          { label: "Wi-Fi access points", value: vendorProfile.wifiAccessPoints, color: COLORS.pink },
        ].forEach((metric, index) => {
          addMetric(
            pptx,
            vendorSlide,
            0.55 + index * 3.1,
            1.22,
            2.85,
            metric.label,
            metric.value.toLocaleString("en-GB"),
            metric.color,
          );
        });
        if (isMultiSite) {
          vendorSlide.addText(
            `Warranty position — expired: ${vendorProfile.warrantyExpired.toLocaleString("en-GB")}  |  Active/Lifetime accepted: ${acceptedWarrantyCount.toLocaleString("en-GB")}  |  unknown: ${vendorProfile.warrantyUnknown.toLocaleString("en-GB")}`,
            {
              x: 0.75,
              y: 2.42,
              w: 11.85,
              h: 0.28,
              fontSize: 10.5,
              bold: true,
              color: vendorStatusColor,
              align: "center",
              margin: 0,
              fit: "shrink",
            },
          );
          const profileKey = vendorProfile.vendor === "HPE Aruba" ? "hpeArubaProfile" : "ruckusProfile";
          const schools = (options.coveredSchools ?? []).filter((school) => {
            const profile =
              suppliedStats?.schoolSummaries.find(
                (schoolSummary) => schoolSummary.schoolName === school.name,
              )?.[profileKey] ??
              buildSupportedNetworkVendorProfile(
                allItems.filter((item) => item.schoolName === school.name),
                vendorProfile.vendor,
              );
            return (profile?.total ?? 0) > 0;
          });
          const rowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
          const cardHeight = Math.min(0.5, 3.55 / rowsPerColumn);
          schools.forEach((school, index) => {
            const column = Math.floor(index / rowsPerColumn);
            const row = index % rowsPerColumn;
            const x = 0.55 + column * 4.12;
            const y = 2.92 + row * cardHeight;
            const profile = suppliedStats?.schoolSummaries.find(
              (schoolSummary) => schoolSummary.schoolName === school.name,
            )?.[profileKey] ??
              buildSupportedNetworkVendorProfile(
                allItems.filter((item) => item.schoolName === school.name),
                vendorProfile.vendor,
              );
            vendorSlide.addShape(pptx.ShapeType.roundRect, {
              x,
              y,
              w: 3.9,
              h: Math.max(0.41, cardHeight - 0.04),
              rectRadius: 0.025,
              fill: { color: COLORS.white },
              line: { color: profile.warrantyExpired > 0 ? COLORS.red : COLORS.line, width: profile.warrantyExpired > 0 ? 1 : 0.7 },
            });
            vendorSlide.addText(school.name, {
              x: x + 0.12,
              y: y + 0.08,
              w: 1.35,
              h: 0.12,
              fontSize: 5.8,
              bold: true,
              color: COLORS.navy,
              margin: 0,
              fit: "shrink",
            });
            vendorSlide.addText(
              `C ${profile.coreSwitches} · E ${profile.edgeSwitches} · Wi-Fi ${profile.wifiAccessPoints}`,
              {
                x: x + 1.52,
                y: y + 0.08,
                w: 2.2,
                h: 0.12,
                fontSize: 5.6,
                bold: true,
                color: COLORS.cyan,
                align: "right",
                margin: 0,
              },
            );
            vendorSlide.addText(
              `Expired ${profile.warrantyExpired} · Active/Lifetime ${profile.warrantyActive + profile.warrantyLimited} · Unknown ${profile.warrantyUnknown}`,
              {
                x: x + 0.12,
                y: y + 0.25,
                w: 3.6,
                h: 0.11,
                fontSize: 5.2,
                color: profile.warrantyExpired > 0 ? COLORS.red : COLORS.slate,
                bold: profile.warrantyExpired > 0,
                align: "right",
                margin: 0,
                fit: "shrink",
              },
            );
          });
        } else {
          [
            { label: "Expired", value: vendorProfile.warrantyExpired, color: vendorProfile.warrantyExpired > 0 ? COLORS.red : COLORS.green },
            { label: "Active / Lifetime", value: acceptedWarrantyCount, color: COLORS.green },
            { label: "Unknown", value: vendorProfile.warrantyUnknown, color: vendorProfile.warrantyUnknown > 0 ? COLORS.amber : COLORS.slate },
          ].forEach((metric, index) => {
            const x = 0.75 + index * 4.05;
            vendorSlide.addShape(pptx.ShapeType.roundRect, {
              x,
              y: 3,
              w: 3.65,
              h: 1.35,
              rectRadius: 0.05,
              fill: { color: "F8FAFC" },
              line: { color: metric.color, width: 1 },
            });
            vendorSlide.addText(metric.label, {
              x: x + 0.2,
              y: 3.25,
              w: 3.25,
              h: 0.2,
              fontSize: 11,
              bold: true,
              color: COLORS.navy,
              align: "center",
              margin: 0,
            });
            vendorSlide.addText(metric.value.toLocaleString("en-GB"), {
              x: x + 0.2,
              y: 3.66,
              w: 3.25,
              h: 0.35,
              fontSize: 23,
              bold: true,
              color: metric.color,
              align: "center",
              margin: 0,
            });
          });
        }
        vendorSlide.addShape(pptx.ShapeType.roundRect, {
          x: 0.75,
          y: isMultiSite ? 6.15 : 4.85,
          w: 11.85,
          h: isMultiSite ? 0.55 : 1,
          rectRadius: 0.04,
          fill: { color: vendorProfile.warrantyExpired > 0 ? "FDECEC" : vendorProfile.warrantyUnknown > 0 ? "FFF7E6" : "E8F8F1" },
          line: { color: vendorStatusColor, width: 1 },
        });
        vendorSlide.addText(
          vendorProfile.warrantyExpired > 0
            ? `Attention required: expired ${vendorProfile.vendor} cover is a concern because this equipment is substantially more expensive to replace.`
            : vendorProfile.warrantyUnknown > 0
              ? `${vendorProfile.vendor} warranty is partly unknown and should be confirmed; Active/Lifetime cover is accepted.`
              : `Active/Lifetime cover is accepted for ${vendorProfile.vendor} equipment.`,
          {
            x: 1,
            y: isMultiSite ? 6.31 : 5.17,
            w: 11.35,
            h: isMultiSite ? 0.18 : 0.35,
            fontSize: isMultiSite ? 7.5 : 10,
            bold: true,
            color: vendorStatusColor,
            align: "center",
            margin: 0,
            fit: "shrink",
          },
        );
        addFooter(vendorSlide, `Comment: Active or Limited/Lifetime cover is accepted for ${vendorProfile.vendor}. Unknown warranty should be confirmed; expired warranty is flagged for attention.`);
      }
    }

    if (slug === "cyber") {
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        "Cyber Security — Brilliant Basics",
        `${name} · operational coverage across the five priority controls`,
        COLORS.orange,
      );
      if (isMultiSite) {
        const schools = options.coveredSchools ?? [];
        BRILLIANT_BASIC_CONTROLS.forEach((control, index) => {
          addStatusPill(pptx, slide, 3.25 + index * 1.28, 1.23, 1.12, "unknown", control.shortLabel);
        });
        slide.addText("Green in place  •  Red missing  •  Amber partial  •  Grey absent evidence (flagged)", {
          x: 9.75,
          y: 1.3,
          w: 2.95,
          h: 0.14,
          fontSize: 6.2,
          color: COLORS.slate,
          align: "right",
          margin: 0,
          fit: "shrink",
        });
        const rowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
        const cardHeight = Math.min(0.51, 5.15 / rowsPerColumn);
        schools.forEach((school, index) => {
          const column = Math.floor(index / rowsPerColumn);
          const row = index % rowsPerColumn;
          const x = 0.55 + column * 4.12;
          const y = 1.75 + row * cardHeight;
          const schoolItems = allItems.filter((item) => item.schoolName === school.name);
          const suppliedSchool = suppliedStats?.schoolSummaries.find(
            (summary) => summary.schoolName === school.name,
          );
          const schoolInsights = !hasAuthoritativeCyberAuditEvidence(school.name)
            ? BRILLIANT_BASIC_CONTROLS.map((control) => ({
                ...control,
                state: "unknown" as const,
                supplier: null,
                coverage: null,
              }))
            : suppliedSchool
              ? BRILLIANT_BASIC_CONTROLS.map((control) => ({
                  ...control,
                  state:
                    suppliedSchool.brilliantBasics.find((item) => item.key === control.key)?.state ??
                    "unknown",
                  supplier: null,
                  coverage: null,
                }))
              : cyberInsights(schoolItems);
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w: 3.9,
            h: Math.max(0.4, cardHeight - 0.04),
            rectRadius: 0.025,
            fill: { color: COLORS.white },
            line: { color: COLORS.line, width: 0.7 },
          });
          slide.addText(school.name, {
            x: x + 0.12,
            y: y + 0.12,
            w: 1.38,
            h: 0.13,
            fontSize: 6.1,
            bold: true,
            color: COLORS.navy,
            margin: 0,
            fit: "shrink",
          });
          schoolInsights.forEach((control, controlIndex) => {
            const style = INSIGHT_STATE_STYLE[control.state];
            slide.addShape(pptx.ShapeType.roundRect, {
              x: x + 1.58 + controlIndex * 0.43,
              y: y + 0.085,
              w: 0.34,
              h: 0.27,
              rectRadius: 0.04,
              fill: { color: style.fill },
              line: { color: style.color, width: 0.8 },
            });
            slide.addText(control.shortLabel, {
              x: x + 1.58 + controlIndex * 0.43,
              y: y + 0.165,
              w: 0.34,
              h: 0.08,
              fontSize: control.shortLabel.length > 3 ? 3.4 : 4.3,
              bold: true,
              color: style.color,
              align: "center",
              margin: 0,
              fit: "shrink",
            });
          });
        });
        addFooter(slide, "Each school card shows RMM, MFA, Microsoft 365 backup, antivirus/EDR and email security in that order.");
      } else {
        const insights = hasAuthoritativeCyberAuditEvidence(name)
          ? cyberInsights(allItems)
          : cyberInsights([]);
        insights.forEach((control, index) => {
          const x = 0.55 + index * 2.45;
          const style = INSIGHT_STATE_STYLE[control.state];
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 1.6,
            w: 2.18,
            h: 4.85,
            rectRadius: 0.07,
            fill: { color: COLORS.white },
            line: { color: style.color, width: 1.4 },
          });
          slide.addShape(pptx.ShapeType.rect, {
            x,
            y: 1.6,
            w: 2.18,
            h: 0.12,
            fill: { color: style.color },
            line: { color: style.color },
          });
          slide.addText(control.label, {
            x: x + 0.18,
            y: 1.98,
            w: 1.82,
            h: 0.5,
            fontSize: 13,
            bold: true,
            color: COLORS.navy,
            align: "center",
            margin: 0,
            fit: "shrink",
          });
          slide.addShape(pptx.ShapeType.ellipse, {
            x: x + 0.66,
            y: 2.75,
            w: 0.86,
            h: 0.86,
            fill: { color: style.fill },
            line: { color: style.color, width: 1.5 },
          });
          slide.addText(
            control.state === "present" ? "✓" : control.state === "missing" ? "×" : control.state === "partial" ? "!" : "?",
            {
              x: x + 0.66,
              y: 2.92,
              w: 0.86,
              h: 0.32,
              fontSize: 24,
              bold: true,
              color: style.color,
              align: "center",
              margin: 0,
            },
          );
          addStatusPill(pptx, slide, x + 0.37, 3.85, 1.44, control.state);
          slide.addText("Solution / supplier", {
            x: x + 0.2,
            y: 4.48,
            w: 1.78,
            h: 0.14,
            fontSize: 6.5,
            bold: true,
            color: COLORS.slate,
            margin: 0,
          });
          slide.addText(control.supplier || "Not recorded", {
            x: x + 0.2,
            y: 4.73,
            w: 1.78,
            h: 0.52,
            fontSize: 7.4,
            color: COLORS.navy,
            margin: 0,
            align: "center",
            fit: "shrink",
          });
          slide.addText(control.coverage ? `Coverage: ${compact(control.coverage, 42)}` : "Coverage not recorded", {
            x: x + 0.2,
            y: 5.48,
            w: 1.78,
            h: 0.38,
            fontSize: 6.8,
            color: COLORS.slate,
            align: "center",
            margin: 0,
            fit: "shrink",
          });
        });
        addFooter(slide, "Status uses the recorded installed state first, then supporting status, coverage and supplier evidence where needed.");
      }

      const businessContinuitySlide = addSlide();
      addHeader(
        pptx,
        businessContinuitySlide,
        slideCount,
        "Business Continuity",
        `${name} · local backup, cloud backup, Microsoft 365 backup and disaster recovery`,
        COLORS.orange,
      );
      const authoritativeContinuityItems = allItems.filter(
        (item) => !item.schoolName || hasAuthoritativeCyberAuditEvidence(item.schoolName),
      );
      const continuitySupplierProfile = isMultiSite && suppliedStats
        ? suppliedStats.businessContinuitySupplierProfile
        : hasAuthoritativeCyberAuditEvidence(name)
          ? buildBackupDrSupplierProfile(authoritativeContinuityItems)
          : buildBackupDrSupplierProfile([]);
      if (isMultiSite) {
        const schools = options.coveredSchools ?? [];
        const controlLabels = [
          { shortLabel: "LOCAL", label: "Local backup" },
          { shortLabel: "CLOUD", label: "Cloud backup" },
          { shortLabel: "365", label: "Microsoft 365 backup" },
          { shortLabel: "DR", label: "Disaster recovery" },
        ];
        controlLabels.forEach((control, index) => {
          addStatusPill(
            pptx,
            businessContinuitySlide,
            4.12 + index * 1.42,
            1.23,
            1.24,
            "unknown",
            control.shortLabel,
          );
        });
        businessContinuitySlide.addText(
          "Green implemented  •  Red not implemented  •  Amber partial  •  Grey absent evidence (flagged)",
          {
            x: 9.85,
            y: 1.3,
            w: 2.85,
            h: 0.14,
            fontSize: 6,
            color: COLORS.slate,
            align: "right",
            margin: 0,
            fit: "shrink",
          },
        );
        const rowsPerColumn = Math.max(1, Math.ceil(schools.length / 3));
        const cardHeight = Math.min(0.51, 5.15 / rowsPerColumn);
        schools.forEach((school, index) => {
          const column = Math.floor(index / rowsPerColumn);
          const row = index % rowsPerColumn;
          const x = 0.55 + column * 4.12;
          const y = 1.75 + row * cardHeight;
          const controls = suppliedStats?.schoolSummaries.find(
                (schoolSummary) => schoolSummary.schoolName === school.name,
              )?.businessContinuityControls ??
              buildBackupDrControlStatuses(
                businessContinuityEvidenceItems(
                  allItems.filter((item) => item.schoolName === school.name),
                  school.name,
                ),
              );
          businessContinuitySlide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w: 3.9,
            h: Math.max(0.4, cardHeight - 0.04),
            rectRadius: 0.025,
            fill: { color: COLORS.white },
            line: { color: COLORS.line, width: 0.7 },
          });
          businessContinuitySlide.addText(school.name, {
            x: x + 0.12,
            y: y + 0.12,
            w: 1.72,
            h: 0.13,
            fontSize: 6.1,
            bold: true,
            color: COLORS.navy,
            margin: 0,
            fit: "shrink",
          });
          controlLabels.forEach((control, controlIndex) => {
            const status = controls.find(
              (controlStatus) => controlStatus.shortLabel === control.shortLabel,
            );
            const state = status?.state ?? "unknown";
            const style = INSIGHT_STATE_STYLE[state];
            businessContinuitySlide.addShape(pptx.ShapeType.roundRect, {
              x: x + 1.92 + controlIndex * 0.45,
              y: y + 0.085,
              w: 0.36,
              h: 0.27,
              rectRadius: 0.04,
              fill: { color: style.fill },
              line: { color: style.color, width: 0.8 },
            });
            businessContinuitySlide.addText(control.shortLabel, {
              x: x + 1.92 + controlIndex * 0.45,
              y: y + 0.165,
              w: 0.36,
              h: 0.08,
              fontSize: control.shortLabel.length > 3 ? 3.2 : 4.3,
              bold: true,
              color: style.color,
              align: "center",
              margin: 0,
              fit: "shrink",
            });
          });
        });
        addFooter(
          businessContinuitySlide,
          "Each site is assessed from the Cyber Security Implemented column; Partial remains a distinct amber status. Supplier/platform detail follows.",
        );
      } else {
        const controls = buildBackupDrControlStatuses(
          businessContinuityEvidenceItems(allItems, name),
        );
        const supplierStatusColor = continuitySupplierProfile.multiPlatform
          ? COLORS.red
          : continuitySupplierProfile.suppliers.length === 1
            ? COLORS.green
            : COLORS.slate;
        businessContinuitySlide.addShape(pptx.ShapeType.roundRect, {
          x: 0.65,
          y: 1.18,
          w: 12.02,
          h: 0.28,
          rectRadius: 0.03,
          fill: { color: continuitySupplierProfile.multiPlatform ? "FDECEC" : continuitySupplierProfile.suppliers.length === 1 ? "E8F8F1" : "F1F5F9" },
          line: { color: supplierStatusColor, width: 0.8 },
        });
        businessContinuitySlide.addText(
          continuitySupplierProfile.multiPlatform
            ? `Management concern — multiple Business Continuity suppliers/platforms: ${continuitySupplierProfile.suppliers.join(", ")}`
            : continuitySupplierProfile.suppliers.length === 1
              ? `Business Continuity supplier/platform: ${continuitySupplierProfile.suppliers[0]}`
              : "Business Continuity suppliers/platforms are not recorded.",
          {
            x: 0.85,
            y: 1.265,
            w: 11.62,
            h: 0.1,
            fontSize: 6.8,
            bold: true,
            color: supplierStatusColor,
            align: "center",
            margin: 0,
            fit: "shrink",
          },
        );
        controls.forEach((control, index) => {
          const x = 0.65 + index * 3.08;
          const style = INSIGHT_STATE_STYLE[control.state];
          businessContinuitySlide.addShape(pptx.ShapeType.roundRect, {
            x,
            y: 1.55,
            w: 2.78,
            h: 4.95,
            rectRadius: 0.07,
            fill: { color: COLORS.white },
            line: { color: style.color, width: 1.5 },
          });
          businessContinuitySlide.addShape(pptx.ShapeType.rect, {
            x,
            y: 1.55,
            w: 2.78,
            h: 0.13,
            fill: { color: style.color },
            line: { color: style.color },
          });
          businessContinuitySlide.addText(control.label, {
            x: x + 0.22,
            y: 2.02,
            w: 2.34,
            h: 0.52,
            fontSize: 15,
            bold: true,
            color: COLORS.navy,
            align: "center",
            margin: 0,
            fit: "shrink",
          });
          businessContinuitySlide.addShape(pptx.ShapeType.ellipse, {
            x: x + 0.9,
            y: 2.82,
            w: 0.98,
            h: 0.98,
            fill: { color: style.fill },
            line: { color: style.color, width: 1.6 },
          });
          businessContinuitySlide.addText(
            control.state === "present"
              ? "✓"
              : control.state === "missing"
                ? "×"
                : control.state === "partial"
                  ? "!"
                  : "?",
            {
              x: x + 0.9,
              y: 3.02,
              w: 0.98,
              h: 0.34,
              fontSize: 26,
              bold: true,
              color: style.color,
              align: "center",
              margin: 0,
            },
          );
          addStatusPill(
            pptx,
            businessContinuitySlide,
            x + 0.57,
            4.05,
            1.64,
            control.state,
            control.state === "present"
              ? "Implemented"
              : control.state === "missing"
                ? "Not implemented"
                : undefined,
          );
          businessContinuitySlide.addText("Solution / supplier", {
            x: x + 0.25,
            y: 4.75,
            w: 2.28,
            h: 0.14,
            fontSize: 6.5,
            bold: true,
            color: COLORS.slate,
            margin: 0,
          });
          businessContinuitySlide.addText(control.solutionSupplier || "Not recorded", {
            x: x + 0.25,
            y: 5.02,
            w: 2.28,
            h: 0.42,
            fontSize: 8,
            color: COLORS.navy,
            align: "center",
            margin: 0,
            fit: "shrink",
          });
          businessContinuitySlide.addText(
            control.coverage ? `Coverage: ${compact(control.coverage, 48)}` : "Coverage not recorded",
            {
              x: x + 0.25,
              y: 5.72,
              w: 2.28,
              h: 0.38,
              fontSize: 7,
              color: COLORS.slate,
              align: "center",
              margin: 0,
              fit: "shrink",
            },
          );
        });
        addFooter(
          businessContinuitySlide,
          "Status is taken from the Cyber Security Implemented column; Partial is never reported as fully implemented.",
        );
      }

      if (isMultiSite) {
        const schools = options.coveredSchools ?? [];
        const schoolsWithMultiplePlatforms = suppliedStats
          ? suppliedStats.schoolSummaries.filter(
              (schoolSummary) => schoolSummary.businessContinuitySupplierProfile.multiPlatform,
            ).length
          : schools.filter((school) =>
              hasAuthoritativeCyberAuditEvidence(school.name) &&
              buildBackupDrSupplierProfile(
                allItems.filter((item) => item.schoolName === school.name),
              ).multiPlatform,
            ).length;
        const pageSize = 16;
        const pageCount = Math.max(1, Math.ceil(schools.length / pageSize));
        for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
          const supplierSlide = addSlide();
          addHeader(
            pptx,
            supplierSlide,
            slideCount,
            "Business Continuity — suppliers & platforms",
            `${name} · solution/supplier across Local, Cloud, Microsoft 365 backup and DR · page ${pageIndex + 1} of ${pageCount}`,
            COLORS.orange,
          );
          addMetric(
            pptx,
            supplierSlide,
            0.55,
            1.2,
            3.75,
            "Portfolio suppliers/platforms",
            continuitySupplierProfile.suppliers.length.toLocaleString("en-GB"),
            continuitySupplierProfile.multiPlatform ? COLORS.red : continuitySupplierProfile.suppliers.length === 1 ? COLORS.green : COLORS.slate,
          );
          addMetric(
            pptx,
            supplierSlide,
            4.55,
            1.2,
            3.75,
            "Sites using multiple platforms",
            schoolsWithMultiplePlatforms.toLocaleString("en-GB"),
            schoolsWithMultiplePlatforms > 0 ? COLORS.red : COLORS.green,
          );
          addMetric(
            pptx,
            supplierSlide,
            8.55,
            1.2,
            4.2,
            "Management position",
            continuitySupplierProfile.multiPlatform ? "Review" : continuitySupplierProfile.suppliers.length === 1 ? "Consistent" : "Unknown",
            continuitySupplierProfile.multiPlatform ? COLORS.red : continuitySupplierProfile.suppliers.length === 1 ? COLORS.green : COLORS.slate,
          );
          const pageSchools = schools.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize);
          pageSchools.forEach((school, index) => {
            const column = index % 2;
            const row = Math.floor(index / 2);
            const x = 0.55 + column * 6.2;
            const y = 2.55 + row * 0.54;
            const schoolSummary = suppliedStats?.schoolSummaries.find(
              (summaryItem) => summaryItem.schoolName === school.name,
            );
            const controls = schoolSummary?.businessContinuityControls ?? [];
            const schoolItems = allItems.filter((item) => item.schoolName === school.name);
            const hasAuthoritativeEvidence = hasAuthoritativeCyberAuditEvidence(school.name);
            const resolvedControls = controls.length
                ? controls
                : buildBackupDrControlStatuses(
                    businessContinuityEvidenceItems(schoolItems, school.name),
                  );
            const supplierProfile = !hasAuthoritativeEvidence
              ? buildBackupDrSupplierProfile([])
              : schoolSummary?.businessContinuitySupplierProfile ??
                buildBackupDrSupplierProfile(schoolItems);
            const supplierFor = (shortLabel: string) =>
              resolvedControls.find((control) => control.shortLabel === shortLabel)?.solutionSupplier || "Not recorded";
            supplierSlide.addShape(pptx.ShapeType.roundRect, {
              x,
              y,
              w: 5.95,
              h: 0.47,
              rectRadius: 0.025,
              fill: { color: COLORS.white },
              line: { color: supplierProfile.multiPlatform ? COLORS.red : COLORS.line, width: supplierProfile.multiPlatform ? 1 : 0.7 },
            });
            supplierSlide.addText(school.name, {
              x: x + 0.12,
              y: y + 0.075,
              w: 2.05,
              h: 0.1,
              fontSize: 5.8,
              bold: true,
              color: COLORS.navy,
              margin: 0,
              fit: "shrink",
            });
            if (supplierProfile.multiPlatform) {
              supplierSlide.addText("MULTI-PLATFORM CONCERN", {
                x: x + 3.95,
                y: y + 0.075,
                w: 1.82,
                h: 0.1,
                fontSize: 4.8,
                bold: true,
                color: COLORS.red,
                align: "right",
                margin: 0,
              });
            }
            supplierSlide.addText(
              `LOCAL: ${compact(supplierFor("LOCAL"), 18)}  |  CLOUD: ${compact(supplierFor("CLOUD"), 18)}  |  365: ${compact(supplierFor("365"), 18)}  |  DR: ${compact(supplierFor("DR"), 18)}`,
              {
                x: x + 0.12,
                y: y + 0.265,
                w: 5.65,
                h: 0.09,
                fontSize: 4.8,
                color: supplierProfile.multiPlatform ? COLORS.red : COLORS.slate,
                margin: 0,
                fit: "shrink",
              },
            );
          });
          addFooter(
            supplierSlide,
            `Management concern: multiple known suppliers/platforms increase operational complexity, support coordination and recovery dependencies. Portfolio profile: ${continuitySupplierProfile.suppliers.length ? continuitySupplierProfile.suppliers.join(", ") : "not recorded"}.`,
          );
        }
      }
    }

    if (!isMultiSite && slug === "client-compute") {
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        "Client Compute — platform breakdown",
        `${name} · operating-system platform classification`,
        COLORS.purple,
      );
      const platformRows = [
        ["Windows", clientComputePlatformBreakdown.windows.toLocaleString("en-GB")],
        ["Apple", clientComputePlatformBreakdown.apple.toLocaleString("en-GB")],
        ["Chromebooks", clientComputePlatformBreakdown.chromebooks.toLocaleString("en-GB")],
        ["Android", clientComputePlatformBreakdown.android.toLocaleString("en-GB")],
        ["Unknown", clientComputePlatformBreakdown.unknown.toLocaleString("en-GB")],
      ];
      slide.addText(
        "Platform uses operating-system and manufacturer evidence. Device type is reported separately from the Device Category field.",
        { x: 0.55, y: 1.22, w: 12.2, h: 0.3, fontSize: 8.5, color: COLORS.slate, margin: 0 },
      );
      slide.addTable(tableRows([["Platform", "Quantity"], ...platformRows], COLORS.purple), {
        x: 2.2,
        y: 1.75,
        w: 8.9,
        h: 3.8,
        border: { type: "solid", color: COLORS.line, pt: 0.5 },
        fill: { color: COLORS.white },
        color: "1E293B",
        fontFace: "Aptos",
        fontSize: 10,
        margin: 0.08,
        rowH: 0.52,
        colW: [6.8, 2.1],
        valign: "middle",
      });
      addFooter(slide, "Unknown means no reliable platform evidence was recorded in the source inventory.");
    }

    if (isMultiSite) {
      const schoolSummaries = suppliedStats?.schoolSummaries ?? [];
      const schoolPageSize = Math.max(1, Math.ceil(schoolSummaries.length / 2));
      for (let schoolPage = 0; schoolPage < 2; schoolPage += 1) {
        const isDataInfrastructure = slug === "data-infra";
        const isClientCompute = slug === "client-compute";
        const pageSchools = isClientCompute
          ? schoolSummaries
          : schoolSummaries.slice(schoolPage * schoolPageSize, (schoolPage + 1) * schoolPageSize);
        const slide = addSlide();
        addHeader(
          pptx,
          slide,
          slideCount,
          isClientCompute
            ? `${label} — ${schoolPage === 0 ? "device category" : "platform"} summary`
            : `${label} — school audit summary`,
          isClientCompute
            ? `${name} · ${schoolPage === 0 ? "device categories from the source inventory" : "operating-system platform"} by school`
            : `${name} · audited position by school · ${schoolPage + 1}/2`,
          color,
        );
        const headers = isDataInfrastructure
          ? ["School", "Audited", "Operating systems", "Locations", "Warranty profile", "Warnings"]
          : isClientCompute
            ? schoolPage === 0
              ? ["School", "Laptops", "Desktops", "Tablets", "iPads", "Screens", "Chromebooks", "Other"]
            : ["School", "Windows", "Apple", "Chromebooks", "Android", "Unknown"]
            : ["School", "Audited", "Inventory profile", "Warnings", "Flagged position"];
        const rows = pageSchools.map((school) =>
          isDataInfrastructure
            ? [
                school.schoolName,
                school.total.toLocaleString("en-GB"),
                compact(school.operatingSystems, 56),
                compact(school.locations, 48),
                compact(school.warrantyProfile, 48),
                school.warningCount.toLocaleString("en-GB"),
              ]
            : isClientCompute
              ? schoolPage === 0
                ? [
                    school.schoolName,
                    school.clientComputeDeviceBreakdown.laptops.toLocaleString("en-GB"),
                    school.clientComputeDeviceBreakdown.desktops.toLocaleString("en-GB"),
                    school.clientComputeDeviceBreakdown.tablets.toLocaleString("en-GB"),
                    school.clientComputeDeviceBreakdown.ipads.toLocaleString("en-GB"),
                    school.clientComputeDeviceBreakdown.screens.toLocaleString("en-GB"),
                    school.clientComputeDeviceBreakdown.chromebooks.toLocaleString("en-GB"),
                    school.clientComputeDeviceBreakdown.other.toLocaleString("en-GB"),
                  ]
                : [
                    school.schoolName,
                    school.clientComputePlatformBreakdown.windows.toLocaleString("en-GB"),
                    school.clientComputePlatformBreakdown.apple.toLocaleString("en-GB"),
                    school.clientComputePlatformBreakdown.chromebooks.toLocaleString("en-GB"),
                    school.clientComputePlatformBreakdown.android.toLocaleString("en-GB"),
                    school.clientComputePlatformBreakdown.unknown.toLocaleString("en-GB"),
                  ]
            : [
                school.schoolName,
                school.total.toLocaleString("en-GB"),
                compact(school.inventoryProfile, 78),
                school.warningCount.toLocaleString("en-GB"),
                `${school.flagged.toLocaleString("en-GB")} flagged`,
              ],
        );
        slide.addText(
          "Each row summarises the selected school's audited inventory for this category; detailed records remain in the main app.",
          { x: 0.55, y: 1.22, w: 12.2, h: 0.22, fontSize: 8.5, color: COLORS.slate, margin: 0 },
        );
        if (rows.length) {
          slide.addTable(tableRows([headers, ...rows], color), {
            x: 0.55,
            y: 1.55,
            w: 12.2,
            h: 5.15,
            border: { type: "solid", color: COLORS.line, pt: 0.5 },
            fill: { color: COLORS.white },
            color: "1E293B",
            fontFace: "Aptos",
            fontSize: 5.8,
            margin: 0.04,
            rowH: 0.3,
            colW: isDataInfrastructure
              ? [2.05, 0.65, 2.65, 2.25, 3.0, 0.7]
              : isClientCompute
                ? schoolPage === 0
                  ? [2.35, 1.0, 1.0, 0.95, 0.8, 0.95, 1.35, 1.0]
                  : [3.2, 1.6, 1.5, 1.8, 1.55, 1.55]
                : [2.35, 0.75, 5.1, 0.85, 2.35],
            valign: "middle",
          });
        }
        addFooter(slide, `${pageSchools.length} school summary row(s) shown on this page.`);
      }

      if (slug === "client-compute") {
        const schoolsWithOtherDevices = schoolSummaries.filter((school) => school.otherDeviceExamples.length > 0);
        const otherPageCount = Math.min(2, schoolsWithOtherDevices.length);
        const otherPageSize = Math.max(1, Math.ceil(schoolsWithOtherDevices.length / Math.max(1, otherPageCount)));
        for (let otherPage = 0; otherPage < otherPageCount; otherPage += 1) {
          const pageSchools = schoolsWithOtherDevices.slice(
            otherPage * otherPageSize,
            (otherPage + 1) * otherPageSize,
          );
          const slide = addSlide();
          addHeader(
            pptx,
            slide,
            slideCount,
            "Client Compute — other device examples",
            `${name} · source device categories outside the six agreed groups · ${otherPage + 1}/${otherPageCount}`,
            COLORS.purple,
          );
          const rows = pageSchools.map((school) => {
            const shownExamples = school.otherDeviceExamples.slice(0, 8);
            const remaining = school.otherDeviceExamples.length - shownExamples.length;
            return [
              school.schoolName,
              school.clientComputeDeviceBreakdown.other.toLocaleString("en-GB"),
              `${shownExamples.map((item) => `${item.label}: ${item.count}`).join("; ")}${
                remaining > 0 ? `; +${remaining} more categor${remaining === 1 ? "y" : "ies"}` : ""
              }`,
            ];
          });
          slide.addText(
            "These examples use the original Device Category values and are not included in Laptops, Desktops, Tablets, iPads, Screens or Chromebooks.",
            { x: 0.55, y: 1.22, w: 12.2, h: 0.3, fontSize: 8.5, color: COLORS.slate, margin: 0 },
          );
          slide.addTable(tableRows([["School", "Other", "Device category examples"], ...rows], COLORS.purple), {
            x: 0.55,
            y: 1.62,
            w: 12.2,
            h: 4.95,
            border: { type: "solid", color: COLORS.line, pt: 0.5 },
            fill: { color: COLORS.white },
            color: "1E293B",
            fontFace: "Aptos",
            fontSize: 6.2,
            margin: 0.05,
            rowH: 0.42,
            colW: [2.55, 0.75, 8.9],
            valign: "middle",
          });
          addFooter(slide, "A maximum of two Other-device example pages is included in a multi-site report.");
        }
      }

      for (let schoolPage = 0; schoolPage < 2; schoolPage += 1) {
        const pageSchools = schoolSummaries.slice(schoolPage * schoolPageSize, (schoolPage + 1) * schoolPageSize);
        const slide = addSlide();
        addHeader(
          pptx,
          slide,
          slideCount,
          `${label} — school flagged summary`,
          `${name} · flagged position by school · ${schoolPage + 1}/2`,
          COLORS.pink,
        );
        const isDataInfrastructure = slug === "data-infra";
        const headers = isDataInfrastructure
          ? ["School", "Flagged", "Rate", "Outdated OS / support", "Flagged locations", "Warranty status"]
          : ["School", "Flagged", "Rate", "Priority issues", "Warnings"];
        const rows = pageSchools.map((school) => {
          const rate = school.total ? Math.round((school.flagged / school.total) * 100) : 0;
          return isDataInfrastructure
            ? [
                school.schoolName,
                school.flagged.toLocaleString("en-GB"),
                `${rate}%`,
                compact(school.operatingSystems, 56),
                compact(school.locations, 46),
                compact(school.warrantyProfile, 46),
              ]
            : [
                school.schoolName,
                school.flagged.toLocaleString("en-GB"),
                `${rate}%`,
                compact(school.priorityIssues, 92),
                school.warningCount.toLocaleString("en-GB"),
              ];
        });
        slide.addText(
          isDataInfrastructure
            ? "Priority order: obsolete or unsupported operating systems, where the affected infrastructure is located, then warranty status."
            : "The table highlights each school's flag rate and the most common reasons requiring action.",
          { x: 0.55, y: 1.22, w: 12.2, h: 0.22, fontSize: 8.5, color: COLORS.slate, margin: 0 },
        );
        if (rows.length) {
          slide.addTable(tableRows([headers, ...rows], COLORS.pink), {
            x: 0.55,
            y: 1.55,
            w: 12.2,
            h: 5.15,
            border: { type: "solid", color: COLORS.line, pt: 0.5 },
            fill: { color: COLORS.white },
            color: "1E293B",
            fontFace: "Aptos",
            fontSize: 5.8,
            margin: 0.04,
            rowH: 0.3,
            colW: isDataInfrastructure
              ? [2.05, 0.65, 0.55, 3.0, 2.55, 2.5]
              : [2.35, 0.75, 0.6, 7.55, 0.75],
            valign: "middle",
          });
        }
        addFooter(slide, `${pageSchools.length} school summary row(s) shown on this page.`);
      }
    } else {
      if (slug === "client-compute" && otherDeviceExamples.length > 0) {
        const slide = addSlide();
        addHeader(
          pptx,
          slide,
          slideCount,
          "Client Compute — other device examples",
          `${name} · source device categories outside the six agreed groups`,
          COLORS.purple,
        );
        const shownExamples = otherDeviceExamples.slice(0, 20);
        slide.addText(
          "These examples use the original Device Category values and are not included in Laptops, Desktops, Tablets, iPads, Screens or Chromebooks.",
          { x: 0.55, y: 1.22, w: 12.2, h: 0.3, fontSize: 8.5, color: COLORS.slate, margin: 0 },
        );
        slide.addTable(
          tableRows(
            [
              ["Device category", "Quantity"],
              ...shownExamples.map((item) => [item.label, item.count.toLocaleString("en-GB")]),
            ],
            COLORS.purple,
          ),
          {
            x: 0.55,
            y: 1.62,
            w: 12.2,
            h: 4.95,
            border: { type: "solid", color: COLORS.line, pt: 0.5 },
            fill: { color: COLORS.white },
            color: "1E293B",
            fontFace: "Aptos",
            fontSize: 7,
            margin: 0.05,
            rowH: 0.25,
            colW: [10.5, 1.7],
            valign: "middle",
          },
        );
        addFooter(
          slide,
          otherDeviceExamples.length > shownExamples.length
            ? `${shownExamples.length} of ${otherDeviceExamples.length} Other device categories shown; full detail remains in the main app.`
            : "All Other device categories are shown on this single page.",
        );
      }

      const slide = addSlide();
      addHeader(pptx, slide, slideCount, `${label} — audited items`, `${name} · audited-item list`, color);
      const table = categoryTable(slug, allItems.slice(0, 12));
      slide.addText(
        summary.total <= 12
          ? `Complete audited list — all ${summary.total} item(s) are shown.`
          : `Representative audited list — 12 examples shown from ${summary.total} item(s); the main app retains the complete inventory.`,
        { x: 0.55, y: 1.22, w: 12.2, h: 0.22, fontSize: 8.5, color: COLORS.slate, margin: 0 },
      );
      slide.addTable(tableRows([table.headers, ...table.rows], color), {
        x: 0.55,
        y: 1.62,
        w: 12.2,
        h: 4.95,
        border: { type: "solid", color: COLORS.line, pt: 0.5 },
        fill: { color: COLORS.white },
        color: "1E293B",
        fontFace: "Aptos",
        fontSize: 6.2,
        margin: 0.05,
        rowH: 0.35,
        colW: table.widths,
        valign: "middle",
      });
      addFooter(
        slide,
        slug === "software"
          ? "Any text recorded in the Software Purpose field is shown in the Purpose / comments column. The PowerPoint is editable; full inventory remains in the main app."
          : "The PowerPoint is editable; detailed inventory remains available in the main app.",
      );

      const flaggedPageSize = 10;
      const flaggedPages =
        slug === "cyber" && flaggedItems.length > 0
          ? Array.from(
              { length: Math.ceil(flaggedItems.length / flaggedPageSize) },
              (_, pageIndex) => flaggedItems.slice(pageIndex * flaggedPageSize, (pageIndex + 1) * flaggedPageSize),
            )
          : [flaggedItems.slice(0, flaggedPageSize)];

      flaggedPages.forEach((pageItems, pageIndex) => {
        const flaggedSlide = addSlide();
        const completeCyberList = slug === "cyber";
        const pageLabel =
          completeCyberList && flaggedPages.length > 1
            ? ` · page ${pageIndex + 1} of ${flaggedPages.length}`
            : "";
        addHeader(
          pptx,
          flaggedSlide,
          slideCount,
          `${label} — ${completeCyberList ? "flagged items" : "example flagged items"}`,
          `${name} · ${completeCyberList ? "complete flagged detail" : "representative flagged detail"}${pageLabel}`,
          COLORS.pink,
        );
        const rows = pageItems.map((item) => [
          compact(item.title, 30),
          compact(item.subtitle ?? item.sourceSection, 26),
          compact(item.status ?? item.warrantyStatus, 22),
          compact(item.riskRating, 16),
          compact(item.reasons.join("; ") || item.warnings.join("; "), 70),
          compact(item.remediationRequired ?? item.issueFinding, 60),
        ]);
        if (rows.length) {
          flaggedSlide.addTable(
            tableRows([["Item", "Section / Detail", "Status", "Risk", "Reason", "Remediation"], ...rows], COLORS.pink),
            {
              x: 0.55,
              y: 1.35,
              w: 12.2,
              h: 5.3,
              border: { type: "solid", color: COLORS.line, pt: 0.5 },
              fill: { color: COLORS.white },
              color: "1E293B",
              fontFace: "Aptos",
              fontSize: 6.3,
              margin: 0.05,
              rowH: 0.46,
              colW: [1.7, 1.6, 1.1, 0.75, 3.4, 3.65],
              valign: "middle",
            },
          );
        } else {
          addCard(
            pptx,
            flaggedSlide,
            0.75,
            2,
            11.8,
            2.2,
            "No flagged items",
            "No records in this category currently match the agreed flagging rules.",
            COLORS.white,
          );
        }
        addFooter(
          flaggedSlide,
          completeCyberList
            ? `All ${summary.flagged} flagged Cyber Control record(s) are listed across ${flaggedPages.length} page(s).`
            : `${Math.min(flaggedItems.length, flaggedPageSize)} example item(s) shown from ${summary.flagged} flagged record(s).`,
        );
      });
    }

    // Strategy
    {
      const strategy = CATEGORY_STRATEGY[slug];
      const slide = addSlide();
      addHeader(
        pptx,
        slide,
        slideCount,
        `${label} — strategy`,
        `${name} · what this means, what if nothing changes, and the 3 month / 12 month / 2 year roadmap`,
        color,
      );
      addCard(pptx, slide, 0.55, 1.32, 5.95, 1.45, "What this means", strategy.whatThisMeans, COLORS.white);
      addCard(pptx, slide, 6.8, 1.32, 5.95, 1.45, "What if we do nothing", strategy.whatIfNothing, COLORS.navy, true);
      addCard(pptx, slide, 0.55, 3.05, 3.9, 3.35, "3 months", strategy.plan3Months, COLORS.white);
      addCard(pptx, slide, 4.72, 3.05, 3.9, 3.35, "12 months", strategy.plan12Months, COLORS.white);
      addCard(pptx, slide, 8.89, 3.05, 3.86, 3.35, "2 years", strategy.plan2Years, COLORS.white);
      addFooter(slide, `${label} strategy is generated from the Audit Builder's category reporting pattern.`);
    }
  }

  return pptx;
}
