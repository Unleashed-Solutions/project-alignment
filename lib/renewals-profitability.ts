import { gp, moneyPence, penceInput, quoteAmounts, readQuoteContent } from "@/lib/commercial";
import { WorkflowError, workflowChoice, workflowObject, workflowText } from "@/lib/workflow-input";

export function calendarDate(value: unknown, label = "Date"): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) throw new WorkflowError(`${label} must be a calendar date or blank.`);
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new WorkflowError(`${label} is not a valid calendar date.`);
  return value;
}
export type RenewalFacts = { version: 1; name: string; endDate: string | null; noticeValue: number | null; noticeUnit: "DAYS" | "MONTHS" | null; owner: string; nextAction: string; source: string };
export function parseRenewalFacts(input: unknown): RenewalFacts {
  const b = workflowObject(input, ["name", "endDate", "noticeValue", "noticeUnit", "owner", "nextAction", "source"]);
  if (b.noticeValue != null && typeof b.noticeValue !== "string" && typeof b.noticeValue !== "number") throw new WorkflowError("Notice period must be a number or blank.");
  const noticeInput = typeof b.noticeValue === "string" ? b.noticeValue.trim() : b.noticeValue;
  if (typeof noticeInput === "string" && noticeInput && !/^\d+$/.test(noticeInput)) throw new WorkflowError("Notice period must be a whole number.");
  const noticeValue = noticeInput == null || noticeInput === "" ? null : Number(noticeInput);
  if (noticeValue !== null && (!Number.isInteger(noticeValue) || noticeValue < 0 || noticeValue > 36500)) throw new WorkflowError("Notice period must be a whole number from 0 to 36,500 or blank.");
  const noticeUnit = b.noticeUnit == null || b.noticeUnit === "" ? null : workflowChoice(b.noticeUnit, ["DAYS", "MONTHS"] as const);
  if ((noticeValue === null) !== (noticeUnit === null)) throw new WorkflowError("Record both the notice value and its unit, or leave both unknown.");
  const result: RenewalFacts = { version: 1, name: workflowText(b.name, "Contract / renewal name", 200, true), endDate: calendarDate(b.endDate, "Recorded contract expiry"), noticeValue, noticeUnit, owner: workflowText(b.owner, "Owner", 200), nextAction: workflowText(b.nextAction, "Next action", 2000), source: workflowText(b.source, "Source / provenance", 2000, true) };
  noticeDeadline(result);
  return result;
}
export function noticeDeadline(facts: Pick<RenewalFacts, "endDate" | "noticeValue" | "noticeUnit">) {
  if (!facts.endDate || facts.noticeValue === null || facts.noticeUnit === null) return null;
  const date = new Date(`${calendarDate(facts.endDate)}T00:00:00Z`);
  if (facts.noticeUnit === "DAYS") date.setUTCDate(date.getUTCDate() - facts.noticeValue);
  else {
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - facts.noticeValue);
    const last = new Date(date);
    last.setUTCMonth(last.getUTCMonth() + 1);
    last.setUTCDate(0);
    date.setUTCDate(Math.min(day, last.getUTCDate()));
  }
  if (date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) throw new WorkflowError("The notice period produces a deadline outside the supported calendar.");
  return date.toISOString().slice(0, 10);
}
export function renewalState(date: string | null, today: string) {
  if (!date) return "UNKNOWN";
  const difference = (new Date(`${date}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / 86400000;
  return difference < 0 ? "OVERDUE" : difference <= 90 ? "UPCOMING" : "LATER";
}
export const ACTUAL_BASES = ["UPFRONT", "MONTHLY", "DELIVERY_TO_DATE"] as const;
export type ActualFacts = { version: 1; basis: typeof ACTUAL_BASES[number]; periodKey: string; asOfDate: string; labourCostPence: number | null; supplierCostPence: number | null; otherCostPence: number | null; revenuePence: number | null; source: string };
export function parseActualFacts(input: unknown): ActualFacts {
  const b = workflowObject(input, ["basis", "periodKey", "asOfDate", "labourCost", "supplierCost", "otherCost", "revenue", "source"]);
  const basis = workflowChoice(b.basis, ACTUAL_BASES);
  const periodKey = basis === "MONTHLY" ? workflowText(b.periodKey, "Actual monthly period", 7, true) : basis;
  if (basis !== "MONTHLY" && b.periodKey != null && b.periodKey !== "" && b.periodKey !== basis) throw new WorkflowError("Do not mix a monthly period with non-monthly actuals.");
  if (basis === "MONTHLY" && (!/^\d{4}-\d{2}$/.test(periodKey) || !calendarDate(`${periodKey}-01`))) throw new WorkflowError("Monthly actuals need a valid YYYY-MM period.");
  const asOfDate = calendarDate(b.asOfDate, "Actuals as-of date");
  if (!asOfDate) throw new WorkflowError("Record an actuals as-of date.");
  return { version: 1, basis, periodKey, asOfDate, labourCostPence: moneyPence(b.labourCost, "Actual incurred labour cost"), supplierCostPence: moneyPence(b.supplierCost, "Actual incurred supplier cost"), otherCostPence: moneyPence(b.otherCost, "Actual incurred other cost"), revenuePence: moneyPence(b.revenue, "Actual realised revenue"), source: workflowText(b.source, "Actuals source", 2000, true) };
}
export function actualTotals(facts: ActualFacts) {
  const costs = [facts.labourCostPence, facts.supplierCostPence, facts.otherCostPence];
  const sum = costs.some(cost => cost === null) ? null : costs.reduce((total, cost) => total + BigInt(cost!), BigInt(0));
  if (sum !== null && sum > BigInt(Number.MAX_SAFE_INTEGER)) throw new WorkflowError("Actual cost total is too large to calculate safely.");
  return gp(sum === null ? null : Number(sum), facts.revenuePence);
}
export function comparableActualBaseline(facts: ActualFacts, quoteSnapshot: string | null) {
  if (!quoteSnapshot || facts.basis === "DELIVERY_TO_DATE") return null;
  const quote = quoteAmounts(readQuoteContent(quoteSnapshot));
  return facts.basis === "UPFRONT" ? gp(quote.upfrontCostPence, quote.upfrontSellPence) : gp(quote.monthlyCostPence, quote.monthlySellPence);
}
export function actualGpVariance(facts: ActualFacts, quoteSnapshot: string | null) {
  const actual = actualTotals(facts), baseline = comparableActualBaseline(facts, quoteSnapshot);
  if (actual.gpPence === null || !baseline || baseline.gpPence === null) return null;
  const delta = BigInt(actual.gpPence) - BigInt(baseline.gpPence);
  if (delta > BigInt(Number.MAX_SAFE_INTEGER) || delta < -BigInt(Number.MAX_SAFE_INTEGER)) throw new WorkflowError("GP variance is too large to calculate safely.");
  return Number(delta);
}
function savedObject(raw: string) {
  try { return JSON.parse(raw) as unknown; }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; throw new WorkflowError("Saved manual facts are invalid; no empty fallback has been substituted.", 500); }
}
export function readRenewalFacts(raw: string) {
  const b = workflowObject(savedObject(raw), ["version", "name", "endDate", "noticeValue", "noticeUnit", "owner", "nextAction", "source"]);
  if (b.version !== 1) throw new WorkflowError("Unsupported renewal facts version.", 500);
  const { version: _version, ...input } = b; void _version;
  return parseRenewalFacts(input);
}
export function readActualFacts(raw: string) {
  const b = workflowObject(savedObject(raw), ["version", "basis", "periodKey", "asOfDate", "labourCostPence", "supplierCostPence", "otherCostPence", "revenuePence", "source"]);
  if (b.version !== 1) throw new WorkflowError("Unsupported actuals version.", 500);
  const input = (value: unknown) => { if (value === null) return ""; if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new WorkflowError("Invalid saved actual amount.", 500); return penceInput(value); };
  return parseActualFacts({ basis: b.basis, periodKey: b.periodKey, asOfDate: b.asOfDate, labourCost: input(b.labourCostPence), supplierCost: input(b.supplierCostPence), otherCost: input(b.otherCostPence), revenue: input(b.revenuePence), source: b.source });
}
