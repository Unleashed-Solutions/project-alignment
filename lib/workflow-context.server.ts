import "server-only";
import { getPlatformScope } from "@/lib/platform-scope";
import { getWorkspaceIdentity } from "@/lib/current-profile";
import { getWorkspacePeople } from "@/lib/workspace-identity.server";
import { WorkflowError } from "@/lib/workflow-input";

export async function getWorkflowContext() {
  const [scope, identity, people] = await Promise.all([getPlatformScope(), getWorkspaceIdentity(), getWorkspacePeople()]);
  const routing: Partial<Record<"FIRST" | "SECOND" | "THIRD", string>> = {};
  if (process.env.ALIGN_IQ_SUPPORT_ROUTING !== undefined) {
    let raw: unknown;
    try { raw = JSON.parse(process.env.ALIGN_IQ_SUPPORT_ROUTING); }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; throw new WorkflowError("Support routing configuration is invalid JSON.", 500); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new WorkflowError("Support routing configuration is invalid.", 500);
    for (const [line, key] of Object.entries(raw)) {
      if ((line !== "FIRST" && line !== "SECOND" && line !== "THIRD") || typeof key !== "string" || !people.some(person => person.key === key)) throw new WorkflowError("Support routing must reference configured display identities.", 500);
      routing[line] = key;
    }
  }
  const helpline = process.env.ALIGN_IQ_SUPPORT_HELPLINE ?? "";
  if (helpline.length > 120) throw new WorkflowError("Support helpline configuration is invalid.", 500);
  return { ...scope, people, routing, helpline, attribution: identity?.person.name ?? scope.actorName };
}
export function assignedEngineer(key: string | null, people: Awaited<ReturnType<typeof getWorkspacePeople>>) {
  if (!key) return { engineerKey: null, engineerLabel: null };
  const person = people.find((entry) => entry.key === key);
  if (!person) throw new WorkflowError("The selected engineer is unavailable. Reselect a staff display profile.");
  return { engineerKey: key, engineerLabel: person.name };
}
