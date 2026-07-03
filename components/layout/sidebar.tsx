"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Building2,
  Server,
  Network,
  Laptop,
  AppWindow,
  ShieldCheck,
  ArrowRightLeft,
  ClipboardList,
  FolderKanban,
  CalendarRange,
  ShieldAlert,
} from "lucide-react";

const NAV_SECTIONS = [
  {
    title: null,
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/clients", label: "Clients", icon: Building2 },
    ],
  },
  {
    title: "Assets",
    items: [
      { href: "/assets/data-infra", label: "Data Infrastructure", icon: Server },
      { href: "/assets/network", label: "Network & WiFi", icon: Network },
      { href: "/assets/client-compute", label: "Client Compute", icon: Laptop },
      { href: "/assets/software", label: "Software", icon: AppWindow },
      { href: "/assets/cyber", label: "Cyber Security", icon: ShieldCheck },
      { href: "/assets/migration", label: "Migration Readiness", icon: ArrowRightLeft },
    ],
  },
  {
    title: null,
    items: [
      { href: "/assessments", label: "Assessments", icon: ClipboardList },
      { href: "/projects", label: "Projects", icon: FolderKanban },
      { href: "/roadmap", label: "Roadmap", icon: CalendarRange },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden md:flex md:w-64 md:flex-col border-r bg-sidebar text-sidebar-foreground">
      <div className="flex items-center gap-2 px-4 h-14 border-b">
        <ShieldAlert className="size-5 text-primary" />
        <span className="font-semibold tracking-tight">Project Alignment</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-4 space-y-6">
        {NAV_SECTIONS.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {section.title && (
              <div className="px-2 text-xs font-medium uppercase text-muted-foreground tracking-wider">
                {section.title}
              </div>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                    active
                      ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="px-4 py-3 border-t text-xs text-muted-foreground">
        IT Audit &amp; Lifecycle Management
      </div>
    </aside>
  );
}
