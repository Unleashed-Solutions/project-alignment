import { StructureIndex } from "@/components/workspace/structure-index";
import { MARKETING_TOOLS } from "@/lib/workspace-structures";
import { MarketingSavedList } from "@/components/workspace/marketing-saved-list";
import { listMarketingDrafts } from "@/lib/marketing-drafts.server";
import { Pill, Section } from "@/components/platform/ui";
import Link from "next/link";
import { MetricCard } from "@/components/dashboard/focused-dashboard";
import { DashboardScope, SectionFunctions } from "@/components/workspace/section-dashboard";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { visualCounts } from "@/lib/dashboard-visuals";

export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ client?: string; records?: string }> }) {
  const query=await searchParams, scope=await getSectionDashboardScope(query.client);
  const drafts = await listMarketingDrafts(undefined,scope.clientId??undefined,null);
  const full = query.records === "all", overviewUrl = `/marketing?client=${scope.clientId ?? "all"}`;
  return <div className="space-y-6">
    <StructureIndex title="Marketing" description="Write your own briefs, explicitly save shared drafts in the app and retain old browser copies. Proposals can be finalised as in-app snapshots and revised as new drafts; nothing is sent or published. AI, knowledge sources and external connections remain deferred." basePath="/marketing" entries={MARKETING_TOOLS} />
    <DashboardScope scope={scope} />
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><MetricCard label="Saved versions" value={drafts.length} detail="All accessible versions in this Client filter" /><MetricCard label="Draft proposals" value={drafts.filter(d=>d.toolKey==="proposals"&&d.status==="DRAFT").length} /><MetricCard label="Finalised proposal snapshots" value={drafts.filter(d=>d.toolKey==="proposals"&&d.status==="FINALISED").length} detail="Not sent / accepted / won" /><MetricCard label="Other content drafts" value={drafts.filter(d=>d.toolKey!=="proposals").length} detail="Email / LinkedIn / collateral; manual only" /></div>
    <DashboardVisuals charts={[{ title: "Saved draft lifecycle", note: "All accessible saved versions in this Client filter. Finalised is not sent.", kind: "donut", rows: visualCounts(drafts.map(draft => draft.status)) }, { title: "Saved content by tool", note: "Same scoped saved versions, including retained revisions. No generated/sent/email campaign counts.", rows: visualCounts(drafts.map(draft => MARKETING_TOOLS.find(tool => tool.key === draft.toolKey)?.title ?? draft.toolKey)) }]} />
    <MarketingSavedList drafts={drafts} preview={!full} href={overviewUrl+(full ? "" : "&records=all")} />
    <Section title="Pre-sales / project handover" description="User-authored Scope of Works, planned engineer/task/time allocation and an explicit duplicate-safe handover. No generated scope or automatic sale-won change."><Link href="/marketing/scopes" className="font-semibold underline">Open Scope of Works</Link></Section>
    <div id="connections"><Section title="Connections / Knowledge sources to connect" description="Pending checklist only. No connections, accounts, downloads, OAuth or generation are being activated.">
      <details><summary className="cursor-pointer text-sm font-semibold">View pending connection checklist · nothing connected or sending</summary><div className="mt-3 space-y-3">{[
        ["AI draft generation", "Provider choice pending; Claude / local options discussed. No key setup, model download or inference."],
        ["SharePoint knowledge source", "Pending - no knowledge base or document access."],
        ["Outlook email", "Pending - no mailbox access or sending."],
        ["Service Desk email-to-ticket intake", "Pending mailbox connection - client emails do not automatically create tickets yet. Use manual ticket creation."],
        ["Service Desk engineer email replies", "Pending sending connection - the app cannot send replies. Record actual human customer communication manually; automatic acknowledgements would not stop response SLA."],
        ["LinkedIn publishing", "Pending - no account connection or posting."],
        ["Acronis alerts", "Pending - no operational alert feed, polling or automatic tickets."],
        ["Microsoft Defender alerts", "Pending - no operational alert feed, polling or automatic tickets."],
        ["CyberSmart alerts", "Pending - no operational alert feed, polling or automatic tickets."],
      ].map(([title, detail]) => <div key={title} className="rounded-xl border p-4"><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{title}</h3><Pill>Pending / not connected</Pill></div><p className="mt-2 text-sm text-muted-foreground">{detail}</p></div>)}</div>
      <div className="mt-4 rounded-xl border border-dashed p-4 text-sm"><p className="font-semibold">Existing Lead Finder pending source: Companies House free API key</p><p className="mt-1 text-muted-foreground">Private configuration is still needed; no new connection is being made here.</p><Link className="mt-2 inline-block font-semibold underline" href="/lead-finder">View existing Lead Finder coverage</Link></div>
    </details></Section></div>
    <SectionFunctions title="Marketing" scope={scope} />
  </div>;
}
