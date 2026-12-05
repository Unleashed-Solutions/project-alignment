import assert from "node:assert/strict";
import test from "node:test";
import { assertScopeHandover, parseScopeSave } from "../lib/scopes-of-work";
import { workflowHours, WorkflowError } from "../lib/workflow-input";
const content = { description: "Manual scope", deliverables: "User-entered deliverables", assumptions: "", exclusions: "", pricing: "", tasks: [{ title: "Manual task", description: "", hours: 1.5, engineerKey: null }] };
test("scope save preserves manual content and time without inventing prices/engineers", () => {
  const saved = parseScopeSave({ action: "save", title: "Demo scope", clientId: "demo-client", content });
  assert.deepEqual(saved.content, content);
  assertScopeHandover(saved.content, saved.clientId);
  assert.equal(saved.opportunityId, null);
});
test("partial drafts can be saved, but incomplete handover and invalid allocations are explicit", () => {
  const draft = parseScopeSave({ action: "save", title: "Demo", content: { ...content, description: "", tasks: [] } });
  assert.throws(() => assertScopeHandover(draft.content, draft.clientId), WorkflowError);
  assert.throws(() => assertScopeHandover({ ...content, tasks: [{ ...content.tasks[0], hours: null }] }, "demo-client"), WorkflowError);
  for (const value of [-1, Infinity, NaN, "2", 10001]) assert.throws(() => workflowHours(value), WorkflowError);
  assert.throws(() => parseScopeSave({ action: "save", title: "Demo", content, opportunityId: "project" }), WorkflowError);
  assert.throws(() => parseScopeSave({ action: "save", title: "Demo", content, ownerLabel: "Caller supplied" }), WorkflowError);
});
