import { notFound } from "next/navigation";
import Link from "next/link";
import { MarketingDocumentActions } from "@/components/workspace/marketing-document-actions";
import { getMarketingDraft } from "@/lib/marketing-drafts.server";
import { MarketingError } from "@/lib/marketing-drafts";
import { marketingTool } from "@/lib/marketing-drafts";
import { formatDate } from "@/components/platform/ui";
import { PROPOSAL_FIELD, readNativeProposal } from "@/lib/proposal";
import { ProposalView } from "@/components/workspace/proposal-view";

export default async function MarketingDocument({ params }: { params: Promise<{ id: string }> }) {
  let draft;
  try { draft = await getMarketingDraft((await params).id); }
  catch (error) { if (error instanceof MarketingError && [400, 404].includes(error.status)) notFound(); throw error; }
  const tool = marketingTool(draft.toolKey);
  return <article data-marketing-document className="mx-auto max-w-5xl space-y-6 rounded-2xl border bg-card p-6">
    <style>{`@media print { body:has([data-marketing-document]) aside, body:has([data-marketing-document]) header:not(main header) { display:none!important; } body:has([data-marketing-document]) main { padding:0!important; } [data-marketing-document] { border:0!important; max-width:none!important; } [data-marketing-document] header { background:white!important; color:black!important; } [data-marketing-document] header * { color:black!important; } [data-marketing-document] section { break-inside:avoid; } }`}</style>
    <header className="rounded-xl bg-navy p-6 text-white">
      <p className="text-xs font-bold uppercase tracking-widest text-brand-cyan">{tool.title}</p>
      <h1 className="mt-2 text-3xl font-black text-white">{draft.title}</h1>
      <p className="mt-3 text-sm text-white/75">{draft.clientLabel ?? "General Marketing draft"}{draft.projectLabel ? ` / ${draft.projectLabel}` : ""}</p>
    </header>
    <p className="text-sm">{draft.status === "FINALISED" ? `Finalised in-app snapshot / ${formatDate(draft.finalisedAt, true)}` : "Saved draft view - not a finalised snapshot"} / Saved revision {draft.revision}</p>
    <p className="text-xs text-muted-foreground">Created by {draft.ownerLabel ?? "Not recorded"} (display attribution). Updated {formatDate(draft.updatedAt, true)}. Finalised does not mean sent, accepted, approved or won. No project or pipeline record is changed.</p>
    <MarketingDocumentActions draft={{ id: draft.id, toolKey: draft.toolKey, status: draft.status, revision: draft.revision, nativePowerpoint: !!draft.fields[PROPOSAL_FIELD] }} />
    {draft.basedOnId ? <Link className="block text-sm font-semibold underline print:hidden" href={`/marketing/drafts/${draft.basedOnId}`}>Previous finalised version</Link> : null}
    {draft.fields[PROPOSAL_FIELD] ? <><p className="text-xs">Web / print summary; the native PowerPoint download preserves the approved master slide layouts. Legacy draft fields remain available in the editor and are not imported into this customer summary.</p><ProposalView data={readNativeProposal(draft.fields[PROPOSAL_FIELD])} /></> :
      tool.sections.filter(section => section.fields.some(field => !field.hidden)).map((section) => <section key={section.title} className="space-y-4 border-t pt-5"><h2 className="text-lg font-bold">{section.title}</h2>{section.fields.filter(field => !field.hidden).map((field) => draft.fields[field.key]?.trim() ? <div key={field.key}><h3 className="text-sm font-semibold">{field.label}</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-6">{draft.fields[field.key]}</p></div> : null)}</section>)}
  </article>;
}
