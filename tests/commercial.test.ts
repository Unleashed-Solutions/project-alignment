import assert from "node:assert/strict";
import test from "node:test";
import { assertQuoting, commercialTotals, moneyPence, parseLeadPrediction, parseQuoteContent, penceInput, quoteAmounts, readLeadPrediction, requireOfficialQuote } from "../lib/commercial";
test("predictions retain exact monthly/upfront cost, sell, GP and explicit whole-term arithmetic", () => {
  const p = parseLeadPrediction({ offering: "FRACTIONAL_CTO", monthlyCost: "600.25", monthlySell: "1000.50", upfrontCost: "200", upfrontSell: "500.10", termMonths: 36 });
  const t = commercialTotals(p);
  assert.equal(t.monthly.gpPence, 40025);
  assert.equal(t.monthly.marginPct, 40025 / 100050 * 100);
  assert.equal(t.upfront.gpPence, 30010);
  assert.equal(t.contract.costPence, 60025 * 36 + 20000);
  assert.equal(t.contract.sellPence, 100050 * 36 + 50010);
  assert.equal(t.contract.gpPence, t.contract.sellPence! - t.contract.costPence!);
  assert.deepEqual(readLeadPrediction(JSON.stringify(p)), p);
});
test("unknowns are not zero or assumed terms; zero sell and negative GP are meaningful", () => {
  const partial = parseLeadPrediction({ offering: "LICENSING", monthlySell: "0", monthlyCost: "10.01" });
  const t = commercialTotals(partial);
  assert.equal(t.monthly.sellPence, 0);
  assert.equal(t.monthly.gpPence, -1001);
  assert.equal(t.monthly.marginPct, null);
  assert.equal(t.upfront.gpPence, null);
  assert.equal(t.contract.sellPence, null);
  assert.equal(partial.termMonths, null);
  const negative = commercialTotals(parseLeadPrediction({ monthlyCost: "20", monthlySell: "10" }));
  assert.equal(negative.monthly.marginPct, -100);
});
test("quantity rounding happens per line; recurring and upfront are kept separate", () => {
  const c = parseQuoteContent({ termMonths: "24", lines: [
    { offering: "ENGINEERING", description: "Setup", billing: "UPFRONT", quantity: "1.5", unitCost: "0.01", unitSell: "100.01" },
    { offering: "MANAGED_SERVICE", description: "Support", billing: "MONTHLY", quantity: "3", unitCost: "10.11", unitSell: "20.22" },
  ] });
  requireOfficialQuote(c);
  const amounts = quoteAmounts(c);
  assert.equal(amounts.upfrontCostPence, 2);
  assert.equal(amounts.upfrontSellPence, 15002);
  assert.equal(amounts.monthlyCostPence, 3033);
  assert.equal(amounts.monthlySellPence, 6066);
  assert.equal(commercialTotals(amounts).contract.sellPence, 6066 * 24 + 15002);
  const onlyUpfront = quoteAmounts(parseQuoteContent({ termMonths: "1", lines: [{ offering: "ENGINEERING", description: "Work", billing: "UPFRONT", quantity: "1", unitCost: "0", unitSell: "0" }] }));
  assert.equal(onlyUpfront.monthlySellPence, 0);
  assert.equal(onlyUpfront.upfrontSellPence, 0);
});
test("incomplete quotes stay drafts; invalid units, unsafe arithmetic and unknown source-as-offering reject", () => {
  assert.throws(() => requireOfficialQuote(parseQuoteContent({ lines: [] })), /official quote needs/);
  assert.equal(quoteAmounts(parseQuoteContent({ lines: [{ description: "Incomplete" }] })).monthlySellPence, null);
  assert.throws(() => parseLeadPrediction({ offering: "COMPANY" }));
  assert.throws(() => moneyPence("10.001"), /decimal places/);
  assert.throws(() => moneyPence("-1"), /non-negative/);
  assert.throws(() => parseLeadPrediction({ termMonths: "1.5" }), /whole number/);
  assert.throws(() => parseLeadPrediction({ monthlyCost: "90071992547409.91", upfrontCost: "0", termMonths: 2 }), /too large/);
  assert.throws(() => parseQuoteContent({ lines: [{ quantity: "0" }] }), /greater than zero/);
  assert.equal(penceInput(9007199254740991), "90071992547409.91");
  assert.equal(moneyPence(penceInput(9007199254740991)), 9007199254740991);
});
test("new Quoting transitions require official figures but legacy Quoting metadata is preserved", () => {
  assert.throws(() => assertQuoting("QUOTING", "LIVE_PROJECT", null), /official quote/);
  assert.throws(() => assertQuoting("QUOTING", null, null), /official quote/);
  assert.doesNotThrow(() => assertQuoting("QUOTING", "QUOTING", null));
  assert.doesNotThrow(() => assertQuoting("QUOTING", "LIVE_PROJECT", "official"));
  assert.doesNotThrow(() => assertQuoting("WON", "FORECAST", null));
});
