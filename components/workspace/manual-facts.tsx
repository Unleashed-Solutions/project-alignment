"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { actualTotals, actualGpVariance, comparableActualBaseline, noticeDeadline, parseActualFacts, parseRenewalFacts, type RenewalFacts, type ActualFacts } from "@/lib/renewals-profitability";
import { penceInput } from "@/lib/commercial";
import { formatPence } from "@/components/workspace/commercial-fields";
import { WorkflowError } from "@/lib/workflow-input";

async function post(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Manual facts were not saved.");
  return data;
}
export function RenewalFactsForm({ clientId, sourceKey, initial, revision }: { clientId: string; sourceKey?: string; initial: RenewalFacts; revision: number }) {
  const router = useRouter(), [error, setError] = useState(""), [saved, setSaved] = useState(""), [busy, setBusy] = useState(false);
  const [values, setValues] = useState({ name: initial.name, endDate: initial.endDate ?? "", noticeValue: initial.noticeValue?.toString() ?? "", noticeUnit: initial.noticeUnit ?? "", owner: initial.owner, nextAction: initial.nextAction, source: initial.source });
  const [reference, setReference] = useState(sourceKey), [currentRevision, setRevision] = useState(revision);
  let deadline: string | null = null;
  try { deadline = noticeDeadline(parseRenewalFacts(values)); } catch (error) { if (!(error instanceof WorkflowError)) throw error; }
  return <form className="space-y-3 rounded-xl border p-4" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setError(""); setSaved("");
    try { const data = await post("/api/renewals", { clientId, sourceKey: reference ?? null, revision: currentRevision, facts: values }); setReference(data.sourceKey); setRevision(data.revision); setSaved(`Saved retained revision ${data.revision}.`); router.refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : "Renewal facts were not saved."); } finally { setBusy(false); }
  }}>
    <label className="block text-sm">Contract / renewal name<Input value={values.name} onChange={e => setValues({ ...values, name: e.target.value })} required maxLength={200} /></label>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-sm">Explicit contract expiry<Input type="date" value={values.endDate} onChange={e => setValues({ ...values, endDate: e.target.value })} /></label>
      <label className="text-sm">Notice period (blank = unknown)<Input type="number" min={0} step={1} value={values.noticeValue} onChange={e => setValues({ ...values, noticeValue: e.target.value })} /></label>
      <label className="text-sm">Notice unit<select className="block h-10 w-full rounded border bg-background px-2" value={values.noticeUnit} onChange={e => setValues({ ...values, noticeUnit: e.target.value })}><option value="">Unknown</option><option value="DAYS">Calendar days</option><option value="MONTHS">Calendar months</option></select></label>
    </div>
    <p className="text-sm">Unsaved notice-deadline preview: {deadline ?? "Unknown"}. Calendar months clamp to month-end; no working-day, holiday or automatic-renewal policy is inferred.</p>
    <label className="block text-sm">Owner<Input value={values.owner} onChange={e => setValues({ ...values, owner: e.target.value })} maxLength={200} /></label>
    <label className="block text-sm">Next action<Textarea value={values.nextAction} onChange={e => setValues({ ...values, nextAction: e.target.value })} maxLength={2000} /></label>
    <label className="block text-sm">Recorded facts source / provenance<Textarea required value={values.source} onChange={e => setValues({ ...values, source: e.target.value })} maxLength={2000} /></label>
    <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save renewal facts"}</Button>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}{saved && <p role="status" className="text-sm">{saved}</p>}
  </form>;
}
export function ActualFigures({ facts, quoteSnapshot }: { facts: ActualFacts; quoteSnapshot: string | null }) {
  const actual = actualTotals(facts), baseline = comparableActualBaseline(facts, quoteSnapshot);
  const rows: Array<[string, ReturnType<typeof actualTotals>]> = [["Recorded actuals", actual]];
  if (baseline) rows.push(["Retained comparable official quote", baseline]);
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{["Basis / period", "Cost", "Sell / realised revenue", "GP", "Margin"].map(label => <th className="p-2" key={label}>{label}</th>)}</tr></thead><tbody>{rows.map(([label, totals]) => {
    return <tr className="border-t" key={label}><td className="p-2">{label}</td><td className="p-2">{formatPence(totals.costPence)}</td><td className="p-2">{formatPence(totals.sellPence)}</td><td className={`p-2 ${totals.gpPence !== null && totals.gpPence < 0 ? "text-red-600" : ""}`}>{formatPence(totals.gpPence)}</td><td className="p-2">{totals.marginPct === null ? totals.sellPence === 0 && totals.gpPence !== null ? "N/A (zero sell)" : "Unknown" : `${totals.marginPct.toFixed(2)}%`}</td></tr>;
  })}</tbody></table>{baseline && <p className="text-sm">GP variance against the same quoted basis: {formatPence(actualGpVariance(facts, quoteSnapshot))}.</p>}{!baseline && <p className="text-sm">No directly comparable official baseline. Cumulative delivery-to-date is not compared with a whole-contract quote.</p>}</div>;
}
export function ActualFactsForm({ projectId, initial, revision, quoteSnapshot }: { projectId: string; initial: ActualFacts | null; revision: number; quoteSnapshot: string | null }) {
  const router = useRouter(), [error, setError] = useState(""), [saved, setSaved] = useState(""), [busy, setBusy] = useState(false), [currentRevision, setRevision] = useState(revision);
  const [values, setValues] = useState({ basis: initial?.basis ?? "DELIVERY_TO_DATE", periodKey: initial?.basis === "MONTHLY" ? initial.periodKey : "", asOfDate: initial?.asOfDate ?? "", labourCost: penceInput(initial?.labourCostPence ?? null), supplierCost: penceInput(initial?.supplierCostPence ?? null), otherCost: penceInput(initial?.otherCostPence ?? null), revenue: penceInput(initial?.revenuePence ?? null), source: initial?.source ?? "" });
  let preview: ActualFacts | null = null, previewError = "";
  try { preview = parseActualFacts(values); actualTotals(preview); actualGpVariance(preview, quoteSnapshot); } catch (error) { if (!(error instanceof WorkflowError)) throw error; previewError = error.message; preview = null; }
  return <form className="space-y-3 rounded-xl border p-4" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setError(""); setSaved("");
    try { const data = await post("/api/project-actuals", { projectId, revision: currentRevision, facts: values }); setRevision(data.revision); setSaved(`Saved retained actuals revision ${data.revision}.`); router.refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : "Actuals were not saved."); } finally { setBusy(false); }
  }}>
    {initial ? <p className="text-sm font-semibold">Basis: {initial.basis.replaceAll("_", " ")} / {initial.periodKey}</p> : <>
      <label className="block text-sm">Actuals basis<select className="block h-10 rounded border bg-background px-2" value={values.basis} onChange={e => setValues({ ...values, basis: e.target.value as ActualFacts["basis"] })}><option value="DELIVERY_TO_DATE">Cumulative delivery-to-date (replace snapshot, do not sum revisions)</option><option value="UPFRONT">Upfront / one-off delivery only</option><option value="MONTHLY">One actual monthly period</option></select></label>
      {values.basis === "MONTHLY" && <label className="block text-sm">Actual period<Input type="month" value={values.periodKey} onChange={e => setValues({ ...values, periodKey: e.target.value })} required /></label>}
    </>}
    <label className="block text-sm">Actuals as-of date<Input type="date" value={values.asOfDate} onChange={e => setValues({ ...values, asOfDate: e.target.value })} required /></label>
    <p className="text-sm">Enter actual incurred costs and realised revenue for this basis/period only. Planned hours/task budgets are not actual costs; quotes are not realised revenue. Blank is incomplete; explicitly enter 0 where no cost/revenue was incurred. Do not enter staff salaries.</p>
    <div className="grid gap-3 sm:grid-cols-2">{([["labourCost", "Actual incurred labour cost GBP"], ["supplierCost", "Actual incurred supplier cost GBP"], ["otherCost", "Actual incurred other cost GBP"], ["revenue", "Actual realised sell/revenue GBP"]] as const).map(([key, label]) => <label className="text-sm" key={key}>{label}<Input type="number" min={0} step="0.01" value={values[key]} onChange={e => setValues({ ...values, [key]: e.target.value })} /></label>)}</div>
    <label className="block text-sm">Actuals source / period coverage<Textarea required maxLength={2000} value={values.source} onChange={e => setValues({ ...values, source: e.target.value })} /></label>
    {preview ? <ActualFigures facts={preview} quoteSnapshot={quoteSnapshot} /> : <p className="text-sm">Preview unavailable: {previewError}</p>}
    <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save actuals snapshot"}</Button>
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}{saved && <p role="status" className="text-sm">{saved}</p>}
  </form>;
}
