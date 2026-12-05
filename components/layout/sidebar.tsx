"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Home, LayoutDashboard, Building2, ClipboardCheck, Kanban, FileText, Activity, CalendarRange, FolderKanban, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/layout/logo";
import { navigationClientId, navigationScore, sectionDashboardHref, SECTION_DASHBOARDS, workspaceNavigation, type NavAccent, type NavIcon, type WorkspaceNavItem } from "@/lib/workspace-navigation";
const icons: Record<NavIcon, typeof Home> = { home: Home, dashboard: LayoutDashboard, account: Building2, mapping: ClipboardCheck, opportunity: Kanban, document: FileText, service: Activity, planning: CalendarRange, project: FolderKanban, reports: FileText };
const accents: Record<NavAccent, string> = { cyan: "bg-brand-cyan", purple: "bg-brand-purple", pink: "bg-brand-pink", navy: "bg-[#3b8fe6]" };
export function Sidebar({ showProfiles = false, currentClient }: { showProfiles?: boolean; currentClient: { id: string; name: string } | null }) {
  const pathname = usePathname(), searchParams = useSearchParams(), router = useRouter();
  const params = new URLSearchParams(searchParams.toString());
  const clientId = navigationClientId(pathname, params, currentClient?.id ?? null);
  const serviceClientId = pathname.startsWith("/service-desk") ? clientId : null;
  const sections = workspaceNavigation(clientId, serviceClientId, showProfiles);
  const [hash, setHash] = useState("");
  useEffect(() => { const update = () => setHash(window.location.hash); update(); window.addEventListener("hashchange", update); return () => window.removeEventListener("hashchange", update); }, [pathname, searchParams]);
  const [manual, setManual] = useState<{ location: string; title: string | null } | null>(null);
  const location = pathname + "?" + params.toString();
  const matches = sections.flatMap((s) => s.items.map((i) => ({ title: s.title, item: i, score: navigationScore(i, pathname, params, hash) }))).sort((a,b) => b.score - a.score);
  // Contextual report shortcuts belong to the central Reports section when active.
  const active = pathname.startsWith("/reports") ? matches.find((m) => m.title === "Reports" && m.score >= 0) : matches.find((m) => m.score >= 0);
  const fallback = SECTION_DASHBOARDS.find((s) => s.href === pathname)?.title ?? (pathname.startsWith("/service-desk") ? "Service Desk" : pathname.startsWith("/reports") ? "Reports" : null);
  const open = manual?.location === location ? manual.title : active?.title ?? fallback;
  function navLink(item: WorkspaceNavItem, selected: boolean) {
    const Icon = icons[item.icon];
    const classes = cn("flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-cyan", selected ? "bg-white text-navy" : "text-[#d6e2f4] hover:bg-white/10", !item.href && "opacity-45");
    const content = <><Icon className="size-4 shrink-0" aria-hidden /><span>{item.label}</span></>;
    if (!item.href) return <span key={item.label} className={classes} aria-disabled="true" title="Select a Client first">{content}</span>;
    return <Link key={item.label} href={item.href} aria-current={selected ? "page" : undefined} className={classes} onClick={async (event) => {
      if (item.href?.includes("#")) setHash(new URL(item.href, "http://localhost").hash);
      if (!item.clientContext || !clientId || clientId === currentClient?.id || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      try { const response = await fetch("/api/current-client", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ clientId }) }); if (!response.ok) throw new Error("The Client context could not be selected. Navigation was not changed."); router.push(item.href!); router.refresh(); }
      catch (error) { toast.error(error instanceof Error ? error.message : "Client selection failed."); }
    }}>{content}</Link>;
  }
  return <aside className="sticky top-0 hidden h-screen w-[280px] flex-col bg-navy text-[#d6e2f4] md:flex">
    <div className="px-5 pb-4 pt-6"><Link href="/" aria-label="Align IQ landing"><Logo className="h-auto w-full max-w-[190px]" /></Link><p className="mt-3 text-[10px] font-black uppercase tracking-[0.28em] text-brand-cyan">Align IQ</p></div><div className="brand-stripe h-1" />
    <nav aria-label="Main navigation" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
      <div>{navLink({ label: "Homepage", href: "/homepage", icon: "home" }, pathname === "/homepage")}{navLink({ label: "Dashboard", href: "/dashboards", icon: "dashboard" }, ["/dashboards","/dashboard","/home"].includes(pathname))}</div>
      <div className="rounded-xl border border-white/15 p-3 text-xs">{clientId ? <Link href={`/clients/${encodeURIComponent(clientId)}`} className="font-semibold text-white">{currentClient?.id === clientId ? currentClient.name : "Client from current page"}<span className="mt-1 block font-normal text-white/60">Account context</span></Link> : <Link href="/clients" className="text-white">Select a Client for account-specific modules</Link>}</div>
      {sections.map((section, index) => <div key={section.title}><div className="flex items-center rounded-xl">
        <Link href={sectionDashboardHref(section.title, clientId)!} aria-current={SECTION_DASHBOARDS.find((s) => s.title === section.title)?.href === pathname ? "page" : undefined} className="flex flex-1 items-center gap-2 rounded-xl px-3 py-2 text-left text-[11px] font-black uppercase tracking-wider text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-cyan"><span className={cn("h-4 w-1 shrink-0 rounded", accents[section.accent])} /><span>{section.title}</span></Link>
        <button type="button" aria-label={`${open === section.title ? "Collapse" : "Expand"} ${section.title} navigation`} aria-expanded={open === section.title} aria-controls={`nav-section-${index}`} onClick={() => setManual({ location, title: open === section.title ? null : section.title })} className="rounded-xl p-3 text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-cyan"><ChevronDown aria-hidden className={cn("size-4", open === section.title && "rotate-180")} /></button></div>
        <div id={`nav-section-${index}`} hidden={open !== section.title} className="mt-1 space-y-0.5">{section.items.map((item, i) => <div key={item.label}>{item.subgroup && section.items[i-1]?.subgroup !== item.subgroup && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase text-brand-cyan">{item.subgroup}</p>}{navLink(item, active?.title === section.title && active.item === item)}</div>)}</div>
      </div>)}
    </nav>
  </aside>;
}
