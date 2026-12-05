"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserPlus } from "lucide-react";
import { Sidebar } from "@/components/layout/sidebar";
import { AccountScopeSelector } from "@/components/account-scope-selector";
import { ThemeToggle } from "@/components/theme-toggle";
import { Toaster } from "@/components/ui/sonner";

interface ShellFrameProps {
  children: ReactNode;
  parentAccounts: { id: string; name: string; isMultiSite: boolean; children: { id: string; name: string }[] }[];
  currentParentId: string | null;
  currentChildId: string | null;
  isCeo: boolean;
  currentClient: { id: string; name: string } | null;
}

export function ShellFrame({
  children,
  parentAccounts,
  currentParentId,
  currentChildId,
  isCeo,
  currentClient,
}: ShellFrameProps) {
  const pathname = usePathname();
  const isLandingPage = pathname === "/" || pathname === "/enter";

  if (isLandingPage) {
    return (
      <>
        {children}
        <Toaster />
      </>
    );
  }

  return (
    <>
      <div className="relative flex min-h-screen">
        <Sidebar showProfiles={isCeo} currentClient={currentClient} />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 bg-navy text-white">
            <div className="absolute inset-x-0 bottom-0 h-1 brand-stripe" />
            <div className="flex min-h-20 items-center justify-between gap-4 px-4 py-4 lg:px-8">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <div className="hidden min-w-0 lg:block">
                  <p className="text-[11px] font-black uppercase tracking-[0.24em] text-brand-cyan">
                    {currentClient ? "Working on" : "Client workspace"}
                  </p>
                  <p className="truncate text-sm font-extrabold text-white">
                    {currentClient ? currentClient.name : "Choose a client to get started"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-white/8 px-3 py-2 text-white">
                  <AccountScopeSelector
                    parents={parentAccounts}
                    currentParentId={currentParentId}
                    currentChildId={currentChildId}
                  />
                  <Link
                    href="/clients/manage?add=1"
                    className="inline-flex h-8 items-center gap-2 rounded-lg bg-brand-cyan px-3 text-xs font-black text-navy transition hover:bg-white"
                  >
                    <UserPlus className="size-4" />
                    Add client
                  </Link>
                </div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/8 p-1">
                <ThemeToggle />
              </div>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">{children}</main>
        </div>
      </div>
      <Toaster />
    </>
  );
}
