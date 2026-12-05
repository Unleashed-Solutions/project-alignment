export const WORKSTREAMS = [
  { key: "sales", label: "Sales" },
  { key: "marketing", label: "Marketing" },
  { key: "senior-leadership", label: "Senior leadership" },
] as const;

export type Workstream = (typeof WORKSTREAMS)[number]["key"];
export type WorkspaceFocus = "executive" | "technology" | "client-excellence" | "service-desk" | "commercial";
export type WorkspacePerson = { key: string; name: string; title: string; focus: WorkspaceFocus };
export const WORKSPACE_PERSON_COOKIE = "alignIqWorkspacePerson";
export const WORKSPACE_WORKSTREAM_COOKIE = "alignIqWorkstream";

export class WorkspaceInputError extends Error {}

const FOCUSES: WorkspaceFocus[] = ["executive", "technology", "client-excellence", "service-desk", "commercial"];

export function parseWorkspacePeople(raw: string): WorkspacePerson[] {
  let rows: unknown;
  try {
    rows = JSON.parse(raw);
  } catch {
    throw new WorkspaceInputError("Workspace people configuration is not valid JSON.");
  }
  if (!Array.isArray(rows) || !rows.length || rows.length > 50) {
    throw new WorkspaceInputError("Workspace people configuration must contain 1-50 people.");
  }
  const keys = new Set<string>();
  return rows.map((row: unknown) => {
    if (!row || typeof row !== "object") throw new WorkspaceInputError("Invalid workspace person.");
    const person = row as Record<string, unknown>;
    const focus = FOCUSES.find((candidate) => candidate === person.focus);
    if (
      typeof person.key !== "string" || !/^[a-z0-9-]{1,64}$/.test(person.key) || keys.has(person.key) ||
      typeof person.name !== "string" || !person.name.trim() || person.name.length > 120 ||
      typeof person.title !== "string" || !person.title.trim() || person.title.length > 120 ||
      !focus
    ) {
      throw new WorkspaceInputError("Invalid or duplicate workspace person configuration.");
    }
    keys.add(person.key);
    return { key: person.key, name: person.name.trim(), title: person.title.trim(), focus };
  });
}

export function resolveWorkspaceSelection(people: WorkspacePerson[], personKey: unknown, workstream: unknown) {
  const person = people.find((entry) => entry.key === personKey);
  const selectedWorkstream = WORKSTREAMS.find((entry) => entry.key === workstream);
  if (!person || !selectedWorkstream) throw new WorkspaceInputError("Choose a listed person and workstream.");
  return { person, workstream: selectedWorkstream.key, workstreamLabel: selectedWorkstream.label };
}
