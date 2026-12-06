"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/platform/ui";
import { readNativeProposal, proposalTemplate, proposalFieldLabel, type NativeProposal, type ProposalPage, type ProposalQuote } from "@/lib/proposal";
import { penceInput } from "@/lib/commercial";

type QuoteOption = { id: string; title: string; revision: number };
type Candidate = { quote: ProposalQuote; services: ProposalPage[] };

export function ProposalEditor({ raw, clientId, projectId, readOnly, onChange }: {
  raw: string | undefined; clientId: string; projectId: string; readOnly: boolean; onChange: (value: string) => void;
}) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [library, setLibrary] = useState<ProposalPage[]>([]);
  const [quotes, setQuotes] = useState<QuoteOption[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [selectedQuote, setSelectedQuote] = useState("");
  const [candidate, setCandidate] = useState<Candidate | null>(null);
  const [indices, setIndices] = useState<number[]>([]);
  const [pageId, setPageId] = useState("60");
  let data: NativeProposal | null = null, parseError = "";
  if (raw) {
    try { data = readNativeProposal(raw); }
    catch (failure) { parseError = failure instanceof Error ? failure.message : "The native proposal could not be read."; }
  }
  const mismatch = !!data && data.clientId !== clientId;
  const sourceId = data?.quote?.id;
  useEffect(() => {
    if (!data || !clientId || mismatch) return;
    let active = true;
    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/proposal-template?client=${encodeURIComponent(clientId)}&project=${encodeURIComponent(projectId)}&metadata=1`);
        const result = await response.json();
        if (!response.ok) { if (active) setError(result.error ?? "Could not check the current official quote."); return; }
        if (active) { setQuotes(result.quotes); setCurrentId(result.currentQuoteId); }
      } catch { if (active) setError("Could not refresh quote references. The retained proposal content is unchanged."); }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  // Only context / source identity triggers metadata checks; typing never reassembles a proposal.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientId, projectId, mismatch, sourceId, !!data]);

  function update(next: NativeProposal) { onChange(JSON.stringify(next)); }
  async function loadLibrary(begin = false) {
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/proposal-template?client=${encodeURIComponent(clientId)}&project=${encodeURIComponent(projectId)}`);
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Could not load the approved master."); return; }
      setLibrary(result.pages); setQuotes(result.quotes); setCurrentId(result.currentQuoteId);
      if (begin) {
        if (raw && !window.confirm("Replace this native assembly? Legacy draft fields remain unchanged. No old client facts or old deck rates will be imported.")) return;
        update(readNativeProposal(JSON.stringify(result.proposal)));
      }
    } catch (failure) { setError(failure instanceof Error && failure.name !== "TypeError" ? failure.message : "Could not load the local master. Existing fields are unchanged."); }
    finally { setPending(false); }
  }
  async function previewQuote() {
    setPending(true); setError(""); setCandidate(null);
    try {
      const response = await fetch("/api/proposal-template", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId, projectId, quoteId: selectedQuote }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Could not prepare the quote preview."); return; }
      setCandidate(result); setIndices(result.quote.rows.map((row: { index: number }) => row.index));
    } catch { setError("Could not prepare the quote preview. Existing proposal fields are unchanged."); }
    finally { setPending(false); }
  }
  function applyQuote() {
    if (!data || !candidate || !indices.length || mismatch) return;
    if ((data.quote || data.services.length) && !window.confirm("Replace the current selected quote / recommended service pages with this selection? Edited core service copy will be replaced. Bespoke narrative and Additional services remain unchanged. Nothing is saved until Save in app.")) return;
    update({ ...data, quote: { ...candidate.quote, rows: candidate.quote.rows.filter(row => indices.includes(row.index)) },
      services: candidate.services.filter(page => page.quoteIndex !== null && indices.includes(page.quoteIndex)) });
    setCandidate(null);
  }
  function addPage(additional: boolean) {
    if (!data) return;
    const page = library.find(item => item.template === Number(pageId));
    if (!page) { setError("Load the master service library before adding a page."); return; }
    update({ ...data, [additional ? "additional" : "services"]: [...data[additional ? "additional" : "services"], { ...page, fields: { ...page.fields } }] });
  }
  function editPage(additional: boolean, index: number, next: ProposalPage) {
    if (!data) return;
    const key = additional ? "additional" : "services";
    update({ ...data, [key]: data[key].map((page, position) => position === index ? next : page) });
  }
  function removePage(additional: boolean, index: number) {
    if (!data || !window.confirm("Remove this service page and, if quoted, its selected pricing item? No quote record is changed.")) return;
    const key = additional ? "additional" : "services", removed = data[key][index];
    const rows = data.quote?.rows.filter(row => row.index !== removed.quoteIndex) ?? [];
    update({ ...data, [key]: data[key].filter((_, position) => position !== index),
      quote: !additional && data.quote && removed.quoteIndex !== null ? rows.length ? { ...data.quote, rows } : null : data.quote });
  }
  const input = (label: string, value: string, maxLength: number, change: (value: string) => void) => <label className="block text-sm font-semibold">{label}<textarea rows={4} value={value} maxLength={maxLength} readOnly={readOnly || mismatch} onChange={event => change(event.target.value)} className="mt-2 block w-full rounded-xl border bg-background p-3 font-normal" /></label>;
  const pageEditors = (pages: ProposalPage[], additional: boolean) => pages.map((page, index) => <details key={index} className="rounded-xl border p-4">
    <summary className="cursor-pointer font-semibold">{index + 1}. {page.title || "Service title not provided"}</summary>
    <p className="mt-2 text-xs text-muted-foreground">Master slide {page.template}: {proposalTemplate(page.template).title}. {page.template === 60 ? "Editable master scope layout: no unrelated technical one-pager has been inferred." : "Standard master copy; review licensing and edit the actual client scope before issue."}</p>
    <div className="mt-3 space-y-3">{input("Service title", page.title, 100, title => editPage(additional, index, { ...page, title }))}
      {Object.entries(page.fields).map(([key, text]) => <div key={key}>{input(proposalFieldLabel(key, page.template), text, 1600, value => editPage(additional, index, { ...page, fields: { ...page.fields, [key]: value } }))}</div>)}
    </div>
    {!readOnly ? <Button className="mt-3" variant="outline" disabled={mismatch} onClick={() => removePage(additional, index)}>Remove page / selected item</Button> : null}
  </details>);
  return <Section title="Approved master proposal format" description="Rule-based assembly from your supplied master: native six-service recommendation tiles and unchanged pricing-card designs. All changes remain unsaved until Save in app.">
    {!data || parseError ? <><p className="text-sm">Who Unleashed → What we heard → Our services → What we recommend → Pricing → Individual recommended services → Optional Additional services. Legacy manual drafts are retained unchanged.</p><Button className="mt-3" disabled={pending || readOnly || !clientId} onClick={() => loadLibrary(true)}>Use supplied master format</Button>{!clientId ? <p className="mt-2 text-xs">Select a Client before starting a master-format proposal.</p> : null}</> : <div className="space-y-5">
      {mismatch ? <p role="alert" className="text-sm text-destructive">This assembly belongs to another Client. Keep its original context or start a new draft; its content has not been erased.</p> : null}
      {input("Who are Unleashed — reusable, editable company copy", data.who, 1200, who => update({ ...data, who }))}
      {input("What we heard — your bespoke discovery", data.heard, 10000, heard => update({ ...data, heard }))}
      <div className="space-y-3"><h3 className="font-bold">Our services</h3>{data.ourServices.map((text, index) => <div key={index}>{input(["Fractional CTO", "Fractional CISO", "Managed IT Support"][index], text, 600, value => update({ ...data, ourServices: data.ourServices.map((old, position) => position === index ? value : old) }))}</div>)}</div>
      {input("What we recommend — your bespoke rationale", data.recommend, 10000, recommend => update({ ...data, recommend }))}
      <div className="space-y-3 rounded-xl border p-4"><h3 className="font-bold">Explicitly select official quote / items</h3><p className="text-xs">Only SELL, quantity and contract term are captured. Cost / GP and internal quote notes are not imported. Historical OFFICIAL snapshots are selectable; edited narrative is never automatically reassembled.</p>
        {data.quote ? <p className="text-xs">Retained source: {data.quote.id} / revision {data.quote.revision}. {currentId && currentId !== data.quote.id ? "A different official quote is current. Explicitly preview / apply it if you want to refresh; this snapshot is unchanged." : "No automatic pricing refresh."}</p> : <p className="text-xs">No official source selected. Figures remain unset.</p>}
        <select aria-label="Official proposal quote" className="h-11 w-full rounded-xl border bg-background px-3" value={selectedQuote} disabled={readOnly || mismatch || !projectId} onChange={event => { setSelectedQuote(event.target.value); setCandidate(null); }}><option value="">Choose an OFFICIAL snapshot</option>{quotes.map(quote => <option key={quote.id} value={quote.id}>{quote.title} / r{quote.revision}{quote.id === currentId ? " / current" : " / historical"}</option>)}</select>
        {!projectId ? <p className="text-xs">Select the related project to choose a quote. No source is inferred from the Client alone.</p> : null}
        <Button variant="outline" disabled={pending || readOnly || mismatch || !selectedQuote} onClick={previewQuote}>Preview quote items</Button>
        {candidate ? <div className="space-y-3">{candidate.quote.rows.map(row => <label key={row.index} className="flex gap-3 text-sm"><input type="checkbox" checked={indices.includes(row.index)} onChange={() => setIndices(old => old.includes(row.index) ? old.filter(index => index !== row.index) : [...old, row.index])} /><span>{candidate.services.find(page => page.quoteIndex === row.index)?.title} / {row.billing ?? "Unknown basis"} / unit SELL {row.unitSellPence === null ? "Not provided" : `GBP ${penceInput(row.unitSellPence)}`}</span></label>)}<Button disabled={!indices.length || readOnly || mismatch} onClick={applyQuote}>Apply selected items / standard pages</Button></div> : null}
      </div>
      {input("Pricing — client-facing note / manually supplied figures (optional)", data.pricingNote, 1000, pricingNote => update({ ...data, pricingNote }))}
      <div className="space-y-3"><h3 className="font-bold">Your recommended services explained individually</h3>{pageEditors(data.services, false)}</div>
      <div className="space-y-3"><h3 className="font-bold">Additional services — optional, not quoted / included</h3>{pageEditors(data.additional, true)}</div>
      {!readOnly ? <div className="space-y-3 rounded-xl border p-4"><Button variant="outline" disabled={pending || mismatch} onClick={() => loadLibrary()}>Load approved service-page library</Button><select aria-label="Master service page" value={pageId} onChange={event => setPageId(event.target.value)} className="h-11 w-full rounded-xl border bg-background px-3">{library.length ? library.map(page => <option key={page.template} value={page.template}>{page.title} / master {page.template}</option>) : <option value="60">Load master pages first</option>}</select><div className="flex flex-wrap gap-3"><Button variant="outline" disabled={mismatch || !library.length || data.services.length >= 100} onClick={() => addPage(false)}>Add manually selected recommended page</Button><Button variant="outline" disabled={mismatch || !library.length || data.additional.length >= 25} onClick={() => addPage(true)}>Add optional Additional services page</Button></div><p className="text-xs">Manual pages do not enter quote totals. Unknown/custom quote items use the supplied editable scope layout rather than an unrelated one-pager. Longer edited copy continues on supplied editable scope pages, not unreadably shrunken text.</p></div> : null}
    </div>}
    {error || parseError ? <p role="alert" className="mt-3 text-sm text-destructive">{error || parseError}</p> : null}
  </Section>;
}
