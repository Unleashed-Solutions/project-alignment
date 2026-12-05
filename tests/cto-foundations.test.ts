import assert from "node:assert/strict";
import { test } from "node:test";
import PptxGenJS from "pptxgenjs";
import JSZip from "jszip";
import { CYBER_QUESTIONNAIRE } from "../lib/cyber-questionnaire";
import { buildFoundationComponents, foundationCapture } from "../lib/cto-foundations-report";
import { appendFoundationComponents } from "../lib/cto-foundations-pptx";

test("a complete questionnaire does not invent captured or passing foundational controls", () => {
  const components = buildFoundationComponents(CYBER_QUESTIONNAIRE.map(q => ({ questionKey: q.key, score: 2, notes: null })), [{
    key: "mfa", label: "MFA", found: false, installed: null, implementation: "not-audited", controlArea: null, riskRating: null, status: null, solutionSupplier: null, coverage: null,
  }], [{ key: "local-backup", label: "Local backup", sourceType: "cyber-control", questionKey: "local-backup", question: "Local backup control", score: null, implementation: "not-audited", source: null, detail: "No mapped control", reason: "No evidence" }]);
  assert.deepEqual(components.map(c => c.title), ["CTO Questionnaire", "Cyber Essentials Readiness", "Brilliant Basics", "Backup and DR"]);
  assert.deepEqual(foundationCapture(components[0]), { recorded: CYBER_QUESTIONNAIRE.length, total: CYBER_QUESTIONNAIRE.length });
  assert.equal(components[0].rows[0].state, "Fail");
  assert.equal(foundationCapture(components[2]).recorded, 0);
  assert.equal(foundationCapture(components[3]).recorded, 0);
  assert.ok(components[1].rows.length > 0);
  const blank = buildFoundationComponents([], [], []);
  assert.equal(foundationCapture(blank[1]).recorded, 0);
  assert.ok(blank[1].rows.every(r => r.state === "Not recorded"));
});

test("component presentation includes every selected scope and retains long evidence through continuation slides", async () => {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  const longEvidence = "Demo evidence ".repeat(120) + "FINAL-EVIDENCE-SENTINEL";
  appendFoundationComponents(pptx, ["Demo A", "Demo B"].map(name => ({
    clientId: name, siteId: null, name,
    components: buildFoundationComponents([{ questionKey: CYBER_QUESTIONNAIRE[0].key, score: 5, notes: longEvidence }], [], []),
  })));
  const buffer = await pptx.write({ outputType: "nodebuffer" });
  const zip = await JSZip.loadAsync(buffer);
  const texts = await Promise.all(Object.values(zip.files).filter(file => /^ppt\/slides\/slide\d+\.xml$/.test(file.name)).map(file => file.async("string")));
  const xml = texts.join("");
  for (const text of ["Demo A", "Demo B", "CTO Questionnaire", "Cyber Essentials Readiness", "Brilliant Basics", "Backup and DR", "FINAL-EVIDENCE-SENTINEL", "Not recorded", "Excellent"]) assert.ok(xml.includes(text), text);
  assert.equal((xml.match(/FINAL-EVIDENCE-SENTINEL/g) ?? []).length, 2);
  assert.ok(xml.includes("(continued)"));
});
