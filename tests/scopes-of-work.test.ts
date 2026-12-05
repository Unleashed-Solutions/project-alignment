import assert from "node:assert/strict";
import test from "node:test";
import { assertScopeHandover, parseScopeSave } from "../lib/scopes-of-work";
import { workflowHours, WorkflowError } from "../lib/workflow-input";
import { applyProjectScopeTemplate, PROJECT_SCOPE_TEMPLATES } from "../lib/project-scope-templates";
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
test("scope template application preserves manual delivery, pricing, effort and engineer fields", () => {
  const manual = { ...content, pricing: "Manual commercial note", assumptions: "Client input", exclusions: "Bespoke exclusion" };
  const selected = applyProjectScopeTemplate(manual, "def-p1");
  assert.equal(selected.projectType, "def-p1");
  assert.equal(selected.description, "Baseline, Pilot, UAT, Enhanced Settings, Roll Out, Snagging");
  for (const field of ["deliverables", "pricing", "assumptions", "exclusions", "tasks"] as const) assert.deepEqual(selected[field], manual[field]);
  const saved = parseScopeSave({ action: "save", title: "Demo", content: selected });
  assert.equal(saved.content.projectType, "def-p1");
  assert.throws(() => parseScopeSave({ action: "save", title: "Demo", content: { ...content, projectType: "unknown-type" } }), WorkflowError);
});
test("legacy financial and effort rules never become imported scope defaults", () => {
  const migration = applyProjectScopeTemplate({ ...content, pricing: "", tasks: [] }, "m365-mig");
  assert.equal(migration.description, "");
  assert.equal(migration.pricing, "");
  assert.deepEqual(migration.tasks, []);
  assert.ok(PROJECT_SCOPE_TEMPLATES.every(item => !/[£]|priced at|minimum charge|\d+ days?/i.test(item.description)));
});
