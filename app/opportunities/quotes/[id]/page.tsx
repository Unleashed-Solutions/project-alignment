import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { CommercialTotals } from "@/components/workspace/commercial-fields";
import { QuoteEditor } from "@/components/workspace/quote-editor";
import { getQuoteWorkspace } from "@/lib/commercial.server";
import { WorkflowError } from "@/lib/workflow-input";
export default async function QuotePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ quote?: string }> }) {
  const { id } = await params, query = await searchParams;
  const { project, quotes } = await getQuoteWorkspace(id).catch((error: unknown) => { if (error instanceof WorkflowError && error.status === 404) notFound(); throw error; });
  const selected = query.quote ? quotes.find((q) => q.id === query.quote) : null;
  if (query.quote && !selected) notFound();
  return <div className="space-y-6"><PageHeader title={project.name} eyebrow={`${project.clientLabel} · Quote builder`} accent="pink" description={`Stage: ${project.stage}. Current basis: ${project.officialQuoteId ? "applied official quote" : project.predicted ? "saved prediction" : "legacy pricing (not an official quote)"}. No sending, acceptance or automatic Closed won.`} />
    <Section title="Current opportunity figures"><CommercialTotals amounts={project.current} label={project.officialQuoteId ? "Applied official quote" : project.predicted ? "Retained prediction is active" : "No commercial baseline; existing legacy pricing remains in pipeline"} /></Section>
    {project.predicted && <Section title="Original predicted baseline" description="Retained unchanged, including the original contract term and offering."><p className="mb-2 text-sm">Offering: {project.predicted.offering?.replaceAll("_", " ") ?? "Unknown"}</p><CommercialTotals amounts={project.predicted} label="Original prediction" /></Section>}
    <Section title={selected ? `${selected.title} · ${selected.status}${project.officialQuoteId === selected.id ? " · Current" : ""}` : "Create a manual draft quote"}><QuoteEditor key={selected ? `${selected.id}:${selected.revision}` : "new"} project={project} quote={selected ?? null} /></Section>
    <Section title="Quote history" description="Official snapshots cannot be edited. Linked draft revisions preserve their previous quote; applying another official snapshot changes only the current selection."><Link className="mr-4 inline-block underline" href={`/opportunities/quotes/${id}`}>New blank draft</Link>{quotes.length ? <div className="mt-3 space-y-2">{quotes.map((q) => <Link key={q.id} className="block rounded border p-3 text-sm" href={`/opportunities/quotes/${id}?quote=${q.id}`}>{q.title} · {q.status} · {new Date(q.createdAt).toLocaleDateString("en-GB")}{q.previousQuoteId ? " · linked revision" : ""}{q.id === project.officialQuoteId ? " · CURRENT OFFICIAL" : ""}</Link>)}</div> : <p className="mt-3">No saved quotes yet.</p>}</Section>
    <Link href={`/projects/${id}`} className="underline">Existing project / tasks</Link>
    <Link href={`/projects/${id}/profitability`} className="ml-4 underline">Delivered actuals / profitability</Link>
  </div>;
}
