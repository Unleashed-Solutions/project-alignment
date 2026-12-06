import { MARKETING_TOOLS, readMarketingDraft } from "@/lib/workspace-structures";
import { PROPOSAL_FIELD, readNativeProposal } from "@/lib/proposal";
import { WorkflowError } from "@/lib/workflow-input";

export const MAX_MARKETING_BODY_BYTES = 96000;
export const MAX_NATIVE_PROPOSAL_BODY_BYTES = 1000000;
export class MarketingError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export type MarketingDraftSummary = {
  id: string; toolKey: string; title: string; clientId: string | null; projectId: string | null;
  clientLabel: string | null; projectLabel: string | null; ownerLabel: string | null;
  status: string; revision: number; basedOnId: string | null; finalisedAt: string | null;
  createdAt: string; updatedAt: string;
};
export type MarketingDraftRecord = MarketingDraftSummary & { fields: Record<string, string> };
export type MarketingSave = {
  toolKey: string; title: string;
  clientId: string | null; projectId: string | null; fields: Record<string, string>;
} & ({ id: null; revision: null } | { id: string; revision: number });

export function marketingTool(key: unknown) {
  const tool = MARKETING_TOOLS.find((entry) => entry.key === key);
  if (!tool) throw new MarketingError("Choose a supported Marketing tool.");
  return tool;
}

function object(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new MarketingError("Invalid draft request.");
  return input as Record<string, unknown>;
}

export function marketingId(value: unknown): string {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw new MarketingError("Invalid draft or reference ID.");
  return value;
}

function nullableId(value: unknown) { return value == null || value === "" ? null : marketingId(value); }
export function marketingRevision(value: unknown) {
  if (!Number.isInteger(value) || typeof value !== "number" || value < 1 || value > 2147483646) throw new MarketingError("Reload the saved draft before updating it.");
  return value;
}

export function parseMarketingSave(input: unknown): MarketingSave {
  const data = object(input);
  if (Object.keys(data).some((key) => !["id", "revision", "toolKey", "title", "clientId", "projectId", "fields"].includes(key))) {
    throw new MarketingError("Unsupported draft fields.");
  }
  const tool = marketingTool(data.toolKey);
  if (typeof data.title !== "string" || !data.title.trim() || data.title.trim().length > 200) throw new MarketingError("Enter a title of 1-200 characters.");
  const id = nullableId(data.id);
  if (id) marketingRevision(data.revision);
  if (!id && data.revision != null) throw new MarketingError("A new draft cannot have a saved revision.");
  const incoming = object(data.fields);
  const keys = tool.sections.flatMap((section) => section.fields.map((field) => field.key));
  if (Object.keys(incoming).some((key) => !keys.includes(key))) throw new MarketingError("The draft contains fields not supported by this tool.");
  let fields: Record<string, string>;
  try { fields = readMarketingDraft(JSON.stringify(incoming), keys); }
  catch { throw new MarketingError(incoming[PROPOSAL_FIELD] !== undefined ? "Native assembly must be at most 750,000 characters; other draft fields must be text of at most 10,000 characters." : "Draft fields must be text of at most 10,000 characters each."); }
  if (!Object.values(fields).some((value) => value.trim())) throw new MarketingError("Add some user-authored draft content before saving.");
  const clientId = nullableId(data.clientId);
  const projectId = nullableId(data.projectId);
  if (projectId && (tool.key !== "proposals" || !clientId)) throw new MarketingError("Only a Client-associated proposal can reference a project.");
  if (fields[PROPOSAL_FIELD]) {
    try {
      const native = readNativeProposal(fields[PROPOSAL_FIELD]);
      if (native.clientId !== clientId || native.quote && native.quote.projectId !== projectId) throw new MarketingError("The native proposal belongs to another Client / project. Keep its original context or start a new draft.");
    } catch (error) { if (error instanceof WorkflowError) throw new MarketingError(error.message, error.status); throw error; }
  }
  const limit = fields[PROPOSAL_FIELD] ? MAX_NATIVE_PROPOSAL_BODY_BYTES : MAX_MARKETING_BODY_BYTES;
  if (new TextEncoder().encode(JSON.stringify(data)).byteLength > limit) throw new MarketingError("The draft exceeds its supported request size.", 413);
  const values = { toolKey: tool.key, title: data.title.trim(), clientId, projectId, fields };
  return id ? { ...values, id, revision: marketingRevision(data.revision) } : { ...values, id: null, revision: null };
}

export function parseMarketingWorkflow(input: unknown) {
  const data = object(input);
  if (Object.keys(data).some((key) => !["action", "revision"].includes(key)) || (data.action !== "finalise" && data.action !== "revise")) {
    throw new MarketingError("Choose Finalise or Revise.");
  }
  return { action: data.action, revision: marketingRevision(data.revision) };
}

export function browserMarketingDrafts(storage: Pick<Storage, "length" | "key">, toolKey: string) {
  const matches: { key: string; personKey: string; clientId: string }[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (!key?.startsWith('["align-iq-marketing-draft-v1",')) continue;
    let parts: unknown;
    try { parts = JSON.parse(key); } catch { continue; }
    if (!Array.isArray(parts) || parts.length !== 4 || parts[2] !== toolKey || !parts.every((part) => typeof part === "string")) continue;
    matches.push({ key, personKey: parts[1], clientId: parts[3] });
  }
  return matches;
}
