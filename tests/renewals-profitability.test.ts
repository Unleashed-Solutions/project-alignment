import assert from "node:assert/strict";
import { test } from "node:test";
import { actualGpVariance, actualTotals, calendarDate, comparableActualBaseline, noticeDeadline, parseActualFacts, parseRenewalFacts, readActualFacts, renewalState } from "../lib/renewals-profitability";
import { parseQuoteContent } from "../lib/commercial";

const notice = (endDate: string, noticeValue: string, noticeUnit = "MONTHS") => parseRenewalFacts({ name: "Demo renewal", endDate, noticeValue, noticeUnit, owner: "", nextAction: "", source: "Demo explicitly recorded contract" });
const facts = (extra: Record<string, unknown> = {}) => parseActualFacts({ basis: "UPFRONT", periodKey: "", asOfDate: "2026-12-05", labourCost: "20.10", supplierCost: "30.20", otherCost: "0", revenue: "100", source: "Demo incurred costs and realised revenue", ...extra });
const quote = JSON.stringify(parseQuoteContent({ termMonths: "24", taxNote: "", lines: [
  { offering: "MANAGED_SERVICE", description: "Monthly demo", billing: "MONTHLY", quantity: "1", unitCost: "100", unitSell: "150" },
  { offering: "ENGINEERING", description: "One-off demo", billing: "UPFRONT", quantity: "1", unitCost: "40", unitSell: "80" },
] }));

test("notice calendar months clamp to month-end including leap years; days count calendar days", () => {
  assert.equal(noticeDeadline(notice("2028-03-31", "1")), "2028-02-29");
  assert.equal(noticeDeadline(notice("2027-03-31", "1")), "2027-02-28");
  assert.equal(noticeDeadline(notice("2026-01-31", "2")), "2025-11-30");
  assert.equal(noticeDeadline(notice("2026-12-07", "2", "DAYS")), "2026-12-05");
  assert.equal(noticeDeadline(notice("2026-12-07", "0", "DAYS")), "2026-12-07");
  assert.equal(noticeDeadline(notice("", "", "")), null);
  assert.throws(() => calendarDate("2026-02-29"));
  assert.throws(() => notice("2026-12-07", "", "DAYS"));
  assert.throws(() => notice("2026-12-07", "1e2"));
  assert.throws(() => notice("0001-01-01", "1"));
  assert.equal(renewalState(null, "2026-12-05"), "UNKNOWN");
  assert.equal(renewalState("2026-12-04", "2026-12-05"), "OVERDUE");
  assert.equal(renewalState("2026-12-05", "2026-12-05"), "UPCOMING");
});

test("actuals distinguish unknown, explicit zero, exact costs and loss margins", () => {
  assert.deepEqual(actualTotals(facts()), { costPence: 5030, sellPence: 10000, gpPence: 4970, marginPct: 49.7 });
  assert.equal(actualTotals(facts({ otherCost: "" })).gpPence, null);
  assert.equal(actualTotals(facts({ revenue: "" })).marginPct, null);
  assert.deepEqual(actualTotals(facts({ labourCost: "0", supplierCost: "0", otherCost: "0", revenue: "0" })), { costPence: 0, sellPence: 0, gpPence: 0, marginPct: null });
  assert.equal(actualTotals(facts({ labourCost: "200", supplierCost: "0" })).marginPct, -100);
  assert.deepEqual(readActualFacts(JSON.stringify(facts())), facts());
  assert.throws(() => facts({ basis: "MONTHLY", periodKey: "2026-13" }));
  assert.throws(() => actualTotals(facts({ labourCost: "90071992547409.91", supplierCost: "0.01" })));
});

test("quote comparison uses only the same explicit basis and one monthly period, never whole-term or planned costs", () => {
  const monthly = facts({ basis: "MONTHLY", periodKey: "2026-12" });
  assert.equal(comparableActualBaseline(monthly, quote)?.sellPence, 15000);
  assert.equal(comparableActualBaseline(facts(), quote)?.sellPence, 8000);
  assert.equal(actualGpVariance(facts(), quote), 970);
  assert.equal(comparableActualBaseline(facts({ basis: "DELIVERY_TO_DATE" }), quote), null);
  assert.equal(comparableActualBaseline(facts(), null), null);
  assert.equal(comparableActualBaseline(monthly, quote)?.costPence, 10000);
});
