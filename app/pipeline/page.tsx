import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { PipelineBoard, PipelineDialog } from "@/components/platform/pipeline-board";
import { PipelineSummary } from "@/components/platform/pipeline-summary";
import { Section, money } from "@/components/platform/ui";
import { ClientLink } from "@/components/platform/ui";
import { prisma } from "@/lib/prisma";
import { getPipeline, summarisePipeline } from "@/lib/pipeline";
import Link from "next/link";
import { PIPELINE_STAGE } from "@/lib/platform-constants";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { DashboardScope, DashboardPreviewInfo, SectionFunctions } from "@/components/workspace/section-dashboard";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { commercialTotals } from "@/lib/commercial";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { pipelineVisuals } from "@/lib/dashboard-visuals";

export default async function AllClientPipelinePage({ searchParams }: { searchParams: Promise<{ stage?: string; client?: string; records?: string }> }) {
  const { stage = "", client, records } = await searchParams;
  const scope = await getSectionDashboardScope(client);
  const [rows, clients] = await Promise.all([
    getPipeline(scope.clientIds),
    prisma.client.findMany({ where: { id: { in: scope.clientIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const visibleRows = rows.filter((r) => !stage || r.stage === stage);
  const full = records === "all";
  const overviewUrl = `/pipeline?client=${scope.clientId ?? "all"}&stage=${encodeURIComponent(stage)}`;
  const attention = visibleRows.filter(row=>["FLAGGED","LIVE_PROJECT","QUOTING","FORECAST"].includes(row.stage)&&(!row.owner || row.stage === "FLAGGED" || row.stage === "QUOTING" && !row.officialQuoteId));
  const [newLeads, draftQuotes] = await Promise.all([
    scope.profile && !scope.clientId ? prisma.leadReview.count({ where: { profileId: scope.profile.id, opportunityId: null } }) : Promise.resolve(null),
    prisma.opportunityQuote.count({ where: { clientId: { in: scope.clientIds }, status: "DRAFT" } }),
  ]);
  const contracts = visibleRows.filter(r=>["FLAGGED","LIVE_PROJECT","QUOTING","FORECAST"].includes(r.stage)).flatMap(r=>r.commercialAmounts ? [commercialTotals(r.commercialAmounts).contract] : []);
  const contractMoney = new Intl.NumberFormat("en-GB",{style:"currency",currency:"GBP",minimumFractionDigits:2,maximumFractionDigits:2});
  const knownContractSell = contracts.filter(t=>t.sellPence!==null).reduce((s,t)=>s+t.sellPence!,0)/100;
  const perClient = clients
    .map((c) => ({ ...c, s: summarisePipeline(visibleRows.filter((r) => r.clientId === c.id)) }))
    .sort((a, b) => b.s.openValue - a.s.openValue);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={scope.label}
        title="Opportunity management dashboard"
        accent="purple"
        description="Every opportunity across every account. Flagged → Live project → Quoting → Forecast → Closed won / Closed lost. A stage filter only changes this view, never saved stages."
        actions={<PipelineDialog clients={clients} trigger={<Button className="rounded-full bg-brand-cyan text-navy hover:bg-white"><Plus className="size-4" /> New opportunity</Button>} />}
      />
      <DashboardScope scope={scope} hidden={{stage}} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="Saved leads not converted" value={newLeads??"Not Client-linked"} detail={scope.clientId ? "Unconverted leads have no Client; view All Clients" : "Actual saved reviews, not live search candidates"} /><MetricCard label="Draft quotes" value={draftQuotes} detail="Do not override active figures" /><MetricCard label="Official quotes applied" value={rows.filter(r=>r.officialQuoteId).length} /><MetricCard label="Known open contract sell" value={contractMoney.format(knownContractSell)} detail={`${contracts.filter(t=>t.sellPence!==null).length} explicitly termed opportunities; others excluded`} /></div>
      <details><summary className="cursor-pointer text-sm">Stage shortcuts / full counts</summary><div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">{PIPELINE_STAGE.list.map(s=><Link key={s.value} className="rounded border p-3 text-sm" href={`/pipeline?stage=${s.value}&client=${scope.clientId??"all"}`}>{s.label}<p className="text-2xl font-bold">{rows.filter(r=>r.stage===s.value).length}</p></Link>)}</div></details>
      <form className="flex flex-wrap items-center gap-3"><input type="hidden" name="client" value={scope.clientId??"all"} /><label className="text-sm font-semibold">Stage <select name="stage" aria-label="Opportunity stage filter" defaultValue={stage} className="rounded border bg-background p-2"><option value="">All stages</option>{PIPELINE_STAGE.list.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label><button type="submit" className="rounded border px-3 py-2 text-sm">Apply stage filter</button><Link href="/reports?section=SALES" className="text-sm underline">Sales reports</Link></form>
      {stage && !PIPELINE_STAGE.values.some((value) => value === stage) && <p role="alert">Unknown stage. Select a valid stage or All stages.</p>}
      {full && <PipelineSummary rows={visibleRows} />}
      <DashboardVisuals charts={pipelineVisuals(visibleRows)} />
      {full ? <PipelineBoard rows={rows} showClient clients={clients} stageFilter={stage} /> : <Section title={`Needs attention (${attention.length})`} description="Flagged opportunities, unrecorded owners and Quoting without an applied official quote. Not an inferred urgency score.">{dashboardPreview(attention).map(row=><Link className="mb-2 block rounded border p-3 text-sm" href={`/opportunities/quotes/${row.id}`} key={row.id}>{row.name} · {row.clientName} · {row.stage}{!row.owner ? " · Owner not recorded" : ""}{row.stage==="QUOTING"&&!row.officialQuoteId ? " · Official quote not applied" : ""}</Link>)}{!attention.length&&<p className="text-sm">No opportunities match these attention checks.</p>}<p className="text-xs">Showing {Math.min(5,attention.length)} of {attention.length} matching opportunities.</p><Link className="mt-3 inline-block font-semibold underline" href={overviewUrl+"&records=all"}>View all {visibleRows.length} opportunities / full board</Link></Section>}
      {full && <Link className="text-sm underline" href={overviewUrl}>Back to compact overview</Link>}
      <Section title="By client" description="Where the pipeline sits.">
        <div className="-m-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b bg-ice text-left text-[11px] font-black uppercase tracking-wider text-brand-slate">
              <tr>
                <th className="px-4 py-2.5">Client</th>
                <th className="px-4 py-2.5 text-right">Open</th>
                <th className="px-4 py-2.5 text-right">Weighted</th>
                <th className="px-4 py-2.5 text-right">Flagged</th>
                <th className="px-4 py-2.5 text-right">Won</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {dashboardPreview(perClient, full).map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2.5"><ClientLink id={c.id} name={c.name} /></td>
                  <td className="px-4 py-2.5 text-right font-black tabular-nums">{money.format(c.s.openValue)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{money.format(c.s.weighted)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{c.s.flaggedCount}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-brand-green">{money.format(c.s.wonValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DashboardPreviewInfo total={perClient.length} full={full} href={overviewUrl+(full ? "" : "&records=all")} />
      </Section>
      <SectionFunctions title="Opportunity management" scope={scope} />
    </div>
  );
}
