import "server-only";
import { getPlatformScope } from "@/lib/platform-scope";
import { getWorkspaceIdentity } from "@/lib/current-profile";
import { getWorkspacePeople } from "@/lib/workspace-identity.server";
import { WorkflowError } from "@/lib/workflow-input";

export async function getWorkflowContext() {
  const [scope, identity, people] = await Promise.all([getPlatformScope(), getWorkspaceIdentity(), getWorkspacePeople()]);
  return { ...scope, people, attribution: identity?.person.name ?? scope.actorName };
}
export function assignedEngineer(key: string | null, people: Awaited<ReturnType<typeof getWorkspacePeople>>) {
  if (!key) return { engineerKey: null, engineerLabel: null };
  const person = people.find((entry) => entry.key === key);
  if (!person) throw new WorkflowError("The selected engineer is unavailable. Reselect a staff display profile.");
  return { engineerKey: key, engineerLabel: person.name };
}
