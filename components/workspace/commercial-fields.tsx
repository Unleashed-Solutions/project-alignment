"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { commercialTotals, OFFERINGS, parseLeadPrediction, penceInput, type CommercialAmounts, type LeadPrediction } from "@/lib/commercial";
import { WorkflowError } from "@/lib/workflow-input";
export function formatPence(value: number | null) {
  if (value === null) return "Unknown";
  const n = BigInt(value), zero = BigInt(0), digits = (n < zero ? -n : n).toString().padStart(3, "0");
  return `${n < zero ? "-" : ""}£${BigInt(digits.slice(0, -2)).toLocaleString("en-GB")}.${digits.slice(-2)}`;
}
export function CommercialTotals({ amounts, label = "Commercial figures" }: { amounts: CommercialAmounts | null; label?: string }) {
  const totals = commercialTotals(amounts ?? { termMonths: null, monthlyCostPence: null, monthlySellPence: null, upfrontCostPence: null, upfrontSellPence: null });
  return <div className="overflow-x-auto"><p className="mb-2 text-sm font-semibold">{label} · Contract term: {amounts?.termMonths === null || !amounts ? "Unknown" : `${amounts.termMonths} months`}</p><table className="w-full text-left text-sm"><thead><tr>{["Basis", "Cost", "Sell", "GP amount", "GP margin"].map((h) => <th className="p-2" key={h}>{h}</th>)}</tr></thead><tbody>{([["Monthly", totals.monthly], ["Upfront", totals.upfront], ["Whole contract", totals.contract]] as const).map(([basis, t]) => <tr className="border-t" key={basis}><td className="p-2 font-semibold">{basis}</td><td className="p-2">{formatPence(t.costPence)}</td><td className="p-2">{formatPence(t.sellPence)}</td><td className={`p-2 ${t.gpPence !== null && t.gpPence < 0 ? "text-red-600" : ""}`}>{formatPence(t.gpPence)}</td><td className="p-2">{t.marginPct === null ? t.sellPence === 0 && t.gpPence !== null ? "N/A (zero sell)" : "Unknown" : `${t.marginPct.toFixed(2)}%`}</td></tr>)}</tbody></table><p className="mt-2 text-xs text-muted-foreground">GP = sell minus cost. Margin = GP / sell, not markup. Whole-term amounts use monthly × explicit months + upfront once. Blank amounts / term stay unknown. GBP; VAT is not calculated.</p></div>;
}
export function LeadPredictionFields({ initial, revision = 1, readOnly = false }: { initial: LeadPrediction | null; revision?: number; readOnly?: boolean }) {
  const [offering, setOffering] = useState(initial?.offering ?? "");
  const [term, setTerm] = useState(initial?.termMonths?.toString() ?? "");
  const [taxNote, setTaxNote] = useState(initial?.taxNote ?? "");
  const [values, setValues] = useState({ monthlyCost: penceInput(initial?.monthlyCostPence ?? null), monthlySell: penceInput(initial?.monthlySellPence ?? null), upfrontCost: penceInput(initial?.upfrontCostPence ?? null), upfrontSell: penceInput(initial?.upfrontSellPence ?? null) });
  let preview: LeadPrediction | null = null, error = "";
  try { preview = parseLeadPrediction({ offering, termMonths: term, taxNote, ...values }); commercialTotals(preview); }
  catch (failure) { if (!(failure instanceof WorkflowError)) throw failure; error = failure.message; }
  return <fieldset disabled={readOnly} className="space-y-3 rounded-xl border p-4"><legend className="px-2 text-sm font-semibold">{readOnly ? "Retained prediction (read-only)" : "Predicted commercial figures"}</legend>
    {!readOnly && <><input type="hidden" name="predictionIncluded" value="1" /><input type="hidden" name="predictionRevision" value={revision} /></>}
    <label className="block text-sm">Service / offering type<select name="offering" aria-label="Lead service offering" className="mt-1 h-10 w-full rounded border bg-background px-3" value={offering} onChange={(e) => setOffering(e.target.value as typeof offering)}><option value="">Not selected</option>{OFFERINGS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    <p className="text-xs text-muted-foreground">This is the offering, not the discovery source type (company, charity, recruitment or tender). No values are generated.</p>
    <div className="grid gap-3 sm:grid-cols-2">{(["monthlyCost", "monthlySell", "upfrontCost", "upfrontSell"] as const).map((key) => <label key={key} className="text-sm">{key === "monthlyCost" ? "Predicted monthly cost £" : key === "monthlySell" ? "Predicted monthly sell £" : key === "upfrontCost" ? "Predicted upfront cost £" : "Predicted upfront sell £"}<Input name={key} aria-label={key} type="number" min={0} step="0.01" value={values[key]} onChange={(e) => setValues((old) => ({ ...old, [key]: e.target.value }))} /></label>)}</div>
    <label className="block text-sm">Contract term (months)<Input name="termMonths" aria-label="Contract term months" type="number" min={1} step={1} value={term} onChange={(e) => setTerm(e.target.value)} /></label>
    <label className="block text-sm">VAT / pricing assumptions (optional; no VAT calculation)<Textarea name="taxNote" maxLength={1000} value={taxNote} onChange={(e) => setTaxNote(e.target.value)} /></label>
    {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : <CommercialTotals amounts={preview} label={readOnly ? "Retained prediction" : "Unsaved prediction preview"} />}
  </fieldset>;
}
