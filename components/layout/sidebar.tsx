"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/layout/logo";
import {
  Home,
  LayoutDashboard,
  Building2,
  Users,
  Server,
  Network,
  Laptop,
  AppWindow,
  ShieldCheck,
  BadgeCheck,
  ShieldAlert,
  ArrowRightLeft,
  FolderKanban,
  CalendarRange,
  Banknote,
  ClipboardCheck,
  AlertTriangle,
  FileText,
  BrainCircuit,
  Database,
  Settings,
  ChevronDown,
} from "lucide-react";

const NAV_SECTIONS = [
  {
    title: "Workspace",
    items: [
      { href: "/home", label: "Home", icon: Home },
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/clients", label: "Clients", icon: Building2 },
      { href: "/action-centre", label: "Action Centre", icon: AlertTriangle },
    ],
  },
  {
    title: "Reports",
    href: "/reports",
    items: [
      { href: "/reports", label: "Report Centre", icon: FileText },
      { href: "/multi-site-reports", label: "Multi-Client Reports", icon: Building2 },
    ],
  },
  {
    title: "Fractional CTO Services",
    href: "/core-asset-inventory",
    items: [
      { href: "/core-asset-inventory", label: "Core IT and Cyber Audit", icon: ClipboardCheck },
      { href: "/assets/data-infra", label: "Data Infrastructure", icon: Server, indent: true },
      { href: "/assets/network", label: "Network Infrastructure", icon: Network, indent: true },
      { href: "/assets/client-compute", label: "Client Compute", icon: Laptop, indent: true },
      { href: "/assets/software", label: "Software", icon: AppWindow, indent: true },
      { href: "/assets/cyber", label: "Cyber Controls", icon: ShieldCheck, indent: true },
      { href: "/assessments/copilot-adoption", label: "AI Copilot Adoption", icon: BrainCircuit },
      { href: "/assessments/service/ai-data-readiness", label: "AI Data Readiness Assessment", icon: Database },
      { href: "/assessments/backup-business-continuity", label: "Backup and Business Continuity Assessment", icon: ShieldCheck },
      { href: "/assessments/service/msp-supplier-review", label: "MSP / IT Services Evaluation", icon: Settings },
    ],
  },
  {
    title: "Fractional CISO",
    href: "/best-practice-cyber-compliance",
    items: [
      { href: "/best-practice-cyber-compliance", label: "CTO Best Practice", icon: ShieldCheck },
      { href: "/assessments/cyber", label: "CTO Questionnaire", icon: ClipboardCheck, indent: true },
      { href: "/cyber-essentials-readiness", label: "Cyber Essentials Readiness", icon: ShieldAlert, indent: true },
      { href: "/best-practice-cyber-compliance?tab=brilliant-basics", label: "Brilliant Basics", icon: BadgeCheck, indent: true },
      { href: "/best-practice-cyber-compliance?tab=backup-dr", label: "Backup and DR", icon: ShieldCheck, indent: true },
      { href: "/assessments/service/cyber-essentials-pre-assessment", label: "Cyber Essentials Full Assessment", icon: ShieldAlert },
      { href: "/assessments/service/cyber-essentials-plus", label: "Cyber Essentials Plus Alignment", icon: BadgeCheck },
      { href: "/assessments/service/iso-27001", label: "ISO 27001 Gap Analysis", icon: ClipboardCheck },
      { href: "/assessments/m365-hardening", label: "M365 Tenancy Hardening", icon: ShieldCheck },
      { href: "/assessments/policy-review", label: "Core IT Policy Review and Creation", icon: FileText },
    ],
  },
  {
    title: "Project Consolidation",
    href: "/unleashed-specific",
    items: [
      { href: "/project-microsoft", label: "Microsoft", icon: BadgeCheck },
      { href: "/project-acronis", label: "Acronis", icon: ShieldCheck },
    ],
  },
  {
    title: "Strategic Planning",
    href: "/strategic-planning",
    items: [
      { href: "/budget-report", label: "Flagged Items", icon: Banknote },
      { href: "/projects", label: "Projects", icon: FolderKanban },
      { href: "/roadmap", label: "Roadmap", icon: CalendarRange },
    ],
  },
  {
    title: "Edge Cases",
    href: "/bespoke-edge-case",
    items: [
      { href: "/assets/migration", label: "Migration Readiness", icon: ArrowRightLeft },
    ],
  },
];

export function Sidebar({ showProfiles = false }: { showProfiles?: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [openSection, setOpenSection] = useState<string | null>(null);

  function hrefPath(href: string) {
    return href.split("?")[0];
  }

  function isActiveHref(href: string) {
    const [path, query] = href.split("?");
    if (pathname !== path && !pathname.startsWith(path + "/")) return false;
    if (!query) return pathname === path || pathname.startsWith(path + "/");
    const params = new URLSearchParams(query);
    return [...params.entries()].every(([key, value]) => searchParams.get(key) === value);
  }

  function isSectionActive(section: (typeof NAV_SECTIONS)[number]) {
    return section.items.some((item) => isActiveHref(item.href) || pathname.startsWith(hrefPath(item.href) + "/"));
  }

  useEffect(() => {
    const activeSection = NAV_SECTIONS.find(isSectionActive);
    if (activeSection) setOpenSection(activeSection.title);
  }, [pathname]);

  return (
    <aside className="sticky top-0 hidden h-screen border-r border-white/12 bg-[linear-gradient(160deg,rgba(10,20,45,0.96),rgba(43,23,100,0.94))] text-[#d6e2f4] shadow-[20px_0_80px_rgba(0,0,0,0.26)] md:flex md:w-[280px] md:flex-col">
      <div className="border-b border-white/12 px-5 py-6">
        <div className="rounded-[28px] border border-white/14 bg-white/8 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <Logo className="h-auto w-full max-w-[220px]" />
          <div className="mt-4 space-y-2">
            <span className="inline-flex rounded-full border border-white/14 bg-white/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.24em] text-[#8ee8ff]">
              Project Alignment
            </span>
            <p className="text-sm font-extrabold text-white">IT audit and delivery cockpit</p>
            <p className="text-xs font-semibold leading-5 text-white/65">
              Assess risk, shape roadmap priorities, and turn findings into live projects.
            </p>
          </div>
        </div>
      </div>
      <nav className="flex-1 space-y-7 overflow-y-auto px-4 py-5">
        {NAV_SECTIONS.map((section, idx) => (
          <div key={idx} className="space-y-2">
            <button
              type="button"
              onClick={() => setOpenSection((current) => current === section.title ? null : section.title)}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-[11px] font-black uppercase tracking-[0.2em] transition-colors",
                isSectionActive(section)
                  ? "bg-white/10 text-[#8ee8ff]"
                  : "text-[#8ee8ff]/70 hover:bg-white/8 hover:text-[#8ee8ff]"
              )}
              aria-expanded={openSection === section.title}
            >
              <span>{section.title}</span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 transition-transform",
                  openSection === section.title && "rotate-180"
                )}
              />
            </button>
            {openSection === section.title && section.items.map((item) => {
              const Icon = item.icon;
              const active = isActiveHref(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold transition-all duration-200",
                    "indent" in item && item.indent && "ml-4 py-2.5 text-[13px]",
                    active
                      ? "translate-x-1 border border-white/70 bg-[linear-gradient(135deg,#ffffff,#eaf7ff)] text-[#06152c] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.85)]"
                      : "border border-transparent bg-transparent text-[#d6e2f4] hover:translate-x-1 hover:border-white/70 hover:bg-[linear-gradient(135deg,#ffffff,#eaf7ff)] hover:text-[#06152c]"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-xl border transition-colors",
                      active
                        ? "border-[#8ee8ff]/70 bg-[#8ee8ff]/35 text-[#06152c]"
                        : "border-white/10 bg-white/6 text-[#8ee8ff] group-hover:border-[#8ee8ff]/70 group-hover:bg-[#8ee8ff]/35 group-hover:text-[#06152c]"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                  </span>
                  <span className="truncate font-medium">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
        {showProfiles && (
          <div className="space-y-2">
            <div className="px-3 text-[11px] font-black uppercase tracking-[0.24em] text-[#8ee8ff]/70">
              Administration
            </div>
            <Link
              href="/profiles"
              className={cn(
                "group flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-extrabold transition-all duration-200",
                pathname === "/profiles" || pathname.startsWith("/profiles/")
                  ? "translate-x-1 border border-white/70 bg-[linear-gradient(135deg,#ffffff,#eaf7ff)] text-[#06152c] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.85)]"
                  : "border border-transparent bg-transparent text-[#d6e2f4] hover:translate-x-1 hover:border-white/70 hover:bg-[linear-gradient(135deg,#ffffff,#eaf7ff)] hover:text-[#06152c]"
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-xl border transition-colors",
                  pathname === "/profiles" || pathname.startsWith("/profiles/")
                    ? "border-[#8ee8ff]/70 bg-[#8ee8ff]/35 text-[#06152c]"
                    : "border-white/10 bg-white/6 text-[#8ee8ff] group-hover:border-[#8ee8ff]/70 group-hover:bg-[#8ee8ff]/35 group-hover:text-[#06152c]"
                )}
              >
                <Users className="size-4 shrink-0" />
              </span>
              <span className="truncate font-medium">Profiles</span>
            </Link>
          </div>
        )}
      </nav>
      <div className="border-t border-white/12 px-5 py-4">
        <div className="rounded-2xl border border-white/14 bg-white/8 px-3 py-3">
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#8ee8ff]">Executive workspace</p>
          <p className="mt-1 text-[11px] font-semibold leading-5 text-white/60">
            Audit reporting, remediation planning, and roadmap delivery in one place.
          </p>
        </div>
      </div>
    </aside>
  );
}
