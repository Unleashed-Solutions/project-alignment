"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Section } from "@/components/platform/ui";
import { postWorkflow, workflowSavedRecord } from "@/components/workspace/workflow-request";
import { parseScopeContent, type ScopeContent, type ScopeRecord } from "@/lib/scopes-of-work";
import { applyProjectScopeTemplate, PROJECT_SCOPE_SOURCE, PROJECT_SCOPE_TEMPLATES } from "@/lib/project-scope-templates";

type Options = {
  clients: { id: string; name: string; parentAccountId: string | null }[];
  people: { key: string; name: string; title: string }[];
  projects: { id: string; name: string; clientId: string | null; parentAccountId: string | null; pipelineStage: string }[];
};
const empty: ScopeContent = { description: "", deliverables: "", assumptions: "", exclusions: "", pricing: "", tasks: [] };
const selectClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export function ScopeEditor({ initial, options }: { initial?: ScopeRecord; options: Options }) {
  const router = useRouter();
  const [id, setId] = useState(initial?.id ?? "");
  const [revision, setRevision] = useState(initial?.revision ?? 0);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [clientId, setClient] = useState(initial?.clientId ?? "");
  const [opportunityId, setOpportunity] = useState(initial?.opportunityId ?? "");
  const [content, setContent] = useState<ScopeContent>(initial?.content ?? empty);
  const [saved, setSaved] = useState(JSON.stringify({ title: initial?.title ?? "", clientId: initial?.clientId ?? "", opportunityId: initial?.opportunityId ?? "", content: initial?.content ?? empty }));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [projectId, setProject] = useState(initial?.projectId ?? "");
  const [templateId, setTemplate] = useState(initial?.content.projectType ?? "");
  const template = PROJECT_SCOPE_TEMPLATES.find(item => item.id === templateId);
  const dirty = saved !== JSON.stringify({ title, clientId, opportunityId, content });
  const readonly = initial?.status === "HANDED_OVER" || !!projectId;
  const parentId = options.clients.find((c) => c.id === clientId)?.parentAccountId;
  const updateTask = (index: number, patch: Partial<ScopeContent["tasks"][number]>) => setContent((c) => ({ ...c, tasks: c.tasks.map((t, i) => i === index ? { ...t, ...patch } : t) }));
  async function save() {
    setPending(true); setError(""); setFeedback("");
    try {
      const result = await postWorkflow("/api/scopes-of-work", {
        action: "save", ...(id ? { id, revision } : {}), title, clientId: clientId || null, opportunityId: opportunityId || null,
        content: { ...content, tasks: content.tasks.map((t) => ({ title: t.title, description: t.description, hours: t.hours, engineerKey: t.engineerKey })) },
      });
      const record = workflowSavedRecord(result.scope); setId(record.id); setRevision(record.revision);
      const savedContent = parseScopeContent(record.record.content, true);
      setContent(savedContent);
      setSaved(JSON.stringify({ title, clientId, opportunityId, content: savedContent })); setFeedback("Scope saved in app. No project or sale status has changed.");
      if (!initial) router.push(`/marketing/scopes/${record.id}`); else router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Scope save failed."); }
    finally { setPending(false); }
  }
  async function handover() {
    if (!window.confirm("Add saved scope tasks to the linked existing project, or create one new project? The saved scope becomes a retained read-only handover snapshot. This does not mark a sale won.")) return;
    setPending(true); setError("");
    try {
      const result = await postWorkflow("/api/scopes-of-work", { action: "handover", id, revision });
      if (typeof result.projectId !== "string") throw new Error("The app did not confirm a project. Reload before retrying.");
      setProject(result.projectId); setRevision(workflowSavedRecord(result.scope).revision); setFeedback("Handover recorded. Repeating it reuses this project without adding duplicate tasks."); router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Project handover failed."); }
    finally { setPending(false); }
  }
  return <div className="space-y-5">
    {error && <p role="alert" className="rounded border border-red-400 p-3 text-sm">{error} {id && <Button variant="outline" type="button" onClick={() => { if (window.confirm("Discard unsaved scope fields and reload the latest record?")) window.location.reload(); }}>Reload latest</Button>}</p>}
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
    <Section title={readonly ? "Retained handover snapshot" : "Scope of Works"} description="Manual shared pre-sales scope. Explicit Save and Add to projects only; no generated scopes, won-stage changes or external connections.">
      <fieldset disabled={pending || readonly} className="space-y-3">
        <div className="space-y-3 rounded-xl border p-4">
          <label className="block text-sm">Verified project type / scope starting point<select aria-label="Verified project type" className={selectClass} value={templateId} onChange={event => setTemplate(event.target.value)}><option value="">Manual / custom scope</option>{PROJECT_SCOPE_TEMPLATES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <p className="text-xs text-muted-foreground"><a href={PROJECT_SCOPE_SOURCE} target="_blank" rel="noreferrer" className="underline">Public reference</a> contains short project descriptions, not complete delivery scopes. No old prices, effort defaults or licence entitlements are imported. Verify licensing, quantities and Client-specific scope manually. Its Wi-Fi bands overlap at 9 access points; review the appropriate band.</p>
          {template && <><p className="text-sm font-medium">{template.name}</p><p className="whitespace-pre-wrap text-sm">{template.description || "No non-financial scope text supplied. Enter the migration scope manually."}</p>
            <Button type="button" variant="outline" onClick={() => {
              if ((title.trim() || content.description.trim()) && !window.confirm("Replace the scope title and description with this starting point? All tasks, hours, engineers, pricing, deliverables, assumptions, exclusions and account references stay unchanged.")) return;
              setTitle(template.name); setContent(current => applyProjectScopeTemplate(current, template.id)); setFeedback("Starting point applied locally. Tailor it and Save scope explicitly.");
            }}>Apply type and description to draft</Button></>}
          {content.projectType && <p className="text-xs text-muted-foreground">Applied project type: {PROJECT_SCOPE_TEMPLATES.find(item => item.id === content.projectType)?.name}. Selecting a different preview does not change the saved scope.</p>}
          {!template && content.projectType && <Button type="button" variant="outline" onClick={() => setContent(current => ({ ...current, projectType: null }))}>Use manual type without changing any fields</Button>}
        </div>
        <label className="block text-sm">Scope title<Input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block text-sm">Client<select aria-label="Scope Client" className={selectClass} value={clientId} onChange={(e) => { setClient(e.target.value); setOpportunity(""); }}><option value="">Not yet associated</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block text-sm">Existing opportunity / project (optional)<select aria-label="Scope opportunity" className={selectClass} value={opportunityId} onChange={(e) => setOpportunity(e.target.value)}><option value="">Create one new Client project at handover</option>{options.projects.filter((p) => p.clientId === clientId || (!!parentId && p.parentAccountId === parentId)).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.pipelineStage}</option>)}</select></label>
        {([["description", "Scope description"], ["deliverables", "Deliverables / responsibilities"], ["assumptions", "Assumptions"], ["exclusions", "Exclusions"], ["pricing", "User-entered pricing / currency / tax assumptions (optional)"]] as const).map(([key, label]) => <label key={key} className="block text-sm">{label}<Textarea maxLength={10000} value={content[key]} onChange={(e) => setContent((c) => ({ ...c, [key]: e.target.value }))} /></label>)}
      </fieldset>
    </Section>
    <Section title="Planned tasks / engineer / time allocation" description="Named tasks with positive planned hours are required for handover. Unassigned engineers remain explicit. These are pre-sales tasks, not audit findings; costs are never invented from time.">
      <fieldset disabled={pending || readonly} className="space-y-4">{content.tasks.map((t, i) => <div key={i} className="space-y-2 rounded-xl border p-3">
        <label className="block text-sm">Task {i + 1} title<Input aria-label={`Task ${i + 1} title`} maxLength={200} value={t.title} onChange={(e) => updateTask(i, { title: e.target.value })} /></label>
        <label className="block text-sm">Task description<Textarea maxLength={2000} value={t.description} onChange={(e) => updateTask(i, { description: e.target.value })} /></label>
        <label className="block text-sm">Planned hours<Input aria-label={`Task ${i + 1} planned hours`} type="number" step="any" min={0} max={10000} value={t.hours ?? ""} onChange={(e) => updateTask(i, { hours: e.target.value === "" ? null : Number(e.target.value) })} /></label>
        <label className="block text-sm">Engineer<select aria-label={`Task ${i + 1} engineer`} className={selectClass} value={t.engineerKey ?? ""} onChange={(e) => updateTask(i, { engineerKey: e.target.value || null })}><option value="">Unassigned</option>{options.people.map((p) => <option key={p.key} value={p.key}>{p.name} — {p.title}</option>)}</select></label>
        {readonly && <p className="text-sm">Captured engineer: {t.engineerLabel ?? "Unassigned"}</p>}
        <Button type="button" variant="outline" onClick={() => setContent((c) => ({ ...c, tasks: c.tasks.filter((_, n) => n !== i) }))}>Remove unsaved task</Button>
      </div>)}<Button type="button" variant="outline" disabled={content.tasks.length >= 50} onClick={() => setContent((c) => ({ ...c, tasks: [...c.tasks, { title: "", description: "", hours: null, engineerKey: null }] }))}>Add planned task</Button></fieldset>
    </Section>
    {!readonly && <div className="flex flex-wrap items-center gap-3"><Button disabled={pending} onClick={() => void save()}>Save scope in app</Button><Button disabled={pending || !id || dirty} onClick={() => void handover()}>Add to projects</Button><span className="text-sm">{dirty ? "Unsaved fields — save before handover" : id ? "Saved scope" : "Not yet saved"}</span></div>}
    {projectId && <Link href={`/projects/${projectId}`} className="font-semibold underline">Open handover project / assign task time</Link>}
  </div>;
}
