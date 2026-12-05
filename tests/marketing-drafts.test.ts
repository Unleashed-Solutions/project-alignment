import assert from "node:assert/strict";
import test from "node:test";
import { browserMarketingDrafts, MarketingError, parseMarketingSave, parseMarketingWorkflow } from "../lib/marketing-drafts";
import { marketingDraftKey } from "../lib/workspace-structures";
import { readMarketingRequest } from "../lib/marketing-http";

test("all four tools accept bounded user-authored fields without inventing prices or associations", () => {
  for (const [toolKey, field] of [["proposals", "context"], ["linkedin-posts", "copy"], ["email-campaigns", "subject"], ["sales-collateral", "purpose"]]) {
    const saved = parseMarketingSave({ toolKey, title: "Demo manual draft", fields: { [field]: "User-written text" } });
    assert.equal(saved.id, null);
    assert.equal(saved.revision, null);
    assert.equal(saved.clientId, null);
    assert.equal(saved.projectId, null);
    assert.deepEqual(saved.fields, { [field]: "User-written text" });
  }
});

test("saved revision and field validation rejects invalid/stale-shaped writes", () => {
  const base = { toolKey: "proposals", title: "Demo", fields: { context: "Manual input" } };
  assert.equal(parseMarketingSave({ ...base, id: "demo-id", revision: 3 }).revision, 3);
  for (const bad of [
    { ...base, id: "demo-id" }, { ...base, revision: 1 }, { ...base, title: " " },
    { ...base, fields: { context: 12 } }, { ...base, fields: { context: "x".repeat(10001) } },
    { ...base, fields: { unsupported: "text" } }, { ...base, fields: {} },
    { ...base, status: "FINALISED" }, { ...base, toolKey: "unsupported" },
    { ...base, clientId: null, projectId: "project-1" },
    { ...base, toolKey: "email-campaigns", fields: { subject: "Demo" }, clientId: "client-1", projectId: "project-1" },
  ]) assert.throws(() => parseMarketingSave(bad), MarketingError);
});

test("workflow accepts only explicit finalise/revise of a saved revision", () => {
  assert.deepEqual(parseMarketingWorkflow({ action: "finalise", revision: 1 }), { action: "finalise", revision: 1 });
  assert.deepEqual(parseMarketingWorkflow({ action: "revise", revision: 2 }), { action: "revise", revision: 2 });
  assert.throws(() => parseMarketingWorkflow({ action: "send", revision: 1 }), MarketingError);
  assert.throws(() => parseMarketingWorkflow({ action: "finalise", revision: 0 }), MarketingError);
  assert.throws(() => parseMarketingWorkflow({ action: "finalise", revision: 1, approved: true }), MarketingError);
});

test("browser recovery locates older person/account copies without touching storage", () => {
  const keys = [
    marketingDraftKey("old-person", "proposals", "client-1"),
    marketingDraftKey(undefined, "proposals", ""),
    marketingDraftKey("old-person", "email-campaigns", "client-1"),
    '["align-iq-marketing-draft-v1",12,"proposals","client-1"]',
    "unrelated-browser-data",
  ];
  const storage = { length: keys.length, key: (index: number) => keys[index] ?? null };
  const found = browserMarketingDrafts(storage, "proposals");
  assert.equal(found.length, 2);
  assert.equal(found[0].personKey, "old-person");
  assert.equal(found[0].clientId, "client-1");
  assert.equal(keys.length, 5);
});

test("request parser preserves Unicode but rejects malformed and actual oversized bodies", async () => {
  const valid = new Request("http://localhost/api/marketing-drafts", { method: "POST", body: JSON.stringify({ text: String.fromCodePoint(0x1f600) }) });
  assert.deepEqual(await readMarketingRequest(valid), { text: String.fromCodePoint(0x1f600) });
  await assert.rejects(() => readMarketingRequest(new Request("http://localhost/api/marketing-drafts", { method: "POST", body: "bad" })), (error: unknown) => error instanceof MarketingError && error.status === 400);
  await assert.rejects(() => readMarketingRequest(new Request("http://localhost/api/marketing-drafts", { method: "POST", body: "x".repeat(96001) })), (error: unknown) => error instanceof MarketingError && error.status === 413);
});
