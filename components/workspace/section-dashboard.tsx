import Link from "next/link";
import { Section } from "@/components/platform/ui";
import { SelectClient } from "@/components/platform/select-client";
import { ClientContextLink } from "@/components/platform/client-context-link";
import { SECTION_DASHBOARDS, workspaceNavigation } from "@/lib/workspace-navigation";
import type { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { DASHBOARD_PREVIEW_LIMIT } from "@/lib/dashboard-preview";
type Scope = Awaited<ReturnType<typeof getSectionDashboardScope>>;
export function DashboardPreviewInfo({ total, href, full = false }: { total: number; href: string; full?: boolean }) {
  return <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs" data-dashboard-preview-total={total}><span>Showing {full ? total : Math.min(DASHBOARD_PREVIEW_LIMIT, total)} of {total}{!full && total > DASHBOARD_PREVIEW_LIMIT ? ` · ${total - DASHBOARD_PREVIEW_LIMIT} more in the full list` : ""}</span><Link className="font-semibold underline" href={href}>{full ? "Back to overview" : `View all ${total}`}</Link></div>;
}
export function DashboardScope({ scope, hidden = {} }: { scope: Scope; hidden?: Record<string, string> }) {
  return <div className="space-y-2"><p className="text-sm font-semibold">Dashboard scope: {scope.label}</p>{scope.clientIds.includes("align-iq-master-test") && <p className="text-xs text-muted-foreground">Includes MASTER TEST; select another Client to exclude it.</p>}<form className="flex flex-wrap gap-3">{Object.entries(hidden).map(([key,value]) => <input key={key} name={key} value={value} type="hidden" />)}<label className="text-sm">Client overview filter <select aria-label="Dashboard Client filter" name="client" defaultValue={scope.clientId ?? "all"} className="rounded border bg-background p-2"><option value="all">All accessible Clients</option>{scope.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><button type="submit" className="rounded border px-3 text-sm">Apply dashboard scope</button></form>{scope.clientId && <SelectClient clientId={scope.clientId} isCurrent={scope.clientId === scope.currentClientId} />}</div>;
}
export function SectionFunctions({ title, scope }: { title: string; scope: Scope }) {
  const section = workspaceNavigation(scope.clientId, scope.clientId, false).find((s) => s.title === title);
  return <Section title={`${title} functions`}><details><summary className="cursor-pointer text-sm font-semibold">Open {section?.items.length ?? 0} existing functions · select a Client for account-specific work</summary><div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{section?.items.map((i) => {
    if (!i.href) return <span key={i.label} className="rounded-xl border p-3 text-sm text-muted-foreground">{i.label} · Select Client first</span>;
    const url = new URL(i.href, "http://localhost");
    if (SECTION_DASHBOARDS.some((s) => s.href === url.pathname)) url.searchParams.set("client",scope.clientId ?? "all");
    const href=url.pathname+url.search+url.hash,className="rounded-xl border p-3 text-sm font-semibold hover:bg-accent";
    return i.clientContext&&scope.clientId ? <ClientContextLink key={i.label} href={href} clientId={scope.clientId} currentClientId={scope.currentClientId} className={className}>{i.label}</ClientContextLink> : <Link key={i.label} href={href} className={className}>{i.label}</Link>;
  })}</div></details></Section>;
}
