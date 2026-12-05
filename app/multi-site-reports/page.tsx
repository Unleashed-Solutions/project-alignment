import Link from "next/link";
import { ArrowLeft, Presentation } from "lucide-react";
import { MultiSiteReportWorkspace } from "@/components/reports/multi-site-report-workspace";
import { Button } from "@/components/ui/button";
import { getAllClients } from "@/lib/current-client";

export default async function MultiSiteReportsPage() {
  const visibleClients = await getAllClients();
  const schools = (visibleClients.some((client) => !client.isMultiSite)
    ? visibleClients.filter((client) => !client.isMultiSite)
    : visibleClients
  ).map((client) => ({ id: client.id, name: client.name }));

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(0,212,255,0.18),_transparent_34%),radial-gradient(circle_at_top_right,_rgba(255,42,160,0.16),_transparent_30%),#eef8ff] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-7">
        <div className="flex flex-col gap-5 rounded-[32px] bg-[#071A3F] p-7 text-white shadow-2xl sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-3 text-cyan-300">
              <Presentation className="size-6" />
              <span className="text-xs font-black uppercase tracking-[0.24em]">Portfolio reporting</span>
            </div>
            <h1 className="font-heading text-3xl font-black tracking-tight sm:text-4xl">Multi-Site Reports</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-300 sm:text-base">
              Choose the report type, select the schools, and download one editable PowerPoint covering the complete portfolio.
            </p>
          </div>
          <Button
            render={<Link href="/home" />}
            variant="outline"
            className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
          >
            <>
              <ArrowLeft className="size-4" />
              Back to homepage
            </>
          </Button>
        </div>

        <MultiSiteReportWorkspace schools={schools} />
      </div>
    </main>
  );
}
