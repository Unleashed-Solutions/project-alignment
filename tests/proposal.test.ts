import assert from "node:assert/strict";
import test from "node:test";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import JSZip from "jszip";
import { readNativeProposal, PROPOSAL_MASTER_HASH, proposalChunks, proposalSellTotals, type NativeProposal } from "../lib/proposal";
import { parseMarketingSave } from "../lib/marketing-drafts";

const base = (): NativeProposal => ({ version: 1, masterHash: PROPOSAL_MASTER_HASH, clientId: "demo-client",
  who: "Demo company copy", ourServices: ["CTO", "CISO", "Support"], heard: "DEMO discovery", recommend: "DEMO recommendation",
  pricingNote: "", quote: null, services: [], additional: [] });
test("native validation preserves manual drafts and rejects client/reference/price-shaped contamination", () => {
  const original = base(), raw = JSON.stringify(original);
  assert.deepEqual(readNativeProposal(raw), original);
  assert.deepEqual(parseMarketingSave({ toolKey: "proposals", title: "Legacy", fields: { context: "Original manual text", pricing: "Original manual pricing" } }).fields, { context: "Original manual text", pricing: "Original manual pricing" });
  assert.throws(() => parseMarketingSave({ toolKey: "proposals", title: "DEMO", clientId: "other-client", fields: { nativeProposal: raw } }));
  assert.throws(() => readNativeProposal(JSON.stringify({ ...original, masterHash: "other-master" })));
  assert.throws(() => readNativeProposal(JSON.stringify({ ...original, additional: [{ template: 60, title: "DEMO", fields: {}, quoteIndex: 1 }] })));
  assert.throws(() => readNativeProposal(JSON.stringify({ ...original, services: [{ template: 22, title: "Wrong pricing as service", fields: {}, quoteIndex: null }] })));
});
test("selected pricing distinguishes unknown from zero and calculates only selected sell / real term", () => {
  assert.deepEqual(proposalSellTotals(null), { monthly: null, upfront: null, term: null });
  const quote = { id: "demo-quote", projectId: "demo-project", revision: 1, currentAtAssembly: true, termMonths: 6,
    rows: [{ index: 1, offering: "MANAGED_SERVICE" as const, billing: "MONTHLY" as const, description: "DEMO", quantityMilli: 1500, unitSellPence: 101, catalogueId: "managed:rmm" },
      { index: 3, offering: "ENGINEERING" as const, billing: "UPFRONT" as const, description: "DEMO", quantityMilli: 1000, unitSellPence: 0, catalogueId: null }] };
  assert.deepEqual(proposalSellTotals(quote), { monthly: 152, upfront: 0, term: 912 });
  assert.equal(proposalSellTotals({ ...quote, rows: [{ ...quote.rows[0], unitSellPence: null }] }).monthly, null);
  const data = { ...base(), quote, services: quote.rows.map(row => ({ template: 60, title: "DEMO", fields: {}, quoteIndex: row.index })) };
  assert.doesNotThrow(() => readNativeProposal(JSON.stringify(data)));
  assert.throws(() => readNativeProposal(JSON.stringify({ ...data, quote: { ...quote, rows: quote.rows.map(row => ({ ...row, unitCostPence: 12 })) } })));
  assert.throws(() => readNativeProposal(JSON.stringify({ ...data, services: data.services.slice(0, 1) })));
});
test("six-slot pagination preserves all entries without fillers", () => {
  for (const count of [1, 5, 6, 7, 13, 100]) {
    const items = Array.from({ length: count }, (_, index) => index);
    const pages = proposalChunks(items, 6);
    assert.equal(pages.length, Math.ceil(count / 6));
    assert.deepEqual(pages.flat(), items);
    assert.ok(pages.every(page => page.length <= 6));
  }
});
test("approved native master produces isolated six-slot pages, original pricing shapes and self-contained output", { skip: !process.env.ALIGN_IQ_PROPOSAL_MASTER_PATH }, async () => {
  const { loadProposalMaster, proposalDefaults, proposalPagesForQuote, proposalSlides, exportNativeProposal, defaultProposalPage } = await import("../lib/proposal-template.server");
  const master = await loadProposalMaster();
  const data = await proposalDefaults(master, "demo-client");
  data.heard = "DEMO: provide reliable support and a clear investment roadmap.";
  data.recommend = "DEMO: selected annual leadership and independently scoped managed services.";
  const ids = ["fractional_cto:days-4", "fractional_ciso:days-12", "managed:rmm", "managed:ispm", "managed:edr", "managed:email-security", "managed:m365-backup"];
  data.quote = { id: "demo-quote", projectId: "demo-project", revision: 1, termMonths: 6, currentAtAssembly: true,
    rows: ids.map((catalogueId, index) => ({ index, catalogueId, offering: index === 0 ? "FRACTIONAL_CTO" : index === 1 ? "FRACTIONAL_CISO" : "MANAGED_SERVICE",
      billing: "MONTHLY", quantityMilli: 1000, unitSellPence: index === 0 ? 12345 : 1000 + index, description: `DEMO selected service ${index + 1}` })) };
  data.services = await proposalPagesForQuote(master, data.quote);
  data.additional = [await defaultProposalPage(master, 76)];
  assert.doesNotThrow(() => readNativeProposal(JSON.stringify(data)));
  const slides = await proposalSlides(master, data);
  const tiles = slides.filter(slide => slide.template === 13);
  assert.equal(tiles.length, 2);
  assert.equal([60, 64, 68, 94, 98, 102].filter(key => tiles[0].values[key]).length, 6);
  assert.equal([60, 64, 68, 94, 98, 102].filter(key => tiles[1].values[key]).length, 1);
  assert.equal(slides.filter(slide => slide.template === 22).length, 2);
  assert.equal(data.services[0].template, 60);
  assert.match(data.services[0].fields["34"], /4 days per year/);
  assert.equal(data.services[2].template, 33);
  const bytes = await exportNativeProposal(master, data, "MASTER TEST - DEMO");
  const output = await JSZip.loadAsync(bytes, { checkCRC32: true });
  assert.equal(Object.keys(output.files).filter(name => /^ppt\/slides\/proposal\d+\.xml$/.test(name)).length, slides.length);
  assert.ok(!Object.keys(output.files).some(name => /notes|comments|docProps|customXml|embeddings/.test(name)));
  const combined = (await Promise.all(Object.values(output.files).filter(file => !file.dir && /\.xml$/.test(file.name)).map(file => file.async("string")))).join("\n");
  assert.doesNotMatch(combined, /unitCostPence|gpPence/i);
  const masterWho = await master.file("ppt/slides/slide2.xml")!.async("string");
  const originalFooter = [...masterWho.matchAll(/<p:sp>([\s\S]*?)<\/p:sp>/g)].find(match => /<p:cNvPr\b[^>]*id="3"/.test(match[0]));
  const originalClientLabel = [...(originalFooter?.[0] ?? "").matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map(match => match[1]).join("").split("|")[0].trim();
  assert.ok(originalClientLabel.length > 3);
  assert.ok(!combined.toLowerCase().includes(originalClientLabel.toLowerCase()));
  const visibleText = [...combined.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map(match => match[1]).join(" ");
  assert.doesNotMatch(visibleText, /Cost item|Cost \/ period|\[£|15 WORKING MINUTES/i);
  assert.match(combined, /123\.45/);
  assert.match(combined, /OPTIONAL \/ NOT INCLUDED/);
  const pricing = await output.file(`ppt/slides/proposal${slides.findIndex(slide => slide.template === 22) + 1}.xml`)!.async("string");
  assert.match(pricing, /id="117"/);
  assert.match(pricing, /WHOLE CONTRACT/);
  assert.match(pricing, /Quote demo-quote \/ r1/);
  for (const media of Object.keys(output.files).filter(name => name.startsWith("ppt/media/") && !output.files[name].dir)) {
    assert.deepEqual(await output.file(media)!.async("nodebuffer"), await master.file(media)!.async("nodebuffer"));
  }
  if (process.env.PROPOSAL_TEST_OUTPUT_DIR) {
    await mkdir(process.env.PROPOSAL_TEST_OUTPUT_DIR, { recursive: true });
    await writeFile(join(process.env.PROPOSAL_TEST_OUTPUT_DIR, "master-test-native-proposal.pptx"), bytes);
  }
});
test("long edited service copy continues on approved scope pages without truncation", { skip: !process.env.ALIGN_IQ_PROPOSAL_MASTER_PATH }, async () => {
  const { loadProposalMaster, proposalDefaults, proposalSlides, exportNativeProposal, defaultProposalPage } = await import("../lib/proposal-template.server");
  const master = await loadProposalMaster(), data = await proposalDefaults(master, "demo-client");
  const page = await defaultProposalPage(master, 33);
  page.fields["13"] = Array.from({ length: 75 }, (_, i) => `DEMO_SCOPE_${String(i).padStart(3, "0")}`).join(" ");
  data.services = [page];
  const slides = await proposalSlides(master, data);
  const continuation = slides.filter(slide => slide.template === 60 && slide.values[5]?.includes("continued"));
  assert.ok(continuation.length >= 1);
  const visible = slides.map(slide => Object.values(slide.values).join(" ")).join(" ");
  for (let i = 0; i < 75; i++) assert.equal(visible.split(`DEMO_SCOPE_${String(i).padStart(3, "0")}`).length - 1, 1);
  const bytes = await exportNativeProposal(master, data, "MASTER TEST - DEMO");
  if (process.env.PROPOSAL_TEST_OUTPUT_DIR) await writeFile(join(process.env.PROPOSAL_TEST_OUTPUT_DIR, "master-test-long-copy.pptx"), bytes);
});
