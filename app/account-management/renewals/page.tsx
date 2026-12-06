import Link from "next/link";
import { getRenewalWorkspace, initialRenewalFacts } from "@/lib/renewals-profitability.server";
import { noticeDeadline, renewalState } from "@/lib/renewals-profitability";
import { DashboardScope } from "@/components/workspace/section-dashboard";
import { RenewalFactsForm } from "@/components/workspace/manual-facts";
import { Section } from "@/components/platform/ui";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { visualCounts } from "@/lib/dashboard-visuals";

export default async function RenewalsPage({ searchParams }: { searchParams: Promise<{ client?: string; state?: string }> }) {
  const params = await searchParams, data = await getRenewalWorkspace(params.client ?? "all");
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const entries = data.entries.map(entry => {
    const end = entry.plan ? entry.plan.content.endDate : entry.source.contractEndDate;
    const notice = entry.plan ? noticeDeadline(entry.plan.content) : null;
    const nextDate = [notice, end, entry.source.renewalDate].filter((date): date is string => date !== null).sort()[0] ?? null;
    return { ...entry, end, notice, nextDate, state: renewalState(nextDate, today) };
  }).sort((a, b) => (a.nextDate ?? "9999-12-31").localeCompare(b.nextDate ?? "9999-12-31"));
  const visible = !params.state || params.state === "ALL" ? entries : entries.filter(entry => entry.state === params.state);
  return <div className="space-y-5">
    <PageHeader eyebrow={data.scope.label} title="Renewals" description="Existing register dates plus explicitly recorded contract facts. No signed contract, notice policy, auto-renewal or commitment is inferred." />
    <DashboardScope scope={data.scope} hidden={{ state: params.state ?? "ALL" }} />
    <nav className="flex flex-wrap gap-3" aria-label="Renewal deadline filters">{["ALL", "OVERDUE", "UPCOMING", "UNKNOWN", "LATER"].map(state => <Link aria-current={(params.state ?? "ALL") === state ? "page" : undefined} key={state} href={`?client=${data.scope.clientId ?? "all"}&state=${state}`} className="rounded border p-2 text-sm">{state === "UPCOMING" ? "Upcoming 90 days" : state} ({state === "ALL" ? entries.length : entries.filter(entry => entry.state === state).length})</Link>)}</nav>
    <p className="text-sm">A renewal date is not automatically a contract expiry. Notice deadlines use only an explicitly recorded expiry plus calendar days/months. No reminders, external connections or automatic renewal actions run.</p>
    <Section title="Existing source records and renewal plans">
      <DashboardVisuals charts={[{ title: "Filtered renewal deadlines", note: "Current Client and state filter; upcoming means within 90 calendar days. Unknown dates remain explicit.", rows: visualCounts(visible.map(entry => entry.state)) }, { title: "Renewal ownership", note: "One current register/plan per entry; retained revisions are not summed. An owner is not an automated reminder.", kind: "donut", rows: visualCounts(visible.map(entry => (entry.plan?.content.owner || entry.source.owner)?.trim() ? "Owner recorded" : "Unassigned")) }]} />
      {!visible.length && <p className="text-sm">No records match this filter. Unknown dates are not guessed.</p>}
      {visible.map(entry => <details key={`${entry.source.clientId}:${entry.source.key}`} className="my-3 rounded-xl border p-4"><summary className="cursor-pointer font-semibold">{entry.plan?.content.name ?? entry.source.name} - {data.scope.clients.find(client => client.id === entry.source.clientId)?.name} - {entry.state}</summary>
        <div className="my-3 space-y-2 text-sm"><p>Source: {entry.source.source}</p><p>Existing renewal: {entry.source.renewalDate ?? "Unknown"} | Contract expiry: {entry.end ?? "Unknown"} | Notice deadline: {entry.notice ?? "Unknown"}</p><p>Existing notice text (not interpreted automatically): {entry.source.noticeText ?? "Unknown"}</p><p>Owner: {entry.plan?.content.owner || entry.source.owner || "Unassigned"} | Next action: {entry.plan?.content.nextAction || "Not recorded"}</p>{entry.source.href && <Link href={entry.source.href} className="underline">Open original register</Link>}</div>
        <RenewalFactsForm key={entry.plan?.id ?? entry.source.key} clientId={entry.source.clientId} sourceKey={entry.source.key} initial={entry.plan?.content ?? initialRenewalFacts(entry.source)} revision={entry.plan?.revision ?? 0} />
        <details className="mt-3"><summary>Retained facts history</summary>{data.snapshots.filter(row => row.clientId === entry.source.clientId && row.sourceKey === entry.source.key).map(row => <p className="my-2 text-sm" key={row.id}>Revision {row.revision} - {row.createdAt.slice(0, 10)} - expiry {row.content.endDate ?? "Unknown"}, notice {noticeDeadline(row.content) ?? "Unknown"}, source: {row.content.source}</p>)}</details>
      </details>)}
    </Section>
    <Section title="Add manually recorded contract facts" description="Only for contracts not already represented by a source row above. Existing register rows should be edited in place through their plan.">
      {data.scope.clientId ? <RenewalFactsForm clientId={data.scope.clientId} initial={{ version: 1, name: "", endDate: null, noticeValue: null, noticeUnit: null, owner: "", nextAction: "", source: "" }} revision={0} /> : <p className="text-sm">Select the actual Client before recording contract facts. No Client has been assumed.</p>}
    </Section>
  </div>;
}
