"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CommercialTotals } from "@/components/workspace/commercial-fields";
import { postWorkflow } from "@/components/workspace/workflow-request";
import { OFFERINGS, parseQuoteContent, penceInput, quantityInput, quoteAmounts } from "@/lib/commercial";
import { WorkflowError } from "@/lib/workflow-input";
import type { getQuoteWorkspace } from "@/lib/commercial.server";
type Workspace = Awaited<ReturnType<typeof getQuoteWorkspace>>;
type Line = { offering: string; description: string; billing: string; quantity: string; unitCost: string; unitSell: string };
const blankLine = (): Line => ({ offering: "", description: "", billing: "", quantity: "1", unitCost: "", unitSell: "" });
export function QuoteEditor({ project, quote }: { project: Workspace["project"]; quote: Workspace["quotes"][number] | null }) {
  const router = useRouter();
  const draft = !quote || quote.status === "DRAFT";
  const [title, setTitle] = useState(quote?.title ?? `${project.name.slice(0, 175)} - quote`);
  const [term, setTerm] = useState(quote?.content.termMonths?.toString() ?? "");
  const [taxNote, setNote] = useState(quote?.content.taxNote ?? "");
  const [lines, setLines] = useState<Line[]>(quote?.content.lines.map((l) => ({ offering: l.offering ?? "", description: l.description, billing: l.billing ?? "", quantity: quantityInput(l.quantityMilli), unitCost: penceInput(l.unitCostPence), unitSell: penceInput(l.unitSellPence) })) ?? [blankLine()]);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const content = { termMonths: term, taxNote, lines };
  const savedInput = quote ? { termMonths: quote.content.termMonths?.toString() ?? "", taxNote: quote.content.taxNote, lines: quote.content.lines.map((l) => ({ offering: l.offering ?? "", description: l.description, billing: l.billing ?? "", quantity: quantityInput(l.quantityMilli), unitCost: penceInput(l.unitCostPence), unitSell: penceInput(l.unitSellPence) })) } : null;
  const dirty = draft && (!quote || title !== quote.title || JSON.stringify(content) !== JSON.stringify(savedInput));
  let preview = null, previewError = "";
  try { preview = quoteAmounts(parseQuoteContent(content)); }
  catch (failure) { if (!(failure instanceof WorkflowError)) throw failure; previewError = failure.message; }
  async function act(action: "quote-save" | "quote-apply" | "quote-revise") {
    setPending(true); setError("");
    try {
      const result = await postWorkflow("/api/commercial", { action, projectId: project.id, ...(quote ? { id: quote.id } : {}),
        ...(action === "quote-save" ? { title, content, ...(quote ? { revision: quote.revision } : {}) } : action === "quote-apply" ? { revision: quote?.revision, projectRevision: project.commercialRevision } : {}) });
      const saved = result.quote;
      if (!saved || typeof saved !== "object" || !("id" in saved) || typeof saved.id !== "string") throw new Error("The saved quote response is invalid.");
      router.replace(`/opportunities/quotes/${project.id}?quote=${encodeURIComponent(saved.id)}`); router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Quote action failed."); }
    finally { setPending(false); }
  }
  function edit(index: number, key: keyof Line, value: string) { setLines((old) => old.map((l, i) => i === index ? { ...l, [key]: value } : l)); }
  return <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void act("quote-save"); }}>
    {error && <p role="alert" className="rounded border border-red-400 p-3 text-sm">{error} Your unsaved inputs have been retained.</p>}
    <p className="text-sm">{draft ? "Draft: Save does not change active opportunity figures or stage." : "Official financial snapshot: immutable. Start a linked revision to edit."} No quote is emailed, accepted or marked won by this workflow.</p>
    <fieldset disabled={!draft || pending} className="space-y-3">
      <label className="block text-sm">Quote title<Input required value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="block text-sm">Quote contract term (months)<Input aria-label="Quote contract term months" type="number" min={1} step={1} value={term} onChange={(e) => setTerm(e.target.value)} /></label>
      <label className="block text-sm">VAT / pricing assumptions (no VAT calculation)<Textarea value={taxNote} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></label>
      {lines.map((line, index) => <div key={index} className="space-y-3 rounded-xl border p-4"><p className="text-sm font-semibold">Manual line {index + 1}</p>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Service / offering<select aria-label={`Line ${index + 1} offering`} className="h-10 w-full rounded border bg-background" value={line.offering} onChange={(e) => edit(index, "offering", e.target.value)}><option value="">Select offering</option>{OFFERINGS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
        <label className="text-sm">Billing basis<select aria-label={`Line ${index + 1} billing`} className="h-10 w-full rounded border bg-background" value={line.billing} onChange={(e) => edit(index, "billing", e.target.value)}><option value="">Select basis</option><option value="MONTHLY">Monthly recurring</option><option value="UPFRONT">Upfront / one-off</option></select></label></div>
        <label className="block text-sm">Description<Input aria-label={`Line ${index + 1} description`} maxLength={1000} value={line.description} onChange={(e) => edit(index, "description", e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-3">{(["quantity", "unitCost", "unitSell"] as const).map((key) => <label className="text-sm" key={key}>{key === "quantity" ? "Quantity" : key === "unitCost" ? "Unit cost £" : "Unit sell £"}<Input aria-label={`Line ${index + 1} ${key}`} type="number" min={key === "quantity" ? 0.001 : 0} step={key === "quantity" ? "0.001" : "0.01"} value={line[key]} onChange={(e) => edit(index, key, e.target.value)} /></label>)}</div>
        <Button type="button" variant="outline" onClick={() => setLines((old) => old.filter((_, i) => i !== index))}>Remove line {index + 1}</Button>
      </div>)}
      <Button type="button" variant="outline" disabled={lines.length >= 100} onClick={() => setLines((old) => [...old, blankLine()])}>Add manual line</Button>
    </fieldset>
    {previewError ? <p role="alert" className="text-sm text-red-600">{previewError}</p> : <CommercialTotals amounts={preview} label={draft ? "Unsaved draft totals" : "Official snapshot totals"} />}
    <div className="flex flex-wrap gap-3">{draft && <Button type="submit" disabled={pending}>Save draft quote</Button>}
      {quote && <Button type="button" variant="outline" disabled={pending || dirty || project.officialQuoteId === quote.id} onClick={() => void act("quote-apply")}>Apply saved quote as official figures</Button>}
      {!draft && <Button type="button" variant="outline" disabled={pending} onClick={() => void act("quote-revise")}>Create linked draft revision</Button>}
    </div>
    {draft && quote && <p className="text-xs text-muted-foreground">Apply uses the saved draft, not unsaved fields above. Save edits first. Applying requires complete lines and an explicit term, moves open opportunities to Quoting and preserves the prediction. Closed stages remain closed.</p>}
  </form>;
}
