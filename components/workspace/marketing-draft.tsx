"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { EmptyState, Pill, Section } from "@/components/platform/ui";
import { marketingDraftKey, readMarketingDraft, type MarketingTool } from "@/lib/workspace-structures";
import { browserMarketingDrafts, parseMarketingSave, type MarketingDraftRecord, type MarketingDraftSummary } from "@/lib/marketing-drafts";
import { ProposalEditor } from "@/components/workspace/proposal-editor";
import { ProposalView } from "@/components/workspace/proposal-view";
import { PROPOSAL_FIELD, readNativeProposal } from "@/lib/proposal";

export function MarketingDraft({ tool, clients, projects, personKey, initialDraft, initialList }: {
  tool: MarketingTool; clients: { id: string; name: string; parentAccountId: string | null }[];
  projects: { id: string; name: string; clientId: string | null; parentAccountId: string | null }[];
  personKey?: string; initialDraft: MarketingDraftRecord | null; initialList: MarketingDraftSummary[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(initialDraft);
  const [drafts, setDrafts] = useState(initialList);
  const [selectedId, setSelectedId] = useState(initialDraft?.id ?? "");
  const [title, setTitle] = useState(initialDraft?.title ?? "");
  const [clientId, setClientId] = useState(initialDraft?.clientId ?? "");
  const [projectId, setProjectId] = useState(initialDraft?.projectId ?? "");
  const [fields, setFields] = useState<Record<string, string>>(initialDraft?.fields ?? {});
  const [preview, setPreview] = useState<Record<string, string> | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [browserCopies, setBrowserCopies] = useState<ReturnType<typeof browserMarketingDrafts>>([]);
  const [browserCopyKey, setBrowserCopyKey] = useState("");
  const fieldKeys = tool.sections.flatMap((section) => section.fields.map((field) => field.key));
  const key = marketingDraftKey(personKey, tool.key, clientId);
  const populated = Object.values(fields).some((value) => value.trim());
  const finalised = draft?.status === "FINALISED";
  const parentId = clients.find((client) => client.id === clientId)?.parentAccountId;
  const availableProjects = projects.filter((project) => clientId && (project.clientId === clientId || (parentId && project.parentAccountId === parentId)));

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function replaceConfirmed() {
    return !dirty || window.confirm("Replace your unsaved fields? Save them first if you want to keep them.");
  }

  function applySavedRecord(record: MarketingDraftRecord) {
    setDraft(record); setSelectedId(record.id); setTitle(record.title); setClientId(record.clientId ?? "");
    setProjectId(record.projectId ?? ""); setFields(record.fields); setPreview(null); setDirty(false); setConflict(false);
    setDrafts((current) => [record, ...current.filter((entry) => entry.id !== record.id)].slice(0, 100));
    router.replace(`/marketing/${tool.key}?draft=${encodeURIComponent(record.id)}`, { scroll: false });
  }

  async function responseDraft(response: Response): Promise<MarketingDraftRecord | null> {
    const result = await response.json();
    if (!response.ok) { setError(result.error ?? "The app could not complete the draft operation."); setConflict(response.status === 409); return null; }
    if (!result.draft) throw new Error("Missing saved draft response.");
    return result.draft;
  }

  async function saveApp(asNew = false) {
    setError(""); setMessage(""); setPending(true);
    try {
      const data = parseMarketingSave({ id: asNew ? null : draft?.id ?? null, revision: asNew ? null : draft?.revision ?? null, toolKey: tool.key, title, clientId, projectId, fields });
      const record = await responseDraft(await fetch("/api/marketing-drafts", { method: "POST", headers: { "Content-Type": "application/json", ...(fields[PROPOSAL_FIELD] ? { "X-Align-Proposal-Assembly": "1" } : {}) }, body: JSON.stringify(data) }));
      if (record) { applySavedRecord(record); setMessage("Saved in the app. This draft is shared with current all-access users; no external service was called."); }
    } catch (failure) { setError(failure instanceof Error && failure.name !== "TypeError" ? failure.message : "Could not save the app draft. Your fields are still here; check the local server."); }
    finally { setPending(false); }
  }

  async function loadApp(id = selectedId) {
    if (!id || !replaceConfirmed()) return;
    setError(""); setMessage(""); setPending(true);
    try {
      const record = await responseDraft(await fetch(`/api/marketing-drafts/${encodeURIComponent(id)}`));
      if (record) { applySavedRecord(record); setMessage("Loaded the saved app version."); }
    } catch { setError("Could not load the saved app draft. Current fields were not changed."); }
    finally { setPending(false); }
  }

  async function refreshList() {
    setError(""); setPending(true);
    try {
      const response = await fetch(`/api/marketing-drafts?tool=${encodeURIComponent(tool.key)}`);
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Could not refresh saved drafts."); return; }
      setDrafts(result.drafts);
    } catch { setError("Could not refresh saved drafts. Current fields were not changed."); }
    finally { setPending(false); }
  }

  async function workflow(action: "finalise" | "revise") {
    if (!draft || (action === "finalise" && dirty)) return;
    if (action === "finalise" && !window.confirm("Finalise this saved in-app proposal snapshot? It is not sent, approved, accepted or won. Further edits require a new draft.")) return;
    setError(""); setMessage(""); setPending(true);
    try {
      const record = await responseDraft(await fetch(`/api/marketing-drafts/${encodeURIComponent(draft.id)}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, revision: draft.revision }) }));
      if (record) { applySavedRecord(record); setMessage(action === "finalise" ? "Finalised in the app only. The saved content is now read-only." : "Created a new draft. The previous finalised version is unchanged."); }
    } catch { setError("Could not complete the proposal action. No successful finalisation or revision was reported."); }
    finally { setPending(false); }
  }

  function loadDraft(selectedKey = key) {
    if (!replaceConfirmed()) return;
    setMessage(""); setError("");
    try {
      const saved = localStorage.getItem(selectedKey);
      if (!saved) { setMessage("No saved browser draft for this person, tool and account. Your current fields were not changed."); return; }
      const recovered = readMarketingDraft(saved, fieldKeys);
      const copy = browserMarketingDrafts(localStorage, tool.key).find((entry) => entry.key === selectedKey);
      setFields(recovered); setPreview(null); setDirty(true); setDraft(null); setSelectedId(""); setProjectId(recovered[PROPOSAL_FIELD] ? readNativeProposal(recovered[PROPOSAL_FIELD]).quote?.projectId ?? "" : ""); setConflict(false);
      if (copy) setClientId(copy.clientId);
      setMessage("Loaded a browser copy as an unsaved new app draft. Enter a title and explicitly Save in app to import it. The browser copy is unchanged.");
    } catch {
      setError("Could not load the browser draft. It may be invalid or browser storage may be unavailable.");
    }
  }

  function saveDraft() {
    setMessage(""); setError("");
    try {
      const existing = localStorage.getItem(key);
      if (existing !== null && existing !== JSON.stringify(fields) && !window.confirm("Replace the existing browser-only copy for this person, tool and account?")) return;
      localStorage.setItem(key, JSON.stringify(fields));
      setMessage("Browser-only copy saved. App changes still need Save in app; no external connection.");
    } catch {
      setError("Draft was not saved. Browser storage is unavailable or full.");
    }
  }

  return (
    <div className="space-y-6">
      <Link href="/marketing" className="text-sm font-semibold underline">Marketing overview</Link>
      <header className="rounded-2xl bg-navy p-6 text-white">
        <h1 className="text-3xl font-black text-white">{tool.title}</h1>
        <p className="mt-3 text-sm text-white/75">{tool.description}</p>
        <p className="mt-3 text-xs text-brand-cyan">{tool.key === "proposals" ? "Rule-based master assembly and your manual inputs. No AI generation, sending or external connection." : "Manual draft only. No AI generation, sending, posting or document connection."}</p>
      </header>
      <Section title="Shared saved drafts" description="Latest 100 versions for this tool, visible to current all-access users. Creator is display attribution, not authentication or a privacy boundary.">
        <select aria-label="Saved app draft" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="h-11 w-full rounded-xl border bg-background px-3">
          <option value="">Choose a saved app draft</option>
          {drafts.map((entry) => <option key={entry.id} value={entry.id}>{entry.title} - {entry.status} - {new Date(entry.updatedAt).toLocaleString("en-GB")}</option>)}
        </select>
        <div className="mt-3 flex flex-wrap gap-3">
          <Button variant="outline" disabled={pending || !selectedId} onClick={() => loadApp()}>Load selected app draft</Button>
          <Button variant="outline" disabled={pending} onClick={refreshList}>Refresh list</Button>
          <Button variant="outline" disabled={pending} onClick={() => { if (replaceConfirmed()) { setDraft(null); setSelectedId(""); setTitle(""); setFields({}); setProjectId(""); setPreview(null); setDirty(false); setConflict(false); router.replace(`/marketing/${tool.key}`, { scroll: false }); } }}>New draft</Button>
        </div>
        {draft ? <p className="mt-3 text-xs text-muted-foreground">Saved revision {draft.revision} · {draft.status} · Created by {draft.ownerLabel ?? "Not recorded"} (display attribution) · Updated {new Date(draft.updatedAt).toLocaleString("en-GB")}</p> : null}
      </Section>
      <Section title="Draft context" description="Saving Marketing drafts does not update client, project or pipeline records. General drafts have no Client association.">
        <label className="mb-4 block text-sm font-semibold">Draft title
          <input value={title} maxLength={200} readOnly={finalised} onChange={(event) => { setTitle(event.target.value); setDirty(true); }} className="mt-2 block h-11 w-full rounded-xl border bg-background px-3 font-normal" />
        </label>
        <label className="block text-sm font-semibold">Client / single-site Parent (optional)
          <select value={clientId} disabled={finalised} onChange={(event) => { setClientId(event.target.value); setProjectId(""); setPreview(null); setMessage(""); setDirty(true); }} className="mt-2 block h-11 w-full rounded-xl border bg-background px-3 font-normal">
            <option value="">General marketing draft</option>
            {clientId && !clients.some((client) => client.id === clientId) ? <option value={clientId}>Saved Client reference currently unavailable</option> : null}
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>
        {tool.key === "proposals" ? <label className="mt-4 block text-sm font-semibold">Related project / opportunity (optional; reference only)
          <select value={projectId} disabled={finalised || !clientId} onChange={(event) => { setProjectId(event.target.value); setDirty(true); }} className="mt-2 block h-11 w-full rounded-xl border bg-background px-3 font-normal">
            <option value="">No project reference</option>
            {projectId && !availableProjects.some((project) => project.id === projectId) ? <option value={projectId}>Saved project reference currently unavailable</option> : null}
            {availableProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
        </label> : null}
        {finalised ? <p className="mt-3 text-xs text-muted-foreground">Captured context: {draft.clientLabel ?? "General proposal"}{draft.projectLabel ? ` / ${draft.projectLabel}` : ""}. Finalised is not sent, accepted, approved or won.</p> : <p className="mt-3 text-xs text-muted-foreground">Current fields are retained when changing context; the related project is reset. Re-select unavailable references before saving.</p>}
      </Section>
      {tool.key === "proposals" ? <ProposalEditor raw={fields[PROPOSAL_FIELD]} clientId={clientId} projectId={projectId} readOnly={!!finalised} onChange={value => { setFields(current => ({ ...current, [PROPOSAL_FIELD]: value })); setPreview(null); setDirty(true); }} /> : null}
      {tool.sections.filter(section => section.fields.some(field => !field.hidden) && (!fields[PROPOSAL_FIELD] || section.fields.some(field => !field.hidden && fields[field.key]?.trim()))).map((section) => (
        <Section key={section.title} title={section.title}>
          <div className="grid gap-4 md:grid-cols-2">
            {section.fields.filter(field => !field.hidden).map((field) => (
              <label key={field.key} className="block text-sm font-semibold">{field.label}
                <textarea rows={4} maxLength={10000} readOnly={finalised} value={fields[field.key] ?? ""} onChange={(event) => { setFields((current) => ({ ...current, [field.key]: event.target.value })); setDirty(true); }} className="mt-2 block w-full rounded-xl border bg-background p-3 font-normal" />
                {field.hint ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{field.hint}</span> : null}
              </label>
            ))}
          </div>
        </Section>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => saveApp()} disabled={pending || finalised || !populated || !title.trim()}>Save in app</Button>
        {tool.key === "proposals" && draft ? <Button variant="outline" disabled={pending || (!finalised && dirty)} onClick={() => workflow(finalised ? "revise" : "finalise")}>{finalised ? "Revise as new draft" : "Finalise saved proposal"}</Button> : null}
        <Button variant="outline" disabled={!populated} onClick={() => setPreview({ ...fields })}>Preview my draft</Button>
        {draft ? <Link className="text-sm font-semibold underline" href={`/marketing/drafts/${draft.id}`}>Saved / print-friendly view</Link> : null}
        {draft && fields[PROPOSAL_FIELD] ? <a className={`text-sm font-semibold underline ${dirty ? "pointer-events-none opacity-50" : ""}`} aria-disabled={dirty} href={`/api/marketing-drafts/${draft.id}/powerpoint`}>Download saved native PowerPoint</a> : null}
        <Pill tone={dirty ? "warning" : "neutral"}>{dirty ? "Unsaved app edits" : draft?.status ?? "New unsaved draft"}</Pill>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
      {conflict ? <div className="flex gap-3"><Button variant="outline" disabled={pending || !draft} onClick={() => loadApp(draft?.id)}>Reload latest saved version</Button><Button disabled={pending} onClick={() => saveApp(true)}>Save edits as new draft</Button></div> : null}
      {draft?.basedOnId ? <Link className="block text-sm font-semibold underline" href={`/marketing/drafts/${draft.basedOnId}`}>Previous finalised version (unchanged)</Link> : null}
      <Section title="Browser-only copies / recovery" description="Existing browser drafts remain accessible. Loading/importing never clears them; app drafts are separate and shared.">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" disabled={!populated || pending} onClick={saveDraft}>Save local draft</Button>
          <Button variant="outline" disabled={pending} onClick={() => loadDraft()}>Load browser draft</Button>
          <Button variant="outline" disabled={pending} onClick={() => { setError(""); try { setBrowserCopies(browserMarketingDrafts(localStorage, tool.key)); setMessage("Browser draft list refreshed; no copies were changed."); } catch { setError("Browser storage is unavailable."); } }}>Find browser drafts</Button>
        </div>
        <select aria-label="Browser draft recovery" value={browserCopyKey} onChange={(event) => setBrowserCopyKey(event.target.value)} className="mt-3 h-11 w-full rounded-xl border bg-background px-3">
          <option value="">Choose a browser copy for this tool</option>
          {browserCopies.map((copy, index) => <option key={copy.key} value={copy.key}>Browser copy {index + 1} / {copy.personKey} / {copy.clientId ? clients.find((client) => client.id === copy.clientId)?.name ?? "Client reference unavailable" : "General draft"}</option>)}
        </select>
        <Button className="mt-3" variant="outline" disabled={pending || !browserCopyKey} onClick={() => loadDraft(browserCopyKey)}>Load copy as new app draft</Button>
      </Section>
      {preview ? <Section title="Your manual draft preview" description="An explicit snapshot of your own text, not AI-generated content. Preview again after editing.">
        <p className="mb-4 text-sm font-semibold">{clients.find((client) => client.id === clientId)?.name ?? "General marketing draft"}</p>
        {preview[PROPOSAL_FIELD] ? <><p className="mb-3 text-xs">Web / print summary. Download saved native PowerPoint for the actual approved master slide layouts.</p><ProposalView data={readNativeProposal(preview[PROPOSAL_FIELD])} /></> : <div className="space-y-4">{tool.sections.flatMap((section) => section.fields).filter((field) => !field.hidden && preview[field.key]?.trim()).map((field) => (
          <div key={field.key}><h3 className="text-sm font-semibold">{field.label}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{preview[field.key]}</p></div>
        ))}</div>}
      </Section> : <EmptyState>Fill in your own brief, then choose Preview my draft. No generated copy is provided.</EmptyState>}
    </div>
  );
}
