import type { Client, Site } from "@prisma/client";
import { buildDataInfraBreakdown } from "@/lib/inventory-breakdown";
import {
  PRICEBOOK,
  edgeSwitchProduct,
  matchCyberControlPricebook,
  pricebookItem,
  quantityForPricebookUnit,
  type PricebookItem,
} from "@/lib/pricebook";
import { prisma } from "@/lib/prisma";
import {
  dataInfraReplacementRecommendation,
  existingModelLabel,
  networkReplacementRecommendation,
} from "@/lib/replacement-recommendations";

export { PRICEBOOK } from "@/lib/pricebook";
export type { BudgetChargeType, PricebookItem } from "@/lib/pricebook";

export interface BudgetLine extends PricebookItem {
  quantity: number;
  total: number;
  basis: string;
}

export interface UnpricedFinding {
  area: string;
  label: string;
  quantity: number;
  reason: string;
}

export type BudgetAreaKey = "data-infra" | "network" | "cyber" | "client-compute" | "projects";

export interface BrilliantBasicsPriority {
  controlArea: string;
  status: string | null;
  installed: boolean | null;
  priorityReason: string;
}

export interface BudgetArea {
  key: BudgetAreaKey;
  label: string;
  flaggedCount: number;
  oneOffLines: BudgetLine[];
  monthlyLines: BudgetLine[];
  unpricedFindings: UnpricedFinding[];
  totals: {
    oneOff: number;
    monthly: number;
    yearOne: number;
  };
}

export interface BudgetReport {
  clientName: string;
  scopeName: string;
  userQuantity: number;
  deviceQuantity: number;
  localDataTb: number;
  flaggedItemCount: number;
  areaBudgets: BudgetArea[];
  brilliantBasicsPriorities: BrilliantBasicsPriority[];
  oneOffLines: BudgetLine[];
  monthlyLines: BudgetLine[];
  unpricedFindings: UnpricedFinding[];
  pricebook: PricebookItem[];
  totals: {
    oneOff: number;
    monthly: number;
    yearOne: number;
  };
}


function quantity(value: number | null | undefined, fallback = 1) {
  return value && value > 0 ? value : fallback;
}

function addLine(lines: BudgetLine[], product: string, quantityValue: number, basis: string) {
  if (quantityValue <= 0) return;
  const item = pricebookItem(product);
  lines.push({
    ...item,
    quantity: quantityValue,
    total: item.unitPrice * quantityValue,
    basis,
  });
}

function flagReasonText(asset: { flagReasons?: string | null; warnReasons?: string | null }): string | null {
  const reasons = [asset.flagReasons, asset.warnReasons]
    .filter(Boolean)
    .join("; ")
    .trim();
  return reasons ? `Reasons flagged: ${reasons}` : null;
}

function withFlagReasons(basis: string, asset: { flagReasons?: string | null; warnReasons?: string | null }): string {
  return [basis, flagReasonText(asset)].filter(Boolean).join(" ");
}

function addCustomLine(
  lines: BudgetLine[],
  section: string,
  product: string,
  chargeType: "one-off" | "monthly",
  quantityValue: number,
  unitPrice: number,
  basis: string
) {
  if (quantityValue <= 0 || unitPrice <= 0) return;
  lines.push({
    section,
    product,
    unit: "Each",
    unitPrice,
    chargeType,
    quantity: quantityValue,
    total: unitPrice * quantityValue,
    basis,
  });
}

function costedProjectSourceKey(task: { sourceCategory: string | null; sourceItemId: string | null }) {
  return task.sourceCategory && task.sourceItemId ? `${task.sourceCategory}:${task.sourceItemId}` : null;
}

function classifyDataInfra(asset: {
  serverName: string;
  physicalVirtual: string | null;
  manufacturer: string | null;
  model: string | null;
  roleWorkload: string | null;
  sourceSection?: string | null;
  currentQuantity?: number | null;
}) {
  const breakdown = buildDataInfraBreakdown([{ ...asset, currentQuantity: 1 }]);
  if (breakdown.sanSwitches > 0) return "san-switch";
  if (breakdown.sanStorage > 0) return "san-storage";
  if (breakdown.virtualMachines > 0) return "virtual-server";
  return "physical-server";
}

function localDataForScope(client: Client, site: Site | null, sites: Site[]) {
  if (site) return site.totalLocalDataTb ?? 0;
  if (client.isMultiSite && sites.some((s) => s.totalLocalDataTb != null)) {
    return sites.reduce((sum, s) => sum + (s.totalLocalDataTb ?? 0), 0);
  }
  return client.totalLocalDataTb ?? 0;
}

function usersForScope(client: Client, site: Site | null, sites: Site[]) {
  if (site) return (site.staffCount ?? 0) + (site.studentCount ?? 0);
  if (client.userCount || client.mailboxCount) return client.userCount ?? client.mailboxCount ?? 0;
  if (client.isMultiSite) return sites.reduce((sum, s) => sum + (s.staffCount ?? 0) + (s.studentCount ?? 0), 0);
  return (client.staffCount ?? 0) + (client.studentCount ?? 0);
}

function devicesForScope(client: Client, site: Site | null, sites: Site[], clientComputeQuantity: number) {
  if (site) return site.deviceCount ?? clientComputeQuantity;
  if (client.deviceCount) return client.deviceCount;
  if (client.isMultiSite) {
    const siteDeviceCount = sites.reduce((sum, s) => sum + (s.deviceCount ?? 0), 0);
    if (siteDeviceCount > 0) return siteDeviceCount;
  }
  return clientComputeQuantity;
}

function createAreaBudget(key: BudgetAreaKey, label: string): BudgetArea {
  return {
    key,
    label,
    flaggedCount: 0,
    oneOffLines: [],
    monthlyLines: [],
    unpricedFindings: [],
    totals: { oneOff: 0, monthly: 0, yearOne: 0 },
  };
}

function finaliseAreaBudget(area: BudgetArea): BudgetArea {
  const oneOff = area.oneOffLines.reduce((sum, line) => sum + line.total, 0);
  const monthly = area.monthlyLines.reduce((sum, line) => sum + line.total, 0);
  return {
    ...area,
    totals: {
      oneOff,
      monthly,
      yearOne: oneOff + monthly * 12,
    },
  };
}

function isCyberBudgetControl(control: { installed: boolean | null; status: string | null }) {
  return control.installed === false || control.status === "IN_PROGRESS";
}

function isBrilliantBasicControl(control: { partOfBrilliantBasics: boolean | null }) {
  return control.partOfBrilliantBasics === true;
}

export async function getBudgetReport(clientId: string, siteId: string | null): Promise<BudgetReport> {
  const [client, site, sites] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId } }),
    siteId ? prisma.site.findUniqueOrThrow({ where: { id: siteId } }) : Promise.resolve(null),
    prisma.site.findMany({ where: { clientId }, orderBy: { name: "asc" } }),
  ]);
  const where = siteId ? { clientId, siteId } : { clientId };
  const [allClientComputeAssets, dataInfraAssets, networkAssets, clientComputeAssets, cyberControls, costedProjects] = await Promise.all([
    prisma.clientComputeAsset.findMany({ where }),
    prisma.dataInfraAsset.findMany({ where: { ...where, flagged: true } }),
    prisma.networkAsset.findMany({ where: { ...where, flagged: true } }),
    prisma.clientComputeAsset.findMany({ where: { ...where, flagged: true } }),
    prisma.cyberControl.findMany({
      where: {
        ...where,
        OR: [
          { installed: false },
          { status: "IN_PROGRESS" },
        ],
      },
    }),
    prisma.project.findMany({
      where,
      include: { tasks: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const clientComputeQuantity = allClientComputeAssets.reduce((sum, asset) => sum + quantity(asset.quantity), 0);
  const userQuantity = usersForScope(client, site, sites);
  const deviceQuantity = devicesForScope(client, site, sites, clientComputeQuantity);
  const localDataTb = localDataForScope(client, site, sites);
  const dataInfraBudget = createAreaBudget("data-infra", "Data infrastructure");
  const networkBudget = createAreaBudget("network", "Network infrastructure");
  const cyberBudget = createAreaBudget("cyber", "Cyber controls");
  const clientComputeBudget = createAreaBudget("client-compute", "Client compute");
  const projectBudget = createAreaBudget("projects", "Costed projects");
  const costedProjectSourceKeys = new Set(
    costedProjects.flatMap((project) =>
      project.tasks
        .filter((task) => {
          const qty = quantity(task.newQuantity);
          const oneOff = ((task.newHardwareCost ?? 0) + (task.newSoftwareCost ?? 0) + (task.newSupportCost ?? 0)) * qty;
          const monthly = (task.newMonthlyCost ?? 0) * qty;
          return oneOff > 0 || monthly > 0;
        })
        .map(costedProjectSourceKey)
        .filter((key): key is string => Boolean(key))
    )
  );

  dataInfraBudget.flaggedCount = dataInfraAssets.length;
  networkBudget.flaggedCount = networkAssets.length;
  cyberBudget.flaggedCount = cyberControls.length;
  clientComputeBudget.flaggedCount = clientComputeAssets.reduce((sum, asset) => sum + quantity(asset.quantity), 0);

  for (const asset of dataInfraAssets.filter((asset) => classifyDataInfra(asset) === "physical-server" && !costedProjectSourceKeys.has(`DATA_INFRA:${asset.id}`))) {
    const replacement = dataInfraReplacementRecommendation(asset);
    addLine(
      dataInfraBudget.oneOffLines,
      replacement?.product ?? "Physical Server",
      quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      withFlagReasons(
        replacement?.description ?? `${existingModelLabel(asset.serverName, asset.manufacturer, asset.model)} is flagged for replacement`,
        asset
      )
    );
  }

  const virtualServerQty = dataInfraAssets
    .filter((asset) => classifyDataInfra(asset) === "virtual-server" && !costedProjectSourceKeys.has(`DATA_INFRA:${asset.id}`))
    .reduce((sum, asset) => sum + quantity(asset.currentQuantity), 0);
  if (virtualServerQty > 0) {
    dataInfraBudget.unpricedFindings.push({
      area: "Data Infrastructure",
      label: "Virtual server OS remediation",
      quantity: virtualServerQty,
      reason: `Virtual server OS upgrades are flagged, but no licence/labour price has been supplied yet. ${dataInfraAssets.filter((asset) => classifyDataInfra(asset) === "virtual-server").map(flagReasonText).filter(Boolean).join(" ")}`,
    });
  }

  for (const label of [
    ["SAN switches", "san-switch"],
    ["SAN storage", "san-storage"],
  ] as const) {
    const count = dataInfraAssets
      .filter((asset) => classifyDataInfra(asset) === label[1])
      .filter((asset) => !costedProjectSourceKeys.has(`DATA_INFRA:${asset.id}`))
      .reduce((sum, asset) => sum + quantity(asset.currentQuantity), 0);
    if (count > 0) {
      dataInfraBudget.unpricedFindings.push({
        area: "Data Infrastructure",
        label: label[0],
        quantity: count,
        reason: `These items are flagged, but no SAN replacement price has been supplied yet. ${dataInfraAssets.filter((asset) => classifyDataInfra(asset) === label[1]).map(flagReasonText).filter(Boolean).join(" ")}`,
      });
    }
  }

  const firewallCount = networkAssets.filter((asset) => asset.assetType === "FIREWALL").length;

  for (const asset of networkAssets.filter((asset) => asset.assetType === "CORE_SWITCH" && !costedProjectSourceKeys.has(`NETWORK:${asset.id}`))) {
    const replacement = networkReplacementRecommendation(asset, { firewallCount });
    addLine(
      networkBudget.oneOffLines,
      replacement?.product ?? "Ubiquiti Pro Max 48 PoE Core Switch",
      quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      withFlagReasons(
        replacement?.description ?? `${existingModelLabel(asset.name, asset.manufacturer, asset.model)} is flagged for replacement`,
        asset
      )
    );
  }

  for (const asset of networkAssets.filter((asset) => asset.assetType === "EDGE_SWITCH" && !costedProjectSourceKeys.has(`NETWORK:${asset.id}`))) {
    const replacement = networkReplacementRecommendation(asset, { firewallCount });
    const fallback = edgeSwitchProduct(asset.portCount, asset.model);
    addLine(
      networkBudget.oneOffLines,
      replacement?.product ?? fallback.product,
      quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? fallback.qtyMultiplier),
      withFlagReasons(
        replacement?.description ?? `${existingModelLabel(asset.name, asset.manufacturer, asset.model)}${asset.portCount ? ` (${asset.portCount} ports)` : ""} is flagged`,
        asset
      )
    );
  }

  for (const asset of networkAssets.filter((asset) => asset.assetType === "FIREWALL" && !costedProjectSourceKeys.has(`NETWORK:${asset.id}`))) {
    const replacement = networkReplacementRecommendation(asset, { firewallCount });
    addLine(
      networkBudget.oneOffLines,
      replacement?.product ?? "Smoothwall 10Gb Firewall",
      firewallCount < 2 ? 1 : quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      withFlagReasons(
        replacement?.description ?? `${existingModelLabel(asset.name, asset.manufacturer, asset.model)} is flagged for replacement`,
        asset
      )
    );
  }

  for (const asset of networkAssets.filter((asset) => asset.assetType === "WIFI_AP" && !costedProjectSourceKeys.has(`NETWORK:${asset.id}`))) {
    const replacement = networkReplacementRecommendation(asset, { firewallCount });
    addLine(
      networkBudget.oneOffLines,
      replacement?.product ?? "Ubiquiti U7 Pro",
      quantity(asset.currentQuantity) * (replacement?.quantityMultiplier ?? 1),
      withFlagReasons(
        replacement?.description ?? `${existingModelLabel(asset.name, asset.manufacturer, asset.model)} is flagged for replacement`,
        asset
      )
    );
  }

  const brilliantBasicsPriorities = cyberControls
    .filter(isBrilliantBasicControl)
    .map((control) => ({
      controlArea: control.controlArea,
      status: control.status,
      installed: control.installed,
      priorityReason: `${control.controlArea} is part of Brilliant Basics and is ${control.installed === false ? "not installed" : "partially implemented"}.`,
    }));

  for (const control of cyberControls.filter(isCyberBudgetControl)) {
    const match = matchCyberControlPricebook({
      controlArea: control.controlArea,
      solutionSupplier: control.solutionSupplier,
      coverage: [control.coverage, control.actionsRequired, control.evidenceNotes].filter(Boolean).join(" "),
    });
    const pricebookItem = match.item;
    const itemQuantity = quantityForPricebookUnit(pricebookItem, { users: userQuantity, devices: deviceQuantity, localDataTb });
    if (pricebookItem && itemQuantity > 0 && pricebookItem.chargeType === "monthly") {
      cyberBudget.monthlyLines.push({
        ...pricebookItem,
        quantity: itemQuantity,
        total: pricebookItem.unitPrice * itemQuantity,
        basis: withFlagReasons(`${control.controlArea} (${control.installed === false ? "No" : "Partial"}) - ${match.reason}`, control),
      });
    } else {
      cyberBudget.unpricedFindings.push({
        area: "Cyber Controls",
        label: control.controlArea,
        quantity: 1,
        reason: pricebookItem
          ? withFlagReasons(`Matched ${pricebookItem.product}, but no ${pricebookItem.unit.toLowerCase()} quantity is available for this scope.`, control)
          : withFlagReasons(match.reason, control),
      });
    }
  }

  const clientComputeQty = clientComputeAssets.reduce((sum, asset) => sum + quantity(asset.quantity), 0);
  if (clientComputeQty > 0) {
    clientComputeBudget.unpricedFindings.push({
      area: "Client Compute",
      label: "Flagged client compute devices",
      quantity: clientComputeQty,
      reason: `Client devices are flagged, but no laptop/desktop replacement price has been supplied yet. ${clientComputeAssets.map(flagReasonText).filter(Boolean).join(" ")}`,
    });
  }

  for (const project of costedProjects) {
    if ((project.capExCost ?? 0) > 0) {
      addCustomLine(
        projectBudget.oneOffLines,
        "Projects",
        project.name,
        "one-off",
        1,
        project.capExCost ?? 0,
        project.description || "Project-level one-off cost assigned in Projects"
      );
    }
    if ((project.monthlyCost ?? 0) > 0) {
      addCustomLine(
        projectBudget.monthlyLines,
        "Projects",
        project.name,
        "monthly",
        1,
        project.monthlyCost ?? 0,
        project.description || "Project-level monthly cost assigned in Projects"
      );
    }

    for (const task of project.tasks) {
      const qty = quantity(task.newQuantity);
      const oneOffUnit = (task.newHardwareCost ?? 0) + (task.newSoftwareCost ?? 0) + (task.newSupportCost ?? 0);
      const monthlyUnit = task.newMonthlyCost ?? 0;
      const basis = [project.name, task.description || task.sourceCategory?.replace(/_/g, " ") || "Project task cost"]
        .filter(Boolean)
        .join(" - ");

      addCustomLine(projectBudget.oneOffLines, "Projects", task.title, "one-off", qty, oneOffUnit, basis);
      addCustomLine(projectBudget.monthlyLines, "Projects", task.title, "monthly", qty, monthlyUnit, basis);
    }
  }

  projectBudget.flaggedCount = projectBudget.oneOffLines.length + projectBudget.monthlyLines.length;

  const areaBudgets = [
    finaliseAreaBudget(dataInfraBudget),
    finaliseAreaBudget(networkBudget),
    finaliseAreaBudget(cyberBudget),
    finaliseAreaBudget(clientComputeBudget),
    finaliseAreaBudget(projectBudget),
  ];
  const oneOffLines = areaBudgets.flatMap((area) => area.oneOffLines);
  const monthlyLines = areaBudgets.flatMap((area) => area.monthlyLines);
  const unpricedFindings = areaBudgets.flatMap((area) => area.unpricedFindings);
  const oneOff = oneOffLines.reduce((sum, line) => sum + line.total, 0);
  const monthly = monthlyLines.reduce((sum, line) => sum + line.total, 0);
  return {
    clientName: client.name,
    scopeName: site?.name ?? (client.isMultiSite ? `${client.name} - all sites` : client.name),
    userQuantity,
    deviceQuantity,
    localDataTb,
    flaggedItemCount: areaBudgets.reduce((sum, area) => sum + area.flaggedCount, 0),
    areaBudgets,
    brilliantBasicsPriorities,
    oneOffLines,
    monthlyLines,
    unpricedFindings,
    pricebook: PRICEBOOK,
    totals: {
      oneOff,
      monthly,
      yearOne: oneOff + monthly * 12,
    },
  };
}
