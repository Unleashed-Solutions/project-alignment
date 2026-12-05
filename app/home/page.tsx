import Link from "next/link";
import { getClientsOverview } from "@/lib/flagged-items";
import { prisma } from "@/lib/prisma";
import { getAllClients } from "@/lib/current-client";
import { getCurrentProfile } from "@/lib/current-profile";
import {
  getFlaggedItemsBreakdownByCategory,
  getClientCostRankings,
  getTopCostProjects,
  getProjectStatusBoard,
  getRecentProjectsAcrossClients,
  getAllProjectsForRoadmap,
  getExecutiveConcernAreas,
  getHomeBrilliantBasicsSummary,
} from "@/lib/home-overview";
import { FlaggedBreakdownGrid } from "@/components/home/flagged-breakdown-grid";
import { BrilliantBasicsOverview } from "@/components/home/brilliant-basics-overview";
import { ClientCostRankingCard } from "@/components/home/client-cost-ranking-card";
import { TopCostProjectsCard } from "@/components/home/top-cost-projects-card";
import { ProjectStatusBoard } from "@/components/home/project-status-board";
import { RecentProjectsList } from "@/components/home/recent-projects-list";
import { HeroStatBreakdown } from "@/components/home/hero-stat-breakdown";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { ExecutiveConcernGrid } from "@/components/home/executive-concern-grid";
import { Button } from "@/components/ui/button";
import { Building2, Boxes, AlertTriangle, FolderKanban, Plus, ShieldAlert, Presentation } from "lucide-react";

/**
 * App-wide operational home page across every visible client account.
 * Shown before any single client is selected.
 * This page remains consolidated by design; users drill into a scoped
 * dashboard when they explicitly choose a client from the header
 * selector, the Clients page, or a flagged-item drill-down.
 */
export default async function HomePage() {
  const [currentProfile, visibleClients] = await Promise.all([getCurrentProfile(), getAllClients()]);
  const reportingClients = visibleClients.some((client) => !client.isMultiSite)
    ? visibleClients.filter((client) => !client.isMultiSite)
    : visibleClients;
  const visibleClientIds = reportingClients.map((client) => client.id);
  const isAccountManager = currentProfile?.role === "ACCOUNT_MANAGER";
  const [
    clientsOverview,
    activeProjectCount,
    flaggedBreakdown,
    executiveConcernAreas,
    brilliantBasicsSummary,
    clientCostRankings,
    topCostProjects,
    projectStatusBoard,
    recentProjects,
    roadmapProjects,
  ] = await Promise.all([
    getClientsOverview(visibleClientIds),
    prisma.project.count({
      where: {
        status: { not: "COMPLETE" },
        ...(visibleClientIds.length > 0 || isAccountManager ? { clientId: { in: visibleClientIds } } : {}),
      },
    }),
    getFlaggedItemsBreakdownByCategory(visibleClientIds),
    getExecutiveConcernAreas(visibleClientIds),
    getHomeBrilliantBasicsSummary(visibleClientIds),
    getClientCostRankings(visibleClientIds),
    getTopCostProjects(6, visibleClientIds),
    getProjectStatusBoard(visibleClientIds),
    getRecentProjectsAcrossClients(8, visibleClientIds),
    getAllProjectsForRoadmap(visibleClientIds),
  ]);

  const totals = clientsOverview.reduce(
    (acc, c) => {
      acc.assets += c.totalAssets;
      acc.flagged += c.flaggedCount;
      acc.projects += c.projectCount;
      return acc;
    },
    { assets: 0, flagged: 0, projects: 0 }
  );

  const riskiestClient = [...clientsOverview].sort((a, b) => b.flaggedCount - a.flaggedCount)[0];
  const topAssetClients = [...clientsOverview]
    .sort((a, b) => b.totalAssets - a.totalAssets)
    .map((c) => ({ clientId: c.id, label: c.name, count: c.totalAssets }));
  const topFlaggedClients = [...clientsOverview]
    .sort((a, b) => b.flaggedCount - a.flaggedCount)
    .map((c) => ({ clientId: c.id, label: c.name, count: c.flaggedCount }));
  const topProjectClients = [...clientsOverview]
    .sort((a, b) => b.projectCount - a.projectCount)
    .map((c) => ({ clientId: c.id, label: c.name, count: c.projectCount }));
  if (clientsOverview.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">
          {isAccountManager ? "No assigned clients yet" : "Welcome to Lifecycle / Project Alignment"}
        </h1>
        <p className="text-muted-foreground max-w-md">
          {isAccountManager
            ? "This delivery profile does not currently have any assigned clients."
            : "Add a parent and client to begin importing audit data and running assessments."}
        </p>
        {!isAccountManager && (
          <Button render={<Link href="/clients" />}>
            <Plus className="size-4" /> Add your first client
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-2">
          <div className="inline-flex rounded-full border border-primary/15 bg-primary/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
            {isAccountManager ? "Delivery workspace" : "Client portfolio dashboard"}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight">
            {isAccountManager ? "My assigned clients" : "Client portfolio overview"}
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {isAccountManager
              ? "This page consolidates the clients assigned to this delivery profile. Use the drill-downs below or open a scoped client dashboard from the header selector."
              : "This page is the consolidated management view across all visible clients. Use the drill-downs below to move from portfolio posture into an individual client, assessment, roadmap, or remediation project."}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button render={<Link href="/action-centre" />} variant="outline">
            <AlertTriangle className="size-4" /> Action Centre
          </Button>
          <Button render={<Link href="/clients" />} variant="outline">
            <Building2 className="size-4" /> Parents & Clients
          </Button>
          <Button render={<Link href="/multi-site-reports" />} variant="outline">
            <Presentation className="size-4" /> Multi-Site Reports
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[#0F3F63]/15 bg-[linear-gradient(180deg,rgba(15,63,99,0.1),rgba(255,255,255,0.88))] p-4 space-y-1 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)] dark:border-[#0EA5E9]/15 dark:bg-[linear-gradient(180deg,rgba(10,27,46,0.92),rgba(20,48,75,0.9))]">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Building2 className="size-3.5" /> Clients
      </div>
              <p className="text-2xl font-bold tabular-nums text-[#0F3F63] dark:text-sky-200">{clientsOverview.length}</p>
            </div>
            <div className="rounded-2xl border border-[#0F3F63]/15 bg-[linear-gradient(180deg,rgba(15,63,99,0.1),rgba(255,255,255,0.88))] p-4 space-y-1 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)] dark:border-[#0EA5E9]/15 dark:bg-[linear-gradient(180deg,rgba(10,27,46,0.92),rgba(20,48,75,0.9))]">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Boxes className="size-3.5" /> Total Assets
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#0F3F63] dark:text-sky-200">{totals.assets}</p>
              <HeroStatBreakdown items={topAssetClients} />
            </div>
            <div className="rounded-2xl border border-amber-500/20 bg-[linear-gradient(180deg,rgba(245,158,11,0.12),rgba(255,255,255,0.9))] p-4 space-y-1 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)] dark:border-amber-400/20 dark:bg-[linear-gradient(180deg,rgba(120,53,15,0.55),rgba(20,48,75,0.9))]">
              <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-500">
                <AlertTriangle className="size-3.5" /> Flagged Items
              </div>
              <p className="text-2xl font-bold tabular-nums">{totals.flagged}</p>
              <HeroStatBreakdown items={topFlaggedClients} />
            </div>
            <div className="rounded-2xl border border-[#0F3F63]/15 bg-[linear-gradient(180deg,rgba(15,63,99,0.1),rgba(255,255,255,0.88))] p-4 space-y-1 shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)] dark:border-[#0EA5E9]/15 dark:bg-[linear-gradient(180deg,rgba(10,27,46,0.92),rgba(20,48,75,0.9))]">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <FolderKanban className="size-3.5" /> Active Projects
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#0F3F63] dark:text-sky-200">{activeProjectCount}</p>
              <HeroStatBreakdown items={topProjectClients} />
            </div>
          </div>

      {riskiestClient && riskiestClient.flaggedCount > 0 && (
            <div className="rounded-2xl border border-red-500/20 bg-[linear-gradient(135deg,rgba(225,29,72,0.1),rgba(15,63,99,0.06))] p-4 flex items-center justify-between gap-4 flex-wrap shadow-[0_18px_45px_-32px_rgba(15,63,99,0.35)]">
              <div className="flex items-center gap-2">
                <ShieldAlert className="size-5 text-red-600 shrink-0" />
                <div>
                  <p className="text-sm font-medium">
                    Highest-risk client: <span className="font-semibold">{riskiestClient.name}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {riskiestClient.flaggedCount} flagged item{riskiestClient.flaggedCount === 1 ? "" : "s"} - needs attention first.
                  </p>
                </div>
              </div>
              <span className="text-xs text-muted-foreground">
                Open this client from the header selector, the Parents & Clients page, or a flagged-item drill-down.
              </span>
            </div>
      )}

      <ExecutiveConcernGrid areas={executiveConcernAreas} />

      <BrilliantBasicsOverview summary={brilliantBasicsSummary} />

      <FlaggedBreakdownGrid breakdown={flaggedBreakdown} />

      <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-medium">Roadmap — Client portfolio</h2>
              <span className="text-xs text-muted-foreground">
                {roadmapProjects.length} project{roadmapProjects.length === 1 ? "" : "s"} across the visible clients
              </span>
            </div>
            <RoadmapTimeline projects={roadmapProjects} showClient />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-4">
              <ProjectStatusBoard board={projectStatusBoard} />
              <ClientCostRankingCard rankings={clientCostRankings} />
            </div>
            <RecentProjectsList projects={recentProjects} />
            <TopCostProjectsCard projects={topCostProjects} />
      </div>
    </div>
  );
}
