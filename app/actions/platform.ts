"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { assertClientAccess, getPlatformScope } from "@/lib/platform-scope";
import {
  ACTIVITY_TYPE,
  CLOSED_STAGES,
  LICENCE_PLATFORM,
  PIPELINE_STAGE,
  PROJECT_SOURCE,
  SERVICES,
  STAGE_PROBABILITY,
  WORKSHOP_SERVICE_STATUS,
} from "@/lib/platform-constants";
import { syncVendor, type SyncSummary } from "@/lib/integrations/sync";
import { placeControl } from "@/lib/product-consolidation";
import { VENDOR_ORDER } from "@/lib/integrations/registry";
import type { VendorKey } from "@/lib/integrations/types";
import { canCreateServiceGap, parseManagedServiceChoices, ServiceChoiceError } from "@/lib/client-service-state";
import { getClientServiceStates } from "@/lib/client-services.server";
import { assertQuoting } from "@/lib/commercial";
import { WorkflowError } from "@/lib/workflow-input";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };

// ---------- helpers ----------

function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}
function req(fd: FormData, key: string, label = key) {
  const v = str(fd, key);
  if (!v) throw new UserError(`${label} is required.`);
  return v;
}
function num(fd: FormData, key: string) {
  const v = str(fd, key);
  if (v === null) return null;
  const n = Number(v.replace(/[£,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}
function date(fd: FormData, key: string) {
  const v = str(fd, key);
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}
function bool(fd: FormData, key: string) {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

class UserError extends Error {}

async function run(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    const id = await fn();
    revalidatePath("/", "layout");
    return { ok: true, ...(id ? { id } : {}) };
  } catch (error) {
    if (error instanceof Error && (error instanceof UserError || error instanceof WorkflowError || error.name === "ClientAccessError")) {
      return { ok: false, error: error.message };
    }
    console.error(error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

async function clientOf<T extends { clientId: string }>(record: T | null) {
  if (!record) throw new UserError("Record not found.");
  await assertClientAccess(record.clientId);
  return record;
}

// ---------- Contacts ----------

export async function saveContact(fd: FormData) {
  return run(async () => {
    const id = str(fd, "id");
    const clientId = req(fd, "clientId", "Client");
    await assertClientAccess(clientId);
    if (id) await clientOf(await prisma.contact.findUnique({ where: { id } }));
    const data = {
      clientId,
      firstName: req(fd, "firstName", "First name"),
      lastName: req(fd, "lastName", "Last name"),
      email: str(fd, "email"),
      phone: str(fd, "phone"),
      jobTitle: str(fd, "jobTitle"),
      isPrimary: bool(fd, "isPrimary"),
      marketingOptIn: bool(fd, "marketingOptIn"),
      notes: str(fd, "notes"),
    };
    const saved = id ? await prisma.contact.update({ where: { id }, data }) : await prisma.contact.create({ data });
    return saved.id;
  });
}

export async function deleteContact(id: string) {
  return run(async () => {
    await clientOf(await prisma.contact.findUnique({ where: { id } }));
    await prisma.contact.delete({ where: { id } });
  });
}

// ---------- Current services ----------

export async function saveClientService(fd: FormData) {
  return run(async () => {
    const clientId = req(fd, "clientId", "Client");
    await assertClientAccess(clientId);
    const serviceKey = req(fd, "serviceKey");
    const def = SERVICES.find((s) => s.key === serviceKey);
    if (!def) throw new UserError("Unknown service.");
    let statusData;
    if (def.category === "MANAGED_IT") {
      try {
        const choices = parseManagedServiceChoices(fd);
        statusData = {
          status: choices.status,
          presenceOverride: choices.presenceOverride === null ? null : choices.presenceOverride ? 1 : 0,
          providedByUnleashed: choices.providedByUnleashed === null ? null : choices.providedByUnleashed ? 1 : 0,
        };
      }
      catch (error) {
        if (error instanceof ServiceChoiceError) throw new UserError(error.message);
        throw error;
      }
    } else {
      const status = str(fd, "status");
      if (!status || !(WORKSHOP_SERVICE_STATUS.values.some((value) => value === status) || (serviceKey === "cto-foundations" && status === "AUDIT"))) {
        throw new UserError("Choose a valid workshop status.");
      }
      statusData = { status };
    }
    const data = {
      category: def.category,
      ...statusData,
      vendor: str(fd, "vendor"),
      product: str(fd, "product"),
      renewalDate: date(fd, "renewalDate"),
      notes: str(fd, "notes"),
    };
    await prisma.clientService.upsert({
      where: { clientId_serviceKey: { clientId, serviceKey } },
      create: { clientId, serviceKey, ...data },
      update: data,
    });
  });
}

/** Opens a flagged pipeline project for a managed service the client lacks or buys elsewhere. */
export async function createServiceGapProject(clientId: string, serviceKey: string) {
  return run(async () => {
    await assertClientAccess(clientId);
    const def = SERVICES.find((s) => s.key === serviceKey);
    if (!def || def.category !== "MANAGED_IT") throw new UserError("Unknown managed service.");
    const client = await prisma.client.findUnique({ where: { id: clientId }, select: { parentAccountId: true } });
    const existing = (await getClientServiceStates([clientId])).get(clientId)?.find((s) => s.serviceKey === serviceKey);
    if (!existing || !canCreateServiceGap(existing)) throw new UserError("Record Provided by Unleashed as No before flagging a service opportunity.");
    const { actorName } = await getPlatformScope();
    const project = await prisma.project.create({
      data: {
        name: existing.status === "PRESENT" ? `Review ${def.label} provision with Unleashed` : `Review ${def.label}`,
        description: `Provided by Unleashed explicitly recorded as No. Client presence: ${existing.status}.${existing.vendor ? ` Recorded vendor: ${existing.vendor}${existing.product ? ` (${existing.product})` : ""}.` : ""}`,
        clientId,
        parentAccountId: client?.parentAccountId ?? null,
        pipelineStage: "FLAGGED",
        probability: STAGE_PROBABILITY.FLAGGED,
        source: "SERVICE_GAP",
        owner: actorName,
      },
    });
    return project.id;
  });
}

// ---------- Licensing ----------

export async function saveLicence(fd: FormData) {
  return run(async () => {
    const id = str(fd, "id");
    const clientId = req(fd, "clientId", "Client");
    await assertClientAccess(clientId);
    if (id) await clientOf(await prisma.clientLicence.findUnique({ where: { id } }));
    const data = {
      clientId,
      platform: LICENCE_PLATFORM.parse(str(fd, "platform"), "MICROSOFT"),
      licenceType: req(fd, "licenceType", "Licence type"),
      quantity: Math.max(0, Math.round(num(fd, "quantity") ?? 1)),
      monthlyCost: num(fd, "monthlyCost"),
      renewalDate: date(fd, "renewalDate"),
      notes: str(fd, "notes"),
    };
    if (id) await prisma.clientLicence.update({ where: { id }, data });
    else await prisma.clientLicence.create({ data });
  });
}

export async function deleteLicence(id: string) {
  return run(async () => {
    await clientOf(await prisma.clientLicence.findUnique({ where: { id } }));
    await prisma.clientLicence.delete({ where: { id } });
  });
}

// ---------- Activity ----------

export async function logActivity(fd: FormData) {
  return run(async () => {
    const clientId = req(fd, "clientId", "Client");
    await assertClientAccess(clientId);
    const { actorName } = await getPlatformScope();
    await prisma.activity.create({
      data: {
        clientId,
        type: ACTIVITY_TYPE.parse(str(fd, "type"), "NOTE"),
        subject: req(fd, "subject", "Subject"),
        body: str(fd, "body"),
        owner: actorName,
        contactId: str(fd, "contactId"),
        projectId: str(fd, "projectId"),
        dueAt: date(fd, "dueAt"),
        occurredAt: date(fd, "occurredAt") ?? new Date(),
      },
    });
  });
}

export async function toggleActivity(id: string) {
  return run(async () => {
    const a = await clientOf(await prisma.activity.findUnique({ where: { id } }));
    await prisma.activity.update({ where: { id }, data: { completed: !a.completed } });
  });
}

// ---------- Pipeline (projects as opportunities) ----------

async function projectInScope(id: string) {
  const p = await prisma.project.findUnique({ where: { id } });
  if (!p || !p.clientId) throw new UserError("Project not found.");
  await assertClientAccess(p.clientId);
  return p;
}

export async function moveProjectStage(id: string, stage: string) {
  return run(async () => {
    const project = await projectInScope(id);
    const next = PIPELINE_STAGE.parse(stage, "LIVE_PROJECT");
    assertQuoting(next, project.pipelineStage, project.officialQuoteId);
    await prisma.project.update({
      where: { id },
      data: {
        pipelineStage: next,
        probability: STAGE_PROBABILITY[next],
        closedAt: CLOSED_STAGES.includes(next) ? new Date() : null,
        // Winning a deal makes it live delivery work.
        ...(next === "WON" ? { status: "ACTIVE" as const } : {}),
      },
    });
  });
}

export async function savePipelineProject(fd: FormData) {
  return run(async () => {
    const id = str(fd, "id");
    const stage = PIPELINE_STAGE.parse(str(fd, "pipelineStage"), "LIVE_PROJECT");
    const { actorName } = await getPlatformScope();
    const pipeline = {
      pipelineStage: stage,
      probability: num(fd, "probability") ?? STAGE_PROBABILITY[stage],
      expectedClose: date(fd, "expectedClose"),
      owner: str(fd, "owner") ?? actorName,
      ...(fd.has("capExCost") ? { capExCost: num(fd, "capExCost") } : {}),
      ...(fd.has("monthlyCost") ? { monthlyCost: num(fd, "monthlyCost") } : {}),
      closedAt: CLOSED_STAGES.includes(stage) ? new Date() : null,
    };
    if (id) {
      const project = await projectInScope(id);
      assertQuoting(stage, project.pipelineStage, project.officialQuoteId);
      await prisma.project.update({ where: { id }, data: { name: req(fd, "name", "Name"), ...pipeline } });
      return id;
    }
    const clientId = req(fd, "clientId", "Client");
    assertQuoting(stage, null, null);
    await assertClientAccess(clientId);
    const client = await prisma.client.findUnique({ where: { id: clientId }, select: { parentAccountId: true } });
    const project = await prisma.project.create({
      data: {
        name: req(fd, "name", "Name"),
        description: str(fd, "description"),
        clientId,
        parentAccountId: client?.parentAccountId ?? null,
        source: PROJECT_SOURCE.parse(str(fd, "source"), "MANUAL"),
        ...pipeline,
      },
    });
    return project.id;
  });
}

// ---------- Product Consolidation ----------

export async function placeCyberControl(controlId: string, placement: string, microsoftKey?: string | null) {
  return run(async () => {
    const control = await clientOf(await prisma.cyberControl.findUnique({ where: { id: controlId } }));
    const target = placement === "MICROSOFT" || placement === "ACRONIS" ? placement : "NONE";
    await placeControl(control, target, microsoftKey);
  });
}

// ---------- Visibility ----------

export async function saveConnection(fd: FormData) {
  return run(async () => {
    const clientId = req(fd, "clientId", "Client");
    await assertClientAccess(clientId);
    const vendor = req(fd, "vendor") as VendorKey;
    if (!VENDOR_ORDER.includes(vendor)) throw new UserError("Unknown platform.");
    const externalId = str(fd, "externalId");
    await prisma.integrationConnection.upsert({
      where: { vendor_clientId: { vendor, clientId } },
      create: { vendor, clientId, externalId, enabled: !!externalId },
      update: { externalId, enabled: !!externalId },
    });
  });
}

export async function runVendorSync(vendor: VendorKey): Promise<SyncSummary | { error: string }> {
  if (!VENDOR_ORDER.includes(vendor)) return { error: "Unknown platform." };
  const { clientIds } = await getPlatformScope();
  const summary = await syncVendor(vendor, clientIds);
  revalidatePath("/", "layout");
  return summary;
}
