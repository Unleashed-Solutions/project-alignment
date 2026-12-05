import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getWorkspacePeople } from "@/lib/current-profile";
import {
  resolveWorkspaceSelection, WorkspaceInputError, WORKSPACE_PERSON_COOKIE, WORKSPACE_WORKSTREAM_COOKIE,
} from "@/lib/workspace-identity";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid selection request." }, { status: 400 });
  }
  try {
    if (!body || typeof body !== "object") throw new WorkspaceInputError("Choose a person and workstream.");
    const selection = body as Record<string, unknown>;
    const identity = resolveWorkspaceSelection(await getWorkspacePeople(), selection.personKey, selection.workstream);
    const store = await cookies();
    const options = { path: "/", httpOnly: true, sameSite: "lax" as const, maxAge: 60 * 60 * 24 * 30 };
    store.set(WORKSPACE_PERSON_COOKIE, identity.person.key, options);
    store.set(WORKSPACE_WORKSTREAM_COOKIE, identity.workstream, options);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof WorkspaceInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    throw error;
  }
}
