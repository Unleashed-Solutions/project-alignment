"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState, Pill, Section } from "@/components/platform/ui";
import { marketingDraftKey, readMarketingDraft, type MarketingTool } from "@/lib/workspace-structures";

export function MarketingDraft({ tool, clients, personKey }: {
  tool: MarketingTool; clients: { id: string; name: string }[]; personKey?: string;
}) {
  const [clientId, setClientId] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<Record<string, string> | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const fieldKeys = tool.sections.flatMap((section) => section.fields.map((field) => field.key));
  const key = marketingDraftKey(personKey, tool.key, clientId);
  const populated = Object.values(fields).some((value) => value.trim());

  function loadDraft() {
    if (dirty && !window.confirm("Replace the unsaved fields with the saved draft for this account?")) return;
    setMessage(""); setError("");
    try {
      const saved = localStorage.getItem(key);
      if (!saved) { setMessage("No saved browser draft for this person, tool and account. Your current fields were not changed."); return; }
      setFields(readMarketingDraft(saved, fieldKeys)); setPreview(null); setDirty(false);
      setMessage("Loaded the saved browser draft. Nothing was fetched or saved to the server.");
    } catch {
      setError("Could not load the browser draft. It may be invalid or browser storage may be unavailable.");
    }
  }

  function saveDraft() {
    setMessage(""); setError("");
    try {
      localStorage.setItem(key, JSON.stringify(fields)); setDirty(false);
      setMessage("Saved in this browser for this person, tool and account only. No server save or external connection.");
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
        <p className="mt-3 text-xs text-brand-cyan">Manual draft only. No AI generation, sending, posting or document connection.</p>
      </header>
      <Section title="Draft context" description="Account selection and browser drafts do not update client records. Keep sensitive content in approved local storage.">
        <label className="block text-sm font-semibold">Client / single-site Parent (optional)
          <select value={clientId} onChange={(event) => { setClientId(event.target.value); setPreview(null); setMessage(""); }} className="mt-2 block h-11 w-full rounded-xl border bg-background px-3 font-normal">
            <option value="">General marketing draft</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>
        <p className="mt-3 text-xs text-muted-foreground">Use Load saved draft explicitly when changing account. Current fields are retained until you replace them.</p>
      </Section>
      {tool.sections.map((section) => (
        <Section key={section.title} title={section.title}>
          <div className="grid gap-4 md:grid-cols-2">
            {section.fields.map((field) => (
              <label key={field.key} className="block text-sm font-semibold">{field.label}
                <textarea rows={4} maxLength={10000} value={fields[field.key] ?? ""} onChange={(event) => { setFields((current) => ({ ...current, [field.key]: event.target.value })); setDirty(true); }} className="mt-2 block w-full rounded-xl border bg-background p-3 font-normal" />
                {field.hint ? <span className="mt-1 block text-xs font-normal text-muted-foreground">{field.hint}</span> : null}
              </label>
            ))}
          </div>
        </Section>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={saveDraft} disabled={!populated}>Save local draft</Button>
        <Button variant="outline" onClick={loadDraft}>Load saved draft</Button>
        <Button variant="outline" disabled={!populated} onClick={() => setPreview({ ...fields })}>Preview my draft</Button>
        <Pill tone={dirty ? "warning" : "neutral"}>{dirty ? "Unsaved local edits" : "Browser draft"}</Pill>
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      {message ? <p role="status" className="text-sm text-muted-foreground">{message}</p> : null}
      {preview ? <Section title="Your manual draft preview" description="An explicit snapshot of your own text, not AI-generated content. Preview again after editing.">
        <p className="mb-4 text-sm font-semibold">{clients.find((client) => client.id === clientId)?.name ?? "General marketing draft"}</p>
        <div className="space-y-4">{tool.sections.flatMap((section) => section.fields).filter((field) => preview[field.key]?.trim()).map((field) => (
          <div key={field.key}><h3 className="text-sm font-semibold">{field.label}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{preview[field.key]}</p></div>
        ))}</div>
      </Section> : <EmptyState>Fill in your own brief, then choose Preview my draft. No generated copy is provided.</EmptyState>}
    </div>
  );
}
