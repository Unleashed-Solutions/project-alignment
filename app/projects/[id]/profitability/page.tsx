import Link from "next/link";
import { notFound } from "next/navigation";
import { getActualWorkspace } from "@/lib/renewals-profitability.server";
import { ActualFactsForm, ActualFigures } from "@/components/workspace/manual-facts";
import { Section } from "@/components/platform/ui";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { WorkflowError } from "@/lib/workflow-input";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { actualVisuals } from "@/lib/dashboard-visuals";
export default async function ProjectProfitability({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getActualWorkspace(id).catch(error => { if (error instanceof WorkflowError && error.status === 404) notFound(); throw error; });
  return <div className="space-y-5"><PageHeader eyebrow={data.project.scopeName} title={`${data.project.name} - delivered profitability`} description={`${data.project.scopeName}. Manual actuals only; existing task costs/hours and predictions are never counted as incurred costs.`} />
    <div className="flex gap-4 text-sm"><Link className="underline" href={`/projects/${id}`}>Project board</Link>{data.project.clientId && <Link className="underline" href={`/opportunities/quotes/${id}`}>Official quote and history</Link>}<Link className="underline" href="/project-management/profitability">All scoped project actuals</Link></div>
    <Section title="Current actuals by explicit basis/period" description="Only the latest snapshot per period is current. Revisions replace prior totals, never add them. Upfront, monthly and cumulative delivery-to-date remain separate.">
      {!data.current.length && <p className="text-sm">No actual cost/revenue data recorded. Profitability is unknown, not zero.</p>}
      {data.current.map(row => <section className="my-4 space-y-3 rounded border p-4" key={row.id}><h2 className="font-semibold">{row.basis.replaceAll("_", " ")} / {row.periodKey} - as of {row.content.asOfDate}</h2><p className="text-sm">Revision {row.revision} | Source: {row.content.source} | Retained official quote: {row.quoteId ?? "None recorded when this basis/period began"}</p>      <ActualFigures facts={row.content} quoteSnapshot={row.quoteSnapshot} /><DashboardVisuals charts={actualVisuals(row.content, row.quoteSnapshot)} /><details><summary className="cursor-pointer">Update actuals as a retained new revision</summary><ActualFactsForm projectId={id} initial={row.content} revision={row.revision} quoteSnapshot={row.quoteSnapshot} /></details></section>)}
    </Section>
    <Section title="Record a new actuals basis/period" description="Use this for a new monthly period or a basis without an existing current record; update existing periods above.">
      <ActualFactsForm projectId={id} initial={null} revision={0} quoteSnapshot={null} />
    </Section>
    <details className="rounded border p-4"><summary className="cursor-pointer font-semibold">Retained actuals history</summary>{data.snapshots.map(row => <section className="my-3 border-t pt-3" key={row.id}><p className="text-sm">{row.basis} / {row.periodKey}, revision {row.revision}, as of {row.content.asOfDate}, source: {row.content.source}</p><ActualFigures facts={row.content} quoteSnapshot={row.quoteSnapshot} /></section>)}</details>
  </div>;
}
