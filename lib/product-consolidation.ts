import type { AcronisProjectAssignment, CyberControl, MicrosoftProjectAssignment } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACRONIS_PRODUCTS } from "@/lib/acronis-products";
import { matchCyberControlPricebook } from "@/lib/pricebook";
import { MICROSOFT_PROJECTS, NOT_MICROSOFT_KEY, suggestMicrosoftProjectKey, type MicrosoftProjectKey } from "@/lib/microsoft-project";

/**
 * Product Consolidation: every cyber control from the client's IT audit sits
 * in exactly one place, Microsoft, Acronis or not assigned. A consultant's
 * drag-and-drop decision wins; until then the control sits where the
 * automatic mapping suggests. The Microsoft and Acronis reports use the same
 * rules, so the board and the PowerPoints always agree.
 */
export type Placement = "MICROSOFT" | "ACRONIS" | "NONE";

export type ControlPlacement = {
  placement: Placement;
  microsoftKey: MicrosoftProjectKey | null;
  /** True when nobody has dragged it yet and this is the automatic suggestion. */
  suggested: boolean;
};

const MS_KEYS = new Set<string>(MICROSOFT_PROJECTS.map((p) => p.key));

export function itemKey(clientId: string, control: Pick<CyberControl, "id" | "siteId">) {
  return `${control.siteId ?? clientId}:${control.id}`;
}

export function resolvePlacement(
  clientId: string,
  control: CyberControl,
  microsoft: Map<string, Pick<MicrosoftProjectAssignment, "projectKey">>,
  acronis: Set<string>
): ControlPlacement {
  const key = itemKey(clientId, control);
  if (acronis.has(key)) return { placement: "ACRONIS", microsoftKey: null, suggested: false };
  const ms = microsoft.get(key);
  if (ms && MS_KEYS.has(ms.projectKey)) return { placement: "MICROSOFT", microsoftKey: ms.projectKey as MicrosoftProjectKey, suggested: false };
  if (ms) return { placement: "NONE", microsoftKey: null, suggested: false };

  const suggestedKey = suggestMicrosoftProjectKey(control);
  if (suggestedKey) return { placement: "MICROSOFT", microsoftKey: suggestedKey, suggested: true };
  const product = matchCyberControlPricebook(control).item?.product;
  if (product && ACRONIS_PRODUCTS.has(product)) return { placement: "ACRONIS", microsoftKey: null, suggested: true };
  return { placement: "NONE", microsoftKey: null, suggested: true };
}

export function assignmentMaps(
  microsoftRows: Pick<MicrosoftProjectAssignment, "sourceType" | "scopeId" | "sourceId" | "projectKey">[],
  acronisRows: Pick<AcronisProjectAssignment, "sourceType" | "scopeId" | "sourceId">[]
) {
  const microsoft = new Map(
    microsoftRows.filter((r) => r.sourceType === "CYBER_CONTROL").map((r) => [`${r.scopeId}:${r.sourceId}`, r])
  );
  const acronis = new Set(acronisRows.filter((r) => r.sourceType === "CYBER_CONTROL").map((r) => `${r.scopeId}:${r.sourceId}`));
  return { microsoft, acronis };
}

export async function getConsolidationBoard(clientId: string, siteId: string | null) {
  const where = siteId ? { clientId, siteId } : { clientId };
  const scopeWhere = siteId ? { clientId, scopeId: siteId } : { clientId };
  const [controls, msRows, acRows, sites] = await Promise.all([
    prisma.cyberControl.findMany({ where, orderBy: { controlArea: "asc" } }),
    prisma.microsoftProjectAssignment.findMany({ where: { ...scopeWhere, sourceType: "CYBER_CONTROL" } }),
    prisma.acronisProjectAssignment.findMany({ where: { ...scopeWhere, sourceType: "CYBER_CONTROL" } }),
    prisma.site.findMany({ where: { clientId }, select: { id: true, name: true } }),
  ]);
  const { microsoft, acronis } = assignmentMaps(msRows, acRows);
  const siteName = new Map(sites.map((s) => [s.id, s.name]));
  return controls.map((control) => {
    const p = resolvePlacement(clientId, control, microsoft, acronis);
    const product = matchCyberControlPricebook(control).item?.product ?? null;
    return {
      id: control.id,
      name: control.controlArea,
      supplier: control.solutionSupplier,
      coverage: control.coverage,
      installed: control.installed,
      status: control.status,
      riskRating: control.riskRating,
      flagged: control.flagged,
      siteName: control.siteId ? siteName.get(control.siteId) ?? null : null,
      acronisProduct: product && ACRONIS_PRODUCTS.has(product) ? product : null,
      ...p,
    };
  });
}

export type BoardControl = Awaited<ReturnType<typeof getConsolidationBoard>>[number];

/** Saves a drag-and-drop decision for one cyber control. */
export async function placeControl(control: CyberControl, placement: Placement, microsoftKey?: string | null) {
  const scopeId = control.siteId ?? control.clientId;
  const ids = { scopeId, sourceType: "CYBER_CONTROL", sourceId: control.id };
  const base = { clientId: control.clientId, siteId: control.siteId };
  const key = placement === "MICROSOFT" ? (microsoftKey && MS_KEYS.has(microsoftKey) ? microsoftKey : suggestMicrosoftProjectKey(control) ?? "basic-hardening") : NOT_MICROSOFT_KEY;

  await prisma.$transaction([
    placement === "ACRONIS"
      ? prisma.acronisProjectAssignment.upsert({ where: { scopeId_sourceType_sourceId: ids }, create: { ...ids, ...base }, update: base })
      : prisma.acronisProjectAssignment.deleteMany({ where: ids }),
    prisma.microsoftProjectAssignment.upsert({
      where: { scopeId_sourceType_sourceId: ids },
      create: { ...ids, ...base, projectKey: key },
      update: { ...base, projectKey: key },
    }),
  ]);
}
