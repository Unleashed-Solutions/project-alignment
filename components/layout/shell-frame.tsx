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
}

export function ShellFrame({
  children,
  parentAccounts,
  currentParentId,
  currentChildId,
  isCeo,
}: ShellFrameProps) {
  const pathname = usePathname();
  const isLandingPage = pathname === "/";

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
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute left-[18rem] top-0 h-96 w-96 rounded-full bg-cyan-300/30 blur-3xl" aria-hidden />
          <div className="absolute right-0 top-8 h-96 w-96 rounded-full bg-fuchsia-400/20 blur-3xl" aria-hidden />
          <div className="absolute bottom-0 right-[8%] h-96 w-96 rounded-full bg-violet-400/20 blur-3xl" aria-hidden />
        </div>
        <Sidebar showProfiles={isCeo} />
        <div className="relative flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-white/10 bg-[#07111f]/75 text-white backdrop-blur-xl">
            <div className="absolute inset-x-0 bottom-0 h-1 bg-[linear-gradient(90deg,#00d7ff_0%,#8ee8ff_30%,#6850ff_58%,#ff2aa0_100%)]" />
            <div className="flex min-h-20 items-center justify-between gap-4 px-4 py-4 lg:px-8">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                <div className="hidden min-w-0 lg:block">
                  <p className="text-[11px] font-black uppercase tracking-[0.24em] text-[#8ee8ff]">
                    Customer workspace
                  </p>
                  <p className="truncate text-sm font-extrabold text-white">
                    Select an existing customer or add a new customer
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-white shadow-[0_18px_45px_rgba(0,0,0,0.18)] backdrop-blur-xl">
                  <AccountScopeSelector
                    parents={parentAccounts}
                    currentParentId={currentParentId}
                    currentChildId={currentChildId}
                  />
                  <Link
                    href="/clients?add=1"
                    className="inline-flex h-8 items-center gap-2 rounded-lg bg-[#00D4FF] px-3 text-xs font-black text-[#071A3F] transition hover:bg-[#5BE5FF]"
                  >
                    <UserPlus className="size-4" />
                    Add customer
                  </Link>
                </div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 p-1 shadow-[0_18px_45px_rgba(0,0,0,0.18)] backdrop-blur-xl">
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
