import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { ScopeEditor } from "@/components/workspace/scope-editor";
import { listScopes, scopeOptions } from "@/lib/scopes-of-work.server";
import { DashboardScope, SectionFunctions } from "@/components/workspace/section-dashboard";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { visualCounts } from "@/lib/dashboard-visuals";
export default async function ScopesPage({searchParams}:{searchParams:Promise<{client?:string}>}) {
  const query=await searchParams,scope=await getSectionDashboardScope(query.client);
  const [all, options] = await Promise.all([listScopes(), scopeOptions()]);
  const records=all.filter(s=>!scope.clientId||s.clientId===scope.clientId), tasks=records.flatMap(s=>s.content.tasks);
  return <div className="space-y-6"><PageHeader eyebrow="Marketing / pre-sales" title="Scope of Works" accent="pink" description="Shared manual scopes with planned tasks and an explicit, duplicate-safe project handover. No generated scopes or automatic sale-won changes." actions={<Link href="/marketing" className="underline">Marketing overview</Link>} />
    <DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="Saved scopes" value={records.length} /><MetricCard label="Handed over to projects" value={records.filter(s=>s.handedOverAt).length} /><MetricCard label="Awaiting handover" value={records.filter(s=>!s.handedOverAt).length} /><MetricCard label="Known planned hours" value={tasks.reduce((s,t)=>s+(t.hours??0),0)} detail={`${tasks.filter(t=>t.hours===null).length} task estimates unknown; retained scopes only`} /></div>
    <DashboardVisuals charts={[{ title: "Scope handover", note: "Saved scopes in the current Client filter; handover is not a won sale.", kind: "donut", rows: visualCounts(records.map(record => record.handedOverAt ? "Handed over" : "Awaiting handover")) }, { title: "Scope-task estimate coverage", note: "Retained scope task estimates, not delivery timesheets. Explicit zero is recorded.", rows: visualCounts(tasks.map(task => task.hours === null ? "Hours unknown" : "Hours recorded")) }]} />
    <Section title="Saved scopes">{records.length ? <div className="space-y-3">{records.map((s) => <div key={s.id} className="rounded border p-3 text-sm"><Link href={`/marketing/scopes/${s.id}`} className="font-semibold underline">{s.title}</Link><p>{s.clientLabel ?? "Not yet associated"} · {s.status} · {s.ownerLabel} · Updated {new Date(s.updatedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })}</p>{s.projectId && <Link href={`/projects/${s.projectId}`} className="underline">Handover project</Link>}</div>)}</div> : <p className="text-sm">No saved scopes. Add your own scope below; no examples or customer facts are seeded.</p>}</Section>
    <ScopeEditor options={options} />
    <SectionFunctions title="Pre-sales" scope={scope} />
  </div>;
}
