import assert from "node:assert/strict";
import test from "node:test";
import { commercialTotals, parseQuoteContent, quoteAmounts, readQuoteContent, requireOfficialQuote } from "../lib/commercial";
import { QUOTE_SELECTIONS, quoteSelection, selectionQuoteLine } from "../lib/quote-selections";
import { WorkflowError } from "../lib/workflow-input";

test("annual day packages keep blank prices and their allowance never multiplies quantity or money", () => {
  for (const offering of ["FRACTIONAL_CTO", "FRACTIONAL_CISO"]) {
    const packages = QUOTE_SELECTIONS.filter(selection => selection.offering === offering && selection.annualDays);
    assert.deepEqual(packages.map(selection => selection.annualDays), [4, 12, 36]);
    for (const selection of packages) {
      const line = selectionQuoteLine(selection);
      const blank = parseQuoteContent({ termMonths: "6", taxNote: "", lines: [line] });
      assert.equal(blank.lines[0].unitCostPence, null); assert.equal(blank.lines[0].unitSellPence, null);
      assert.equal(blank.lines[0].quantityMilli, 1000); assert.throws(() => requireOfficialQuote(blank), WorkflowError);
      const priced = parseQuoteContent({ termMonths: "6", taxNote: "", lines: [{ ...line, unitCost: "100", unitSell: "200" }] });
      assert.equal(commercialTotals(quoteAmounts(priced)).contract.sellPence, 120000);
      assert.equal(readQuoteContent(JSON.stringify(priced)).lines[0].catalogueId, selection.id);
    }
  }
});
test("support base is exclusive, bolt-on unit counts unknown and onboarding/project scopes stay one-off", () => {
  assert.equal(QUOTE_SELECTIONS.filter(selection => selection.serviceKey === "core-it-support").length, 1);
  for (const selection of QUOTE_SELECTIONS.filter(selection => selection.id === "support:base" || selection.id.startsWith("managed:"))) {
    const content = parseQuoteContent({ termMonths: "", taxNote: "", lines: [selectionQuoteLine(selection)] });
    assert.equal(content.lines[0].quantityMilli, null); assert.equal(quoteAmounts(content).monthlySellPence, null);
  }
  for (const selection of QUOTE_SELECTIONS.filter(selection => selection.id === "support:onboarding" || selection.projectType)) assert.equal(selectionQuoteLine(selection).billing, "UPFRONT");
});
test("type-aware mapping rejects forged or incompatible metadata while manual/legacy snapshots still work", () => {
  const selected = selectionQuoteLine(quoteSelection("fractional_cto:days-4")!);
  assert.throws(() => parseQuoteContent({ termMonths: "", taxNote: "", lines: [{ ...selected, offering: "ENGINEERING" }] }), WorkflowError);
  assert.throws(() => parseQuoteContent({ termMonths: "", taxNote: "", lines: [{ ...selected, catalogueId: "unknown" }] }), WorkflowError);
  const legacy = { version: 1, termMonths: 12, taxNote: "", lines: [{ offering: "ENGINEERING", description: "Original manual scope", billing: "UPFRONT", quantityMilli: 1000, unitCostPence: 0, unitSellPence: 0 }] };
  assert.deepEqual(readQuoteContent(JSON.stringify(legacy)), legacy);
  requireOfficialQuote(readQuoteContent(JSON.stringify(legacy)));
});
