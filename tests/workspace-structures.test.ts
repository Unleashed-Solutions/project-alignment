import assert from "node:assert/strict";
import test from "node:test";
import { parseWorkspacePeople, resolveWorkspaceSelection, WorkspaceInputError } from "../lib/workspace-identity";
import { marketingDraftKey, readMarketingDraft } from "../lib/workspace-structures";

const people = parseWorkspacePeople(JSON.stringify([
  { key: "demo-executive", name: "Demo Executive", title: "CEO", focus: "executive" },
  { key: "demo-engineer", name: "Demo Engineer", title: "Engineer", focus: "service-desk" },
]));

test("workstream does not force a title/focus, and unknown identities are rejected", () => {
  const selected = resolveWorkspaceSelection(people, "demo-executive", "marketing");
  assert.equal(selected.person.focus, "executive");
  assert.equal(selected.workstream, "marketing");
  assert.equal(resolveWorkspaceSelection(people, "demo-engineer", "senior-leadership").person.focus, "service-desk");
  assert.throws(() => resolveWorkspaceSelection(people, "missing", "sales"), WorkspaceInputError);
  assert.throws(() => resolveWorkspaceSelection(people, "demo-executive", "admin"), WorkspaceInputError);
});

test("invalid/duplicate private display configuration is surfaced, not defaulted", () => {
  assert.throws(() => parseWorkspacePeople("invalid"), WorkspaceInputError);
  assert.throws(() => parseWorkspacePeople("[]"), WorkspaceInputError);
  assert.throws(() => parseWorkspacePeople(JSON.stringify([people[0], people[0]])), WorkspaceInputError);
  assert.throws(() => parseWorkspacePeople(JSON.stringify([{ ...people[0], focus: "administrator" }])), WorkspaceInputError);
});

test("browser drafts remain separated by person, tool and account without ambiguous keys", () => {
  const base = marketingDraftKey("person-1", "proposals", "client-1");
  assert.notEqual(base, marketingDraftKey("person-2", "proposals", "client-1"));
  assert.notEqual(base, marketingDraftKey("person-1", "linkedin-posts", "client-1"));
  assert.notEqual(base, marketingDraftKey("person-1", "proposals", "client-2"));
  assert.notEqual(base, marketingDraftKey(undefined, "proposals", "client-1"));
});

test("load only known manual draft fields, preserving text and rejecting invalid stored values", () => {
  assert.deepEqual(readMarketingDraft('{"copy":"Manual text","unknown":"ignored"}', ["copy", "topic"]), { copy: "Manual text" });
  assert.throws(() => readMarketingDraft('{"copy":12}', ["copy"]));
  assert.throws(() => readMarketingDraft("[]", ["copy"]));
  assert.throws(() => readMarketingDraft(JSON.stringify({ copy: "a".repeat(10001) }), ["copy"]));
});
