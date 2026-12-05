import { WorkflowError, workflowChoice, workflowObject, workflowText } from "@/lib/workflow-input";
import { quoteSelection } from "@/lib/quote-selections";

export const OFFERINGS = [
  { value: "MANAGED_SERVICE", label: "Managed service" }, { value: "FRACTIONAL_CTO", label: "Fractional CTO" },
  { value: "FRACTIONAL_CISO", label: "Fractional CISO" }, { value: "LICENSING", label: "Licensing" },
  { value: "ENGINEERING", label: "Engineering" }, { value: "CYBERSECURITY", label: "Cybersecurity" },
] as const;
const OFFERING_VALUES = OFFERINGS.map((o) => o.value);
export type Offering = typeof OFFERINGS[number]["value"];
export type CommercialAmounts = {
  termMonths: number | null; monthlyCostPence: number | null; monthlySellPence: number | null;
  upfrontCostPence: number | null; upfrontSellPence: number | null;
};
export type LeadPrediction = CommercialAmounts & { version: 1; offering: Offering | null; taxNote: string };
export type QuoteLine = {
  offering: Offering | null; description: string; billing: "MONTHLY" | "UPFRONT" | null;
  quantityMilli: number | null; unitCostPence: number | null; unitSellPence: number | null;
  catalogueId?: string | null;
};
export type QuoteContent = { version: 1; termMonths: number | null; taxNote: string; lines: QuoteLine[] };
const empty = (value: unknown) => value === null || value === undefined || value === "";
function integer(value: unknown, label: string): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new WorkflowError(`${label} must be a safe non-negative integer.`);
  return value;
}
function decimalUnits(value: unknown, places: number, label: string): number | null {
  if (empty(value)) return null;
  if (typeof value !== "string" && typeof value !== "number") throw new WorkflowError(`${label} must be a decimal amount or blank.`);
  const text = String(value).trim();
  if (!text) return null;
  if (!new RegExp(`^\\d+(?:\\.\\d{1,${places}})?$`).test(text)) throw new WorkflowError(`${label} must be non-negative with at most ${places} decimal places; do not include currency symbols.`);
  const [whole, fraction = ""] = text.split(".");
  const units = Number(whole + fraction.padEnd(places, "0"));
  if (!Number.isSafeInteger(units)) throw new WorkflowError(`${label} is too large to calculate safely.`);
  return units;
}
export function moneyPence(value: unknown, label = "Amount") { return decimalUnits(value, 2, label); }
function months(value: unknown): number | null {
  if (empty(value)) return null;
  const n = typeof value === "string" ? Number(value.trim()) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 2147483647) throw new WorkflowError("Contract term must be a positive whole number of months, or blank.");
  return n;
}
function offering(value: unknown): Offering | null { return empty(value) ? null : workflowChoice(value, OFFERING_VALUES); }
function catalogue(value: unknown, lineOffering: Offering | null, billing: QuoteLine["billing"]) {
  if (empty(value)) return null;
  const id = workflowText(value, "Catalogue selection", 100), selected = quoteSelection(id);
  if (!selected || selected.offering !== lineOffering || selected.billing !== billing) throw new WorkflowError("Catalogue selection must match the line offering and billing basis. Use a manual line for a different service.");
  return id;
}
export function parseLeadPrediction(input: unknown): LeadPrediction {
  const b = workflowObject(input, ["offering", "termMonths", "monthlyCost", "monthlySell", "upfrontCost", "upfrontSell", "taxNote"]);
  const prediction: LeadPrediction = { version: 1, offering: offering(b.offering), termMonths: months(b.termMonths),
    monthlyCostPence: moneyPence(b.monthlyCost, "Monthly cost"), monthlySellPence: moneyPence(b.monthlySell, "Monthly sell"),
    upfrontCostPence: moneyPence(b.upfrontCost, "Upfront cost"), upfrontSellPence: moneyPence(b.upfrontSell, "Upfront sell"),
    taxNote: workflowText(b.taxNote, "VAT / pricing note", 1000) };
  commercialTotals(prediction);
  return prediction;
}
export function predictionFromForm(fd: FormData) {
  return parseLeadPrediction(Object.fromEntries(["offering", "termMonths", "monthlyCost", "monthlySell", "upfrontCost", "upfrontSell", "taxNote"].map((key) => [key, fd.get(key) ?? ""])));
}
function json(raw: string) {
  try { return JSON.parse(raw) as unknown; }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; throw new WorkflowError("Saved commercial data is invalid; it has not been replaced.", 500); }
}
export function readLeadPrediction(raw: string | null): LeadPrediction | null {
  if (raw === null) return null;
  const b = workflowObject(json(raw), ["version", "offering", "termMonths", "monthlyCostPence", "monthlySellPence", "upfrontCostPence", "upfrontSellPence", "taxNote"]);
  if (b.version !== 1) throw new WorkflowError("Unsupported saved commercial version.", 500);
  return { version: 1, offering: offering(b.offering), termMonths: months(b.termMonths),
    monthlyCostPence: integer(b.monthlyCostPence, "Monthly cost"), monthlySellPence: integer(b.monthlySellPence, "Monthly sell"),
    upfrontCostPence: integer(b.upfrontCostPence, "Upfront cost"), upfrontSellPence: integer(b.upfrontSellPence, "Upfront sell"),
    taxNote: workflowText(b.taxNote, "VAT / pricing note", 1000) };
}
export function parseQuoteContent(input: unknown): QuoteContent {
  const b = workflowObject(input, ["termMonths", "taxNote", "lines"]);
  if (!Array.isArray(b.lines) || b.lines.length > 100) throw new WorkflowError("Quote must contain at most 100 manual lines.");
  return { version: 1, termMonths: months(b.termMonths), taxNote: workflowText(b.taxNote, "VAT / pricing note", 1000),
    lines: b.lines.map((value) => {
      const line = workflowObject(value, ["offering", "description", "billing", "quantity", "unitCost", "unitSell", "catalogueId"]);
      const quantityMilli = decimalUnits(line.quantity, 3, "Quantity");
      if (quantityMilli === 0) throw new WorkflowError("Line quantity must be greater than zero, or blank in a draft.");
      const lineOffering = offering(line.offering), billing = empty(line.billing) ? null : workflowChoice(line.billing, ["MONTHLY", "UPFRONT"] as const);
      return { offering: lineOffering, description: workflowText(line.description, "Line description", 1000),
        billing, ...(line.catalogueId !== undefined ? { catalogueId: catalogue(line.catalogueId, lineOffering, billing) } : {}),
        quantityMilli, unitCostPence: moneyPence(line.unitCost, "Unit cost"), unitSellPence: moneyPence(line.unitSell, "Unit sell") };
    }) };
}
export function readQuoteContent(raw: string): QuoteContent {
  const b = workflowObject(json(raw), ["version", "termMonths", "taxNote", "lines"]);
  if (b.version !== 1 || !Array.isArray(b.lines) || b.lines.length > 100) throw new WorkflowError("Invalid saved quote version or lines.", 500);
  return { version: 1, termMonths: months(b.termMonths), taxNote: workflowText(b.taxNote, "VAT / pricing note", 1000), lines: b.lines.map((value) => {
    const line = workflowObject(value, ["offering", "description", "billing", "quantityMilli", "unitCostPence", "unitSellPence", "catalogueId"]);
    const quantityMilli = integer(line.quantityMilli, "Quantity");
    if (quantityMilli === 0) throw new WorkflowError("Saved quote has zero quantity.", 500);
    const lineOffering = offering(line.offering), billing = empty(line.billing) ? null : workflowChoice(line.billing, ["MONTHLY", "UPFRONT"] as const);
    return { offering: lineOffering, description: workflowText(line.description, "Description", 1000),
      billing, ...(line.catalogueId !== undefined ? { catalogueId: catalogue(line.catalogueId, lineOffering, billing) } : {}),
      quantityMilli, unitCostPence: integer(line.unitCostPence, "Unit cost"), unitSellPence: integer(line.unitSellPence, "Unit sell") };
  }) };
}
function safeBigInt(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < -BigInt(Number.MAX_SAFE_INTEGER)) throw new WorkflowError("Commercial total is too large to calculate safely.");
  return Number(value);
}
function lineTotal(unit: number | null, quantity: number | null): number | null {
  if (unit === null || quantity === null) return null;
  return safeBigInt((BigInt(unit) * BigInt(quantity) + BigInt(500)) / BigInt(1000));
}
function add(values: (number | null)[]): number | null {
  if (values.some((v) => v === null)) return null;
  return safeBigInt(values.reduce((sum, v) => sum + BigInt(v!), BigInt(0)));
}
export function quoteAmounts(content: QuoteContent): CommercialAmounts {
  const total = (billing: QuoteLine["billing"], key: "unitCostPence" | "unitSellPence") => !content.lines.length || content.lines.some((l) => l.billing === null) ? null : add(content.lines.filter((l) => l.billing === billing).map((l) => lineTotal(l[key], l.quantityMilli)));
  return { termMonths: content.termMonths, monthlyCostPence: total("MONTHLY", "unitCostPence"), monthlySellPence: total("MONTHLY", "unitSellPence"), upfrontCostPence: total("UPFRONT", "unitCostPence"), upfrontSellPence: total("UPFRONT", "unitSellPence") };
}
export function gp(cost: number | null, sell: number | null) {
  const amountPence = cost === null || sell === null ? null : sell - cost;
  return { costPence: cost, sellPence: sell, gpPence: amountPence, marginPct: amountPence === null || sell === null || sell === 0 ? null : amountPence / sell * 100 };
}
export function commercialTotals(amounts: CommercialAmounts) {
  const term = (monthly: number | null, upfront: number | null) => amounts.termMonths === null || monthly === null || upfront === null ? null : safeBigInt(BigInt(monthly) * BigInt(amounts.termMonths) + BigInt(upfront));
  return { monthly: gp(amounts.monthlyCostPence, amounts.monthlySellPence), upfront: gp(amounts.upfrontCostPence, amounts.upfrontSellPence),
    contract: gp(term(amounts.monthlyCostPence, amounts.upfrontCostPence), term(amounts.monthlySellPence, amounts.upfrontSellPence)) };
}
export function requireOfficialQuote(content: QuoteContent) {
  if (content.termMonths === null || !content.lines.length || content.lines.some((l) => !l.offering || !l.description.trim() || !l.billing || l.quantityMilli === null || l.unitCostPence === null || l.unitSellPence === null)) {
    throw new WorkflowError("An official quote needs an explicit contract term, at least one described offering line, billing basis, positive quantity, unit cost and unit sell. Blank values are unknown, not zero.");
  }
  commercialTotals(quoteAmounts(content));
}
export const penceInput = (pence: number | null) => { if (pence === null) return ""; const digits = String(pence).padStart(3, "0"); return `${digits.slice(0, -2)}.${digits.slice(-2)}`; };
export const quantityInput = (milli: number | null) => { if (milli === null) return ""; const digits = String(milli).padStart(4, "0"); return `${digits.slice(0, -3)}.${digits.slice(-3)}`.replace(/\.?0+$/, ""); };
export function assertQuoting(stage: string, previous: string | null, officialQuoteId: string | null) {
  if (stage === "QUOTING" && previous !== "QUOTING" && !officialQuoteId) throw new WorkflowError("Build and explicitly apply an official quote before moving to Quoting. Predicted figures are not official quote figures.");
}
