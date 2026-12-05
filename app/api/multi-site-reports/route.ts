import { NextResponse } from "next/server";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";
import { CYBER_QUESTIONNAIRE, QUESTIONNAIRE_LEVEL_LABELS, QUESTIONNAIRE_SECTIONS } from "@/lib/cyber-questionnaire";
import {
  buildBackupDrControlStatuses,
  buildBackupDrSupplierProfile,
  hasAuthoritativeCyberAuditEvidence,
} from "@/lib/cyber-control-status";
import { getClientScopeWhere, getCurrentProfile } from "@/lib/current-profile";
import { mapAssetToFlaggedItem, type FlaggedItem } from "@/lib/flagged-items";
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
} from "@/lib/network-infra-summary";
import { prisma } from "@/lib/prisma";
import { getFoundationReportScopes } from "@/lib/cto-foundations-report.server";

const CORE_CATEGORIES: AssetCategorySlug[] = [
  "data-infra",
  "network",
  "client-compute",
  "software",
  "cyber",
];

type ReportType = "compliance" | "core";

function isReportType(value: unknown): value is ReportType {
  return value === "compliance" || value === "core";
}

type BrilliantBasicState = "present" | "missing" | "partial" | "unknown";

const BRILLIANT_BASIC_CONTROLS = [
  { key: "rmm", matches: ["rmm", "remote monitoring", "remote management"] },
  { key: "mfa", matches: ["mfa", "multi-factor", "multifactor"] },
  { key: "m365-backup", matches: ["microsoft 365 backup", "microsoft 365 back-up", "m365 backup", "office 365 backup", "365 backup"] },
  { key: "antivirus", matches: ["anti-virus", "antivirus", "anti virus", "endpoint protection", "edr"] },
  { key: "email-security", matches: ["email security", "mail filtering", "email filtering", "anti-spam", "antispam"] },
] as const;

function brilliantBasicState(item: FlaggedItem): BrilliantBasicState {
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

function combineBrilliantBasicStates(states: BrilliantBasicState[]): BrilliantBasicState {
  if (states.length === 0) return "unknown";
  const unique = new Set(states);
  if (unique.size === 1) return states[0];
  if (unique.has("partial") || (unique.has("present") && unique.has("missing"))) return "partial";
  if (unique.has("present")) return "present";
  if (unique.has("missing")) return "missing";
  return "unknown";
}

function buildBrilliantBasicsProfile(items: FlaggedItem[]) {
  return BRILLIANT_BASIC_CONTROLS.map((control) => {
    const matches = items.filter((item) => {
      const text = `${item.title} ${item.subtitle ?? ""}`.toLowerCase();
      return control.matches.some((candidate) => text.includes(candidate));
    });
    return {
      key: control.key,
      state: combineBrilliantBasicStates(matches.map(brilliantBasicState)),
    };
  });
}

function businessContinuityEvidenceItems(items: FlaggedItem[], schoolName: string) {
  if (hasAuthoritativeCyberAuditEvidence(schoolName)) return items;
  return items.filter((item) => /\bdisaster recovery\b|\bdr\b/i.test(item.title));
}

function mode<T>(values: T[]): T | null {
  if (values.length === 0) return null;
  const counts = new Map<string, { value: T; count: number }>();
  for (const value of values) {
    const key = JSON.stringify(value);
    const entry = counts.get(key);
    if (entry) entry.count += 1;
    else counts.set(key, { value, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0]?.value ?? null;
}

function normaliseNote(value: string | null | undefined) {
  return value?.trim().replace(/\s+/g, " ") ?? "";
}

function topCounts(values: string[], limit = 8) {
  const counts = new Map<string, number>();
  for (const value of values) {
    const label = value.trim() || "Not recorded";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit);
}

function cyberControlArea(item: FlaggedItem) {
  const schoolPrefix = item.schoolName ? `${item.schoolName} · ` : "";
  return schoolPrefix && item.title.startsWith(schoolPrefix)
    ? item.title.slice(schoolPrefix.length)
    : item.title;
}

function dataInfraReportInsights(items: FlaggedItem[]) {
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
  const warrantyLifecycleState = (item: FlaggedItem): keyof typeof lifecycle.physicalServers => {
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
    const quantity = item.currentQuantity && item.currentQuantity > 0 ? item.currentQuantity : 1;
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
      const version = (["2008", "2012", "2016", "2019", "2022", "2025"] as const).find(
        (candidate) => operatingSystem.includes(candidate),
      );
      if (version) operatingSystems[version] += quantity;
      else {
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
      .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label)),
    warrantyExpired,
    warrantyUnknown,
  };
}

function hasOutdatedOperatingSystem(entry: Pick<FlaggedItem, "osHypervisor" | "reasons" | "warnings">) {
  const reasons = [...entry.reasons, ...entry.warnings].join(" ").toLowerCase();
  const operatingSystem = entry.osHypervisor?.toLowerCase() ?? "";
  return (
    reasons.includes("operating system is end-of-life") ||
    reasons.includes("unsupported operating system") ||
    /\bwindows(?: server)?\s*(?:2003|2008|2012)\b/.test(operatingSystem) ||
    /\bcentos\s*(?:6|7)\b/.test(operatingSystem) ||
    /\bdebian\s*(?:8|9|10)\b/.test(operatingSystem) ||
    /\besxi\s*(?:5|6)(?:\.|$)/.test(operatingSystem)
  );
}

function roundRobin<T extends { clientId: string }>(items: T[], clientIds: string[], limit: number) {
  const queues = new Map(clientIds.map((clientId) => [clientId, items.filter((item) => item.clientId === clientId)]));
  const selected: T[] = [];
  while (selected.length < limit) {
    let added = false;
    for (const clientId of clientIds) {
      const next = queues.get(clientId)?.shift();
      if (!next) continue;
      selected.push(next);
      added = true;
      if (selected.length >= limit) break;
    }
    if (!added) break;
  }
  return selected;
}

async function buildComplianceReport(clientIds: string[], clients: Array<{ id: string; name: string; parentAccount?: { id: string; name: string } | null }>) {
  const rows = await prisma.cyberAssessmentAnswer.findMany({
    where: { clientId: { in: clientIds } },
    select: { clientId: true, questionKey: true, score: true, notes: true },
  });
  const sectionLabels = new Map(QUESTIONNAIRE_SECTIONS.map((section) => [section.slug, section.label]));
  const clientNames = new Map(clients.map((client) => [client.id, client.name]));
  const answerByClientAndQuestion = new Map(
    rows.map((row) => [`${row.clientId}:${row.questionKey}`, row]),
  );
  const questionnaireAnswers = CYBER_QUESTIONNAIRE.map((question) => {
    const schoolAnswers = clientIds.map((clientId) => answerByClientAndQuestion.get(`${clientId}:${question.key}`));
    const score = mode(schoolAnswers.map((answer) => answer?.score ?? null));
    const normalisedNotes = schoolAnswers.map((answer) => normaliseNote(answer?.notes));
    const noteMode = mode(normalisedNotes) ?? "";
    return {
      key: question.key,
      section: sectionLabels.get(question.section) ?? question.section,
      question: question.question,
      score,
      notes: noteMode || null,
      level: question.level,
      levelLabel: QUESTIONNAIRE_LEVEL_LABELS[question.level],
      frameworkRefs: question.frameworkRefs,
    };
  });
  const consolidatedByKey = new Map(questionnaireAnswers.map((answer) => [answer.key, answer]));
  const siteExceptions = rows
    .flatMap((row) => {
      const consolidated = consolidatedByKey.get(row.questionKey);
      if (!consolidated) return [];
      const scoreDiffers = row.score !== consolidated.score;
      const notesDiffer = normaliseNote(row.notes) !== normaliseNote(consolidated.notes);
      if (!scoreDiffers && !notesDiffer) return [];
      return [{
        schoolName: clientNames.get(row.clientId) ?? "Unknown school",
        questionKey: row.questionKey,
        question: consolidated.question,
        score: row.score,
        baselineScore: consolidated.score,
        notes: row.notes,
      }];
    })
    .sort((a, b) => {
      const aDelta = Math.abs((a.score ?? 0) - (a.baselineScore ?? 0));
      const bDelta = Math.abs((b.score ?? 0) - (b.baselineScore ?? 0));
      return bDelta - aDelta || a.schoolName.localeCompare(b.schoolName);
    });
  const answered = questionnaireAnswers.filter((answer) => answer.score !== null);
  const totalScore = answered.reduce((sum, answer) => sum + (answer.score ?? 0), 0);

  return {
    reportTitle: "CTO Foundations Report",
    foundationScopes: await getFoundationReportScopes(clientIds),
    clientName: clients.length === 1 ? clients[0].name : clients[0].parentAccount && clients.every(client => client.parentAccount?.id === clients[0].parentAccount?.id) ? clients[0].parentAccount.name : `${clients.length} Client Portfolio`,
    siteName: null,
    cyberScore: {
      percentage: answered.length ? Math.round((totalScore / (answered.length * 5)) * 100) : 0,
      answeredCount: answered.length,
      questionCount: questionnaireAnswers.length,
    },
    questionnaireAnswers,
    coveredSchools: clients.map((client) => client.name),
    siteExceptions,
  };
}

async function buildCoreReport(clientIds: string[], clients: Array<{ id: string; name: string }>) {
  const where = { clientId: { in: clientIds } };
  const [dataInfra, network, compute, software, cyber] = await Promise.all([
    prisma.dataInfraAsset.findMany({ where }),
    prisma.networkAsset.findMany({ where }),
    prisma.clientComputeAsset.findMany({ where }),
    prisma.softwareAsset.findMany({ where }),
    prisma.cyberControl.findMany({ where }),
  ]);
  const mapped: Array<{ item: FlaggedItem; flagged: boolean }> = [
    ...dataInfra.map((row) => ({ item: mapAssetToFlaggedItem("data-infra", row as unknown as Record<string, unknown>), flagged: row.flagged })),
    ...network.map((row) => ({ item: mapAssetToFlaggedItem("network", row as unknown as Record<string, unknown>), flagged: row.flagged })),
    ...compute.map((row) => ({ item: mapAssetToFlaggedItem("client-compute", row as unknown as Record<string, unknown>), flagged: row.flagged })),
    ...software.map((row) => ({ item: mapAssetToFlaggedItem("software", row as unknown as Record<string, unknown>), flagged: row.flagged })),
    ...cyber.map((row) => ({ item: mapAssetToFlaggedItem("cyber", row as unknown as Record<string, unknown>), flagged: row.flagged })),
  ];
  const clientNames = new Map(clients.map((client) => [client.id, client.name]));
  const withSchool = mapped.map(({ item, flagged }) => ({
    ...item,
    schoolName: clientNames.get(item.clientId) ?? "Unknown school",
    title: `${clientNames.get(item.clientId) ?? "Unknown school"} · ${item.title}`,
    flagged,
  }));
  const portfolioNetworkManufacturerProfile = buildNetworkManufacturerProfile(network);
  if (portfolioNetworkManufacturerProfile.mixed) {
    const portfolioFlagIndex = withSchool.findIndex(
      (entry) =>
        entry.category === "network" &&
        ["CORE_SWITCH", "EDGE_SWITCH", "WIFI_AP"].includes(entry.assetType ?? ""),
    );
    if (portfolioFlagIndex >= 0) {
      const portfolioFlag = withSchool[portfolioFlagIndex];
      withSchool[portfolioFlagIndex] = {
        ...portfolioFlag,
        flagged: true,
        reasons: [
          ...portfolioFlag.reasons,
          `Mixed network manufacturers across selected portfolio: ${portfolioNetworkManufacturerProfile.manufacturers.join(", ")}`,
        ],
      };
    }
  }
  const summary = CORE_CATEGORIES.map((slug) => {
    const categoryItems = withSchool.filter((entry) => entry.category === slug);
    const quantityOf = (entry: FlaggedItem) =>
      entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1;
    return {
      slug,
      label: ASSET_CATEGORIES[slug].label,
      total:
        slug === "client-compute"
          ? categoryItems.reduce((sum, entry) => sum + quantityOf(entry), 0)
          : categoryItems.length,
      flagged:
        slug === "client-compute"
          ? categoryItems
              .filter((entry) => entry.flagged)
              .reduce((sum, entry) => sum + quantityOf(entry), 0)
          : categoryItems.filter((entry) => entry.flagged).length,
    };
  });
  const categoryStats = CORE_CATEGORIES.map((slug) => {
    const categoryItems = withSchool.filter((entry) => entry.category === slug);
    const flaggedItems = categoryItems.filter((entry) => entry.flagged);
    const schoolSummaries = clients.map((client) => {
      const schoolItems = categoryItems.filter((entry) => entry.clientId === client.id);
      const schoolFlagged = schoolItems.filter((entry) => entry.flagged);
      const inventoryProfile = topCounts(
        schoolItems.map((entry) =>
          slug === "cyber"
            ? cyberControlArea(entry)
            : entry.sourceSection || entry.assetType || entry.physicalVirtual || "Other",
        ),
        3,
      )
        .map((item) => `${item.label}: ${item.count}`)
        .join("; ");
      const priorityIssues = topCounts(schoolFlagged.flatMap((entry) => entry.reasons), 3)
        .map((item) => `${item.label}: ${item.count}`)
        .join("; ");
      const operatingSystemPriorityItems = schoolFlagged.filter(hasOutdatedOperatingSystem);
      const operatingSystems = topCounts(
        operatingSystemPriorityItems.map((entry) => entry.osHypervisor || "OS not recorded"),
        3,
      )
        .map((item) => `${item.label}: ${item.count}`)
        .join("; ");
      const locations = topCounts(
        schoolFlagged.map((entry) => entry.location || "Not recorded"),
        3,
      )
        .map((item) => `${item.label}: ${item.count}`)
        .join("; ");
      const warrantyProfile = topCounts(
        schoolFlagged.map((entry) => entry.warrantyStatus || "Not recorded"),
        3,
      )
        .map((item) => `${item.label}: ${item.count}`)
        .join("; ");
      const clientComputeItems = schoolItems.map((entry) => ({
          deviceCategory: entry.title,
          operatingSystem: entry.osHypervisor ?? null,
          manufacturer: entry.manufacturer ?? null,
          quantity: entry.currentQuantity ?? null,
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
      const networkManufacturerProfile = buildNetworkManufacturerProfile(schoolItems);
      const networkWifiProfile = buildNetworkWifiProfile(schoolItems);
      const ubiquitiUnifiProfile = buildUbiquitiUnifiProfile(schoolItems);
      const hpeArubaProfile = buildSupportedNetworkVendorProfile(schoolItems, "HPE Aruba");
      const ruckusProfile = buildSupportedNetworkVendorProfile(schoolItems, "Ruckus");
      const networkCoreSwitches = schoolItems
        .filter((entry) => entry.assetType === "CORE_SWITCH")
        .reduce((sum, entry) => sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1), 0);
      const networkFirewalls = schoolItems
        .filter((entry) => entry.assetType === "FIREWALL")
        .reduce((sum, entry) => sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1), 0);
      const hasAuthoritativeCyberEvidence = hasAuthoritativeCyberAuditEvidence(client.name);
      const continuityEvidenceItems = businessContinuityEvidenceItems(schoolItems, client.name);
      const businessContinuityControls =
        slug === "cyber"
          ? buildBackupDrControlStatuses(continuityEvidenceItems)
          : [];
      const businessContinuitySupplierProfile =
        slug === "cyber"
          ? buildBackupDrSupplierProfile(hasAuthoritativeCyberEvidence ? schoolItems : [])
          : { suppliers: [], multiPlatform: false };
      return {
        schoolName: client.name,
        total: schoolItems.length,
        flagged: schoolFlagged.length,
        warningCount: schoolItems.filter((entry) => entry.warnings.length > 0).length,
        inventoryProfile: inventoryProfile || "No audited items",
        priorityIssues: priorityIssues || "No flagged issues",
        operatingSystems: operatingSystems || "No OS support issue identified",
        locations: locations || "No flagged locations",
        warrantyProfile: warrantyProfile || "No flagged warranty status",
        brilliantBasics:
          slug === "cyber"
            ? buildBrilliantBasicsProfile(hasAuthoritativeCyberEvidence ? schoolItems : [])
            : [],
        clientComputePlatformBreakdown,
        clientComputeDeviceBreakdown,
        otherDeviceExamples: buildClientComputeOtherDeviceExamples(clientComputeItems),
        networkManufacturers: networkManufacturerProfile.manufacturers,
        networkWifiProfile,
        ubiquitiUnifiProfile,
        hpeArubaProfile,
        ruckusProfile,
        networkCoreSwitches,
        networkFirewalls,
        businessContinuityControls,
        businessContinuitySupplierProfile,
      };
    });
    const clientComputeItems = categoryItems.map((entry) => ({
        deviceCategory: entry.title,
        operatingSystem: entry.osHypervisor ?? null,
        manufacturer: entry.manufacturer ?? null,
        quantity: entry.currentQuantity ?? null,
      }));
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
    const clientComputeInsights =
      slug === "client-compute"
        ? {
            total: categoryItems.reduce(
              (sum, entry) =>
                sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1),
              0,
            ),
            laptops: clientComputeDeviceBreakdown.laptops,
            desktops: clientComputeDeviceBreakdown.desktops,
            tablets: clientComputeDeviceBreakdown.tablets,
            ipads: clientComputeDeviceBreakdown.ipads,
            chromebooks: clientComputeDeviceBreakdown.chromebooks,
            windows10: categoryItems
              .filter((entry) => /\bwindows\s*10\b|\bwin\s*10\b/i.test(entry.osHypervisor ?? ""))
              .reduce(
                (sum, entry) =>
                  sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1),
                0,
              ),
            warrantyExpired: categoryItems
              .filter((entry) => entry.warrantyStatus?.trim().toUpperCase() === "EXPIRED")
              .reduce(
                (sum, entry) =>
                  sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1),
                0,
              ),
            warrantyUnknown: categoryItems
              .filter((entry) => {
                const status = entry.warrantyStatus?.trim().toUpperCase();
                return !status || status === "UNKNOWN" || status === "NOT RECORDED";
              })
              .reduce(
                (sum, entry) =>
                  sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1),
                0,
              ),
          }
        : null;
    const networkManufacturerProfile = buildNetworkManufacturerProfile(categoryItems);
    const networkWifiProfile = buildNetworkWifiProfile(categoryItems);
    const ubiquitiUnifiProfile = buildUbiquitiUnifiProfile(categoryItems);
    const hpeArubaProfile = buildSupportedNetworkVendorProfile(categoryItems, "HPE Aruba");
    const ruckusProfile = buildSupportedNetworkVendorProfile(categoryItems, "Ruckus");
    const networkCoreSwitches = categoryItems
      .filter((entry) => entry.assetType === "CORE_SWITCH")
      .reduce((sum, entry) => sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1), 0);
    const networkFirewalls = categoryItems
      .filter((entry) => entry.assetType === "FIREWALL")
      .reduce((sum, entry) => sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1), 0);
    const themes =
      slug === "client-compute"
        ? [
            ...flaggedItems.reduce((counts, entry) => {
              const quantity =
                entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1;
              for (const reason of entry.reasons) {
                counts.set(reason, (counts.get(reason) ?? 0) + quantity);
              }
              return counts;
            }, new Map<string, number>()),
          ]
            .map(([label, count]) => ({ label, count }))
            .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label))
        : topCounts(flaggedItems.flatMap((entry) => entry.reasons));
    const authoritativeCategoryItems =
      slug === "cyber"
        ? categoryItems.filter((entry) => hasAuthoritativeCyberAuditEvidence(entry.schoolName))
        : categoryItems;
    const businessContinuitySupplierProfile =
      slug === "cyber"
        ? buildBackupDrSupplierProfile(authoritativeCategoryItems)
        : { suppliers: [], multiPlatform: false };
    if (slug === "network" && networkManufacturerProfile.mixed) {
      themes.unshift({
        label: `Mixed manufacturers across selected portfolio: ${networkManufacturerProfile.manufacturers.join(", ")}`,
        count: networkManufacturerProfile.manufacturers.length,
      });
    }
    if (slug === "cyber" && businessContinuitySupplierProfile.multiPlatform) {
      themes.unshift({
        label: `Business Continuity multi-platform management concern: ${businessContinuitySupplierProfile.suppliers.join(", ")}`,
        count: businessContinuitySupplierProfile.suppliers.length,
      });
    }
    const dataInfraInsights = slug === "data-infra" ? dataInfraReportInsights(categoryItems) : null;
    return {
      slug,
      dataInfraInsights,
      clientComputeInsights,
      warningCount:
        slug === "client-compute"
          ? categoryItems
              .filter((entry) => entry.warnings.length > 0)
              .reduce(
                (sum, entry) =>
                  sum + (entry.currentQuantity && entry.currentQuantity > 0 ? entry.currentQuantity : 1),
                0,
              )
          : categoryItems.filter((entry) => entry.warnings.length > 0).length,
      groups:
        slug === "data-infra"
          ? [
              { label: "Physical servers", count: dataInfraInsights?.physicalServers ?? 0 },
              { label: "Virtual machines", count: dataInfraInsights?.virtualMachines ?? 0 },
              { label: "SAN storage", count: dataInfraInsights?.sanStorage ?? 0 },
              { label: "SAN switches", count: dataInfraInsights?.sanSwitches ?? 0 },
            ]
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
            ? topCounts(categoryItems.map(cyberControlArea))
          : topCounts(
              categoryItems.map((entry) => entry.sourceSection || entry.assetType || entry.physicalVirtual || "Other"),
            ),
      themes: themes.slice(0, 8),
      schoolSummaries,
      networkManufacturers: networkManufacturerProfile.manufacturers,
      networkWifiProfile,
      ubiquitiUnifiProfile,
      hpeArubaProfile,
      ruckusProfile,
      businessContinuitySupplierProfile,
      networkCoreSwitches,
      networkFirewalls,
    };
  });
  const reportAllItems = CORE_CATEGORIES.flatMap((slug) =>
    roundRobin(
      withSchool.filter((entry) => entry.category === slug),
      clientIds,
      24,
    ),
  );
  const reportFlaggedItems = CORE_CATEGORIES.flatMap((slug) =>
    roundRobin(
      withSchool
        .filter((entry) => entry.category === slug && entry.flagged)
        .sort((a, b) => {
          if (slug !== "data-infra") return 0;
          const priority = (entry: typeof a) => {
            if (hasOutdatedOperatingSystem(entry)) return 0;
            if (entry.location || entry.schoolName) return 1;
            if (entry.warrantyStatus) return 2;
            return 3;
          };
          return priority(a) - priority(b);
        }),
      clientIds,
      20,
    ),
  );
  const coveredSchools = clients.map((client) => {
    const schoolItems = withSchool.filter((entry) => entry.clientId === client.id);
    return {
      name: client.name,
      totalAssets: schoolItems.length,
      flaggedItems: schoolItems.filter((entry) => entry.flagged).length,
    };
  });
  const assetInvestmentTotal = withSchool.reduce(
    (sum, entry) => sum + (entry.currentHardwareCost ?? 0) + (entry.currentSoftwareCost ?? 0),
    0,
  );
  const monthlyRunningCost = withSchool.reduce((sum, entry) => sum + (entry.currentMonthlyCost ?? 0), 0);

  return {
    data: {
      reportTitle: "Core Asset Inventory Report",
      clientName: `${clients.length} School Portfolio`,
      siteName: null,
      auditor: "Multi-site consolidated report",
      auditDate: new Date().toISOString(),
      summary,
      flaggedItems: reportFlaggedItems,
      allAssetItems: reportAllItems,
      assetInvestmentTotal: assetInvestmentTotal || null,
      monthlyRunningCost,
      cyberScore: {
        percentage: 0,
        displayScore: 0,
        displayMax: 0,
        overallPoints: 0,
        totalPoints: 0,
        answeredCount: 0,
        questionCount: 0,
        bonusPoints: 0,
        maxBonusPoints: 0,
        sections: [],
      },
      questionnaireAnswers: [],
      brilliantBasics: [],
      projects: [],
      estateTotals: {
        oldHardware: 0,
        oldSoftware: 0,
        oldSupport: 0,
        oldMonthly: monthlyRunningCost,
        newHardware: 0,
        newSoftware: 0,
        newSupport: 0,
        newMonthly: 0,
        additionalCapEx: 0,
        additionalMonthly: 0,
      },
      activeProjectCount: 0,
    },
    options: { coveredSchools, categoryStats },
  };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const reportType = body?.reportType;
  const rawClientIds: unknown[] = Array.isArray(body?.clientIds) ? body.clientIds : [];
  const requestedIds: string[] = [
    ...new Set(rawClientIds.filter((value): value is string => typeof value === "string" && value.length > 0)),
  ];
  if (!isReportType(reportType) || requestedIds.length < 1) {
    return NextResponse.json({ error: "Select a report type and at least one Client." }, { status: 400 });
  }

  const profile = await getCurrentProfile();
  const clients = await prisma.client.findMany({
    where: { id: { in: requestedIds }, ...getClientScopeWhere(profile) },
    select: { id: true, name: true, parentAccount: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  });
  if (clients.length !== requestedIds.length) {
    return NextResponse.json({ error: "One or more selected schools are not available to the current profile." }, { status: 403 });
  }

  const data = reportType === "compliance"
    ? await buildComplianceReport(requestedIds, clients)
    : await buildCoreReport(requestedIds, clients);
  return NextResponse.json({ reportType, ...data });
}
