import type { Client, Site } from "@prisma/client";
import {
  PRICEBOOK,
  matchCyberControlPricebook,
  quantityForPricebookUnit,
  type PricebookItem,
} from "@/lib/pricebook";
import { prisma } from "@/lib/prisma";
import { assignmentMaps, resolvePlacement } from "@/lib/product-consolidation";
import {
  findAssignmentSourceItem,
  type SolutionAssignmentSource,
} from "@/lib/solution-assignment-sources";

export interface AcronisProjectControlLine {
  id: string;
  source: string;
  controlArea: string;
  installed: boolean | null;
  status: string;
  riskRating: string;
  solutionSupplier: string | null;
  coverage: string | null;
  pricebookItem: PricebookItem | null;
  quantity: number;
  monthlyTotal: number;
  matchReason: string;
}

export interface AcronisProjectReport {
  clientName: string;
  scopeName: string;
  userQuantity: number;
  deviceQuantity: number;
  localDataTb: number;
  lines: AcronisProjectControlLine[];
  cyberPricebook: PricebookItem[];
  totals: {
    mappedControls: number;
    unmappedControls: number;
    monthly: number;
    yearOneRecurring: number;
  };
}

export { ACRONIS_PRODUCTS } from "@/lib/acronis-products";
import { ACRONIS_PRODUCTS } from "@/lib/acronis-products";

export const ACRONIS_PRICEBOOK = PRICEBOOK.filter((item) => ACRONIS_PRODUCTS.has(item.product));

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

function localDataForScope(client: Client, site: Site | null, sites: Site[]) {
  if (site) return site.totalLocalDataTb ?? 0;
  if (client.isMultiSite && sites.some((s) => s.totalLocalDataTb != null)) {
    return sites.reduce((sum, s) => sum + (s.totalLocalDataTb ?? 0), 0);
  }
  return client.totalLocalDataTb ?? 0;
}

export async function getAcronisProjectReport(clientId: string, siteId: string | null): Promise<AcronisProjectReport> {
  const [client, site, sites] = await Promise.all([
    prisma.client.findUniqueOrThrow({ where: { id: clientId } }),
    siteId ? prisma.site.findUniqueOrThrow({ where: { id: siteId } }) : Promise.resolve(null),
    prisma.site.findMany({ where: { clientId }, orderBy: { name: "asc" } }),
  ]);
  const where = siteId ? { clientId, siteId } : { clientId };
  const [allCyberControls, clientComputeAssets, assignments, microsoftAssignments] = await Promise.all([
    prisma.cyberControl.findMany({ where, orderBy: { controlArea: "asc" } }),
    prisma.clientComputeAsset.findMany({ where, select: { quantity: true } }),
    prisma.acronisProjectAssignment.findMany({ where: siteId ? { clientId, scopeId: siteId } : { clientId } }),
    prisma.microsoftProjectAssignment.findMany({ where: { ...(siteId ? { clientId, scopeId: siteId } : { clientId }), sourceType: "CYBER_CONTROL" } }),
  ]);
  // Only cyber controls placed in Acronis on the Product Consolidation board (or suggested there).
  const placementMaps = assignmentMaps(microsoftAssignments, assignments);
  const cyberControls = allCyberControls.filter(
    (control) => resolvePlacement(clientId, control, placementMaps.microsoft, placementMaps.acronis).placement === "ACRONIS"
  );

  const clientComputeQuantity = clientComputeAssets.reduce((sum, asset) => sum + (asset.quantity > 0 ? asset.quantity : 1), 0);
  const quantities = {
    users: usersForScope(client, site, sites),
    devices: devicesForScope(client, site, sites, clientComputeQuantity),
    localDataTb: localDataForScope(client, site, sites),
  };
  const siteNameById = new Map(sites.map((item) => [item.id, item.name]));

  const lines = cyberControls.map((control) => {
    const matched = matchCyberControlPricebook(control);
    const qty = quantityForPricebookUnit(matched.item, quantities);
    return {
      id: control.id,
      source: "Cyber Control",
      controlArea: control.controlArea,
      installed: control.installed,
      status: control.status,
      riskRating: control.riskRating,
      solutionSupplier: control.solutionSupplier,
      coverage: control.coverage,
      pricebookItem: matched.item,
      quantity: qty,
      monthlyTotal: matched.item?.chargeType === "monthly" ? matched.item.unitPrice * qty : 0,
      matchReason: matched.reason,
    };
  });

  const automaticCyberIds = new Set(cyberControls.map((control) => `CYBER_CONTROL:${control.siteId ?? clientId}:${control.id}`));
  const manualLines = (
    await Promise.all(
      assignments
        .filter((assignment) => !automaticCyberIds.has(`${assignment.sourceType}:${assignment.scopeId}:${assignment.sourceId}`))
        .map((assignment) =>
          findAssignmentSourceItem({
            clientId,
            scopeId: assignment.scopeId,
            sourceType: assignment.sourceType as SolutionAssignmentSource,
            sourceId: assignment.sourceId,
          })
        )
    )
  )
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({
      id: `${item.sourceType}-${item.scopeId}-${item.sourceId}`,
      source: item.source,
      controlArea: item.label,
      installed: null,
      status: item.status,
      riskRating: "NA",
      solutionSupplier: item.detail,
      coverage: item.siteId ? siteNameById.get(item.siteId) ?? null : null,
      pricebookItem: null,
      quantity: 1,
      monthlyTotal: 0,
      matchReason: "Manually assigned to Project Acronis for review/scoping.",
    }));

  const allLines = [...lines, ...manualLines];
  const monthly = allLines.reduce((sum, line) => sum + line.monthlyTotal, 0);
  return {
    clientName: client.name,
    scopeName: site?.name ?? (client.isMultiSite ? `${client.name} - all sites` : client.name),
    userQuantity: quantities.users,
    deviceQuantity: quantities.devices,
    localDataTb: quantities.localDataTb,
    lines: allLines,
    cyberPricebook: ACRONIS_PRICEBOOK,
    totals: {
      mappedControls: allLines.filter((line) => line.pricebookItem).length,
      unmappedControls: allLines.filter((line) => !line.pricebookItem).length,
      monthly,
      yearOneRecurring: monthly * 12,
    },
  };
}
