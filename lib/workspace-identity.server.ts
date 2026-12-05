import "server-only";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import {
  parseWorkspacePeople, resolveWorkspaceSelection, WORKSPACE_PERSON_COOKIE, WORKSPACE_WORKSTREAM_COOKIE,
  WORKSTREAMS, type WorkspacePerson,
} from "@/lib/workspace-identity";

export async function getWorkspacePeople(): Promise<WorkspacePerson[]> {
  const configured = process.env.ALIGN_IQ_WORKSPACE_PEOPLE;
  if (configured !== undefined) return parseWorkspacePeople(configured);
  const profiles = await prisma.userProfile.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, role: true } });
  return profiles.map((profile) => ({
    key: profile.id, name: profile.name, title: "Local staff profile",
    focus: profile.role === "CEO" ? "executive" : "commercial",
  }));
}

// Presentation only: never changes the local access stub or attributes an authenticated identity.
export async function getWorkspaceIdentity() {
  const store = await cookies();
  const personKey = store.get(WORKSPACE_PERSON_COOKIE)?.value;
  const workstream = store.get(WORKSPACE_WORKSTREAM_COOKIE)?.value;
  if (!personKey || !workstream) return null;
  const people = await getWorkspacePeople();
  if (!people.some((person) => person.key === personKey) || !WORKSTREAMS.some((entry) => entry.key === workstream)) return null;
  return resolveWorkspaceSelection(people, personKey, workstream);
}
