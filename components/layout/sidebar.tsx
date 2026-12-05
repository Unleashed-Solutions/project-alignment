"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/layout/logo";
import { MARKETING_TOOLS, RECOMMENDATION_AREAS } from "@/lib/workspace-structures";
import {
  AppWindow,
  ArrowRightLeft,
  Activity,
  BadgeCheck,
  Banknote,
  BrainCircuit,
  Building2,
  CalendarRange,
  ChevronDown,
  ClipboardCheck,
  Database,
  FileText,
  FolderKanban,
  Gauge,
  Home,
  Kanban,
  Laptop,
  LayoutDashboard,
  Network,
  PlugZap,
  Server,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";

type Accent = "cyan" | "purple" | "pink" | "navy";
type NavItem = { href: string; label: string; icon: typeof Home; indent?: boolean };
type NavSection = { title: string; accent: Accent; items: NavItem[] };

const ACCENT_BAR: Record<Accent, string> = {
  cyan: "bg-brand-cyan",
  purple: "bg-brand-purple",
  pink: "bg-brand-pink",
  navy: "bg-[#3b8fe6]",
};

const ACCENT_ICON: Record<Accent, string> = {
  cyan: "text-brand-cyan",
  purple: "text-[#b48cff]",
  pink: "text-brand-pink",
  navy: "text-[#6fb0f5]",
};

const WORKSPACE: NavItem[] = [
  { href: "/homepage", label: "Homepage", icon: Home },
  { href: "/clients", label: "Clients", icon: Building2 },
  { href: "/lead-finder", label: "Lead Finder", icon: Search },
  { href: "/pipeline", label: "All-client pipeline", icon: Kanban },
  { href: "/service-reporting", label: "Service reporting", icon: Activity },
  { href: "/home", label: "Portfolio overview", icon: Home },
  { href: "/reports", label: "Report Centre", icon: FileText },
];

const GLOBAL_SECTIONS: NavSection[] = [
  { title: "Service Desk", accent: "cyan", items: [
    { href: "/service-desk", label: "Ticket queue", icon: ClipboardCheck },
    { href: "/service-desk/problems", label: "Problems", icon: FolderKanban, indent: true },
    { href: "/service-desk?kind=CHANGE", label: "Changes", icon: ArrowRightLeft, indent: true },
  ] },
  { title: "Marketing", accent: "pink", items: [
    { href: "/marketing", label: "Marketing overview", icon: FileText },
    ...MARKETING_TOOLS.map((tool) => ({ href: `/marketing/${tool.key}`, label: tool.title, icon: FileText, indent: true })),
    { href: "/marketing/scopes", label: "Pre-sales Scope of Works", icon: FolderKanban, indent: true },
  ] },
  { title: "Recommendations", accent: "purple", items: [
    { href: "/recommendations", label: "Recommendations overview", icon: BrainCircuit },
    ...RECOMMENDATION_AREAS.map((area) => ({ href: `/recommendations/${area.key}`, label: area.title, icon: ClipboardCheck, indent: true })),
  ] },
];

function clientSections(clientId: string): NavSection[] {
  return [
    {
      title: "Client Inventory",
      accent: "cyan",
      items: [
        { href: "/core-asset-inventory", label: "Inventory overview", icon: ClipboardCheck },
        { href: "/assets/data-infra", label: "Servers & storage", icon: Server, indent: true },
        { href: "/assets/network", label: "Network", icon: Network, indent: true },
        { href: "/assets/client-compute", label: "Compute", icon: Laptop, indent: true },
        { href: "/assets/software", label: "Software", icon: AppWindow, indent: true },
        { href: "/assets/cyber", label: "Cyber controls", icon: ShieldCheck, indent: true },
      ],
    },
    {
      title: "CTO Workshops",
      accent: "cyan",
      items: [
        { href: "/assessments/copilot-adoption", label: "AI Copilot Adoption", icon: BrainCircuit },
        { href: "/assessments/service/ai-data-readiness", label: "AI Data Readiness", icon: Database },
        { href: "/assessments/backup-business-continuity", label: "Backup & Business Continuity", icon: ShieldCheck },
        { href: "/assessments/service/msp-supplier-review", label: "MSP / IT Services Evaluation", icon: Settings },
      ],
    },
    {
      title: "CISO Workshops",
      accent: "purple",
      items: [
        { href: "/best-practice-cyber-compliance", label: "CTO Foundations", icon: ShieldCheck },
        { href: "/assessments/cyber", label: "CTO Questionnaire", icon: ClipboardCheck, indent: true },
        { href: "/cyber-essentials-readiness", label: "Cyber Essentials Readiness", icon: ShieldAlert, indent: true },
        { href: "/best-practice-cyber-compliance?tab=brilliant-basics", label: "Brilliant Basics", icon: BadgeCheck, indent: true },
        { href: "/best-practice-cyber-compliance?tab=backup-dr", label: "Backup and DR", icon: ShieldCheck, indent: true },
        { href: "/assessments/service/cyber-essentials-pre-assessment", label: "Cyber Essentials Full", icon: ShieldAlert },
        { href: "/assessments/service/cyber-essentials-plus", label: "Cyber Essentials Plus", icon: BadgeCheck },
        { href: "/assessments/service/iso-27001", label: "ISO 27001 Gap Analysis", icon: ClipboardCheck },
        { href: "/assessments/m365-hardening", label: "M365 Tenancy Hardening", icon: ShieldCheck },
        { href: "/assessments/policy-review", label: "Core IT Policy", icon: FileText },
      ],
    },
    {
      title: "Product Consolidation",
      accent: "pink",
      items: [
        { href: "/product-consolidation", label: "Microsoft & Acronis", icon: Kanban },
        { href: "/project-microsoft", label: "Microsoft report view", icon: BadgeCheck, indent: true },
        { href: "/project-acronis", label: "Acronis report view", icon: ShieldCheck, indent: true },
      ],
    },
    {
      title: "Strategic Planning",
      accent: "navy",
      items: [
        { href: "/budget-report", label: "Flagged items", icon: Banknote },
        { href: `/clients/${clientId}/pipeline`, label: "Pipeline", icon: Kanban },
        { href: "/projects", label: "Projects", icon: FolderKanban },
        { href: "/roadmap", label: "Roadmap", icon: CalendarRange },
        { href: "/dashboard", label: "Audit dashboard", icon: LayoutDashboard },
      ],
    },
    {
      title: "Service Reporting",
      accent: "pink",
      items: [
        { href: `/clients/${clientId}/service-reporting`, label: "Service health", icon: Gauge },
        { href: "/service-reporting/connections", label: "Connections", icon: PlugZap },
      ],
    },
    {
      title: "Edge Cases",
      accent: "navy",
      items: [{ href: "/assets/migration", label: "Migration readiness", icon: ArrowRightLeft }],
    },
  ];
}

export function Sidebar({
  showProfiles = false,
  currentClient,
}: {
  showProfiles?: boolean;
  currentClient: { id: string; name: string } | null;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sections = currentClient ? clientSections(currentClient.id) : [];
  // The section the user opened by hand on this page; otherwise the active one.
  const [manual, setManual] = useState<{ path: string; title: string | null } | null>(null);

  function isActiveHref(href: string) {
    const [path, query] = href.split("?");
    if (pathname !== path && !pathname.startsWith(path + "/")) return false;
    if (!query) return !searchParams.get("tab") || !href.startsWith("/best-practice-cyber-compliance");
    const params = new URLSearchParams(query);
    return [...params.entries()].every(([key, value]) => searchParams.get(key) === value);
  }

  const activeSection = [...GLOBAL_SECTIONS, ...sections].find((s) => s.items.some((i) => isActiveHref(i.href)));
  const openSection = manual && manual.path === pathname ? manual.title : activeSection?.title ?? null;
  const setOpenSection = (title: string | null) => setManual({ path: pathname, title });

  const overviewHref = currentClient ? `/clients/${currentClient.id}` : null;

  function renderSection(section: NavSection) {
    const open = openSection === section.title;
    const active = activeSection?.title === section.title;
    return (
      <div key={section.title}>
        <button type="button" onClick={() => setOpenSection(open ? null : section.title)}
          className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.16em] transition-colors", active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/6 hover:text-white")}
          aria-expanded={open}>
          <span className={cn("h-4 w-1 shrink-0 rounded-full", ACCENT_BAR[section.accent])} />
          <span className="flex-1">{section.title}</span>
          <ChevronDown className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} />
        </button>
        {open ? <div className="mt-1 space-y-0.5">{section.items.map((item) => (
          <NavLink key={item.href} item={item} active={item.href === "/marketing" || item.href === "/recommendations" ? pathname === item.href : isActiveHref(item.href)} accent={section.accent} />
        ))}</div> : null}
      </div>
    );
  }

  return (
    <aside className="sticky top-0 hidden h-screen bg-navy text-[#d6e2f4] md:flex md:w-[280px] md:flex-col">
      <div className="px-5 pt-6 pb-4">
        <Link href="/">
          <Logo className="h-auto w-full max-w-[190px]" />
        </Link>
        <p className="mt-3 text-[10px] font-black uppercase tracking-[0.28em] text-brand-cyan">Align IQ</p>
      </div>
      <div className="brand-stripe h-1" />

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.24em] text-white/45">Workspace</p>
          {WORKSPACE.map((item) => (
            <NavLink key={item.href} item={item} active={pathname === item.href || (item.href !== "/clients" && pathname.startsWith(item.href + "/"))} accent="cyan" />
          ))}
        </div>

        <div className="space-y-2">{GLOBAL_SECTIONS.map(renderSection)}</div>

        {currentClient ? (
          <div className="space-y-2">
            <Link
              href={overviewHref!}
              className={cn(
                "block rounded-2xl p-3 transition",
                pathname === overviewHref ? "bg-white text-navy" : "bg-white/8 text-white hover:bg-white/14"
              )}
            >
              <p className={cn("text-[10px] font-black uppercase tracking-[0.22em]", pathname === overviewHref ? "text-brand-purple" : "text-brand-cyan")}>Current client</p>
              <p className="mt-1 truncate text-base font-black">{currentClient.name}</p>
              <p className={cn("mt-0.5 text-xs", pathname === overviewHref ? "text-brand-slate" : "text-white/55")}>Client overview →</p>
            </Link>

            {sections.map(renderSection)}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/20 p-4 text-sm text-white/70">
            <p className="font-bold text-white">No client selected</p>
            <p className="mt-1 text-xs leading-5">Open a client from the Clients list to see their inventory, workshops, planning and service reporting.</p>
          </div>
        )}

        {showProfiles ? (
          <div className="space-y-1">
            <p className="px-3 pb-1 text-[10px] font-black uppercase tracking-[0.24em] text-white/45">Administration</p>
            <NavLink item={{ href: "/clients/manage", label: "Manage clients", icon: Settings }} active={pathname === "/clients/manage"} accent="cyan" />
            <NavLink item={{ href: "/profiles", label: "Profiles", icon: Users }} active={pathname.startsWith("/profiles")} accent="cyan" />
          </div>
        ) : null}
      </nav>
    </aside>
  );
}

function NavLink({ item, active, accent }: { item: NavItem; active: boolean; accent: Accent }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className={cn(
        "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-all",
        item.indent && "ml-5 py-1.5 text-[13px]",
        active ? "bg-white text-navy shadow-[0_10px_30px_-18px_rgba(0,0,0,0.8)]" : "text-[#d6e2f4] hover:bg-white/8 hover:text-white"
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-navy" : ACCENT_ICON[accent])} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}
