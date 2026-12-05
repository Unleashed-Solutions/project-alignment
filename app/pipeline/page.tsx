import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { PipelineBoard, PipelineDialog } from "@/components/platform/pipeline-board";
import { PipelineSummary } from "@/components/platform/pipeline-summary";
import { Section, money } from "@/components/platform/ui";
import { ClientLink } from "@/components/platform/ui";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { getPipeline, summarisePipeline } from "@/lib/pipeline";
import Link from "next/link";
import { PIPELINE_STAGE } from "@/lib/platform-constants";

export default async function AllClientPipelinePage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { stage = "" } = await searchParams;
  const scope = await getPlatformScope();
  const [rows, clients] = await Promise.all([
    getPipeline(scope.clientIds),
    prisma.client.findMany({ where: { id: { in: scope.clientIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const visibleRows = rows.filter((r) => !stage || r.stage === stage);
  const perClient = clients
    .map((c) => ({ ...c, s: summarisePipeline(visibleRows.filter((r) => r.clientId === c.id)) }))
    .sort((a, b) => b.s.openValue - a.s.openValue);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="All clients"
        title="Pipeline"
        accent="purple"
        description="Every opportunity across every account. Flagged → Live project → Quoting → Forecast → Closed won / Closed lost. A stage filter only changes this view, never saved stages."
        actions={<PipelineDialog clients={clients} trigger={<Button className="rounded-full bg-brand-cyan text-navy hover:bg-white"><Plus className="size-4" /> New opportunity</Button>} />}
      />
      <form className="flex flex-wrap items-center gap-3"><label className="text-sm font-semibold">Stage <select name="stage" aria-label="Opportunity stage filter" defaultValue={stage} className="rounded border bg-background p-2"><option value="">All stages</option>{PIPELINE_STAGE.list.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></label><button type="submit" className="rounded border px-3 py-2 text-sm">Apply stage filter</button><Link href="/reports?section=SALES" className="text-sm underline">Sales reports</Link></form>
      {stage && !PIPELINE_STAGE.values.some((value) => value === stage) && <p role="alert">Unknown stage. Select a valid stage or All stages.</p>}
      <PipelineSummary rows={visibleRows} />
      <PipelineBoard rows={rows} showClient clients={clients} stageFilter={stage} />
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
              {perClient.map((c) => (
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
      </Section>
    </div>
  );
}
