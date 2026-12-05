import { notFound } from "next/navigation";
import { MarketingDraft } from "@/components/workspace/marketing-draft";
import { getPlatformScope } from "@/lib/platform-scope";
import { getWorkspaceIdentity } from "@/lib/current-profile";
import { MARKETING_TOOLS } from "@/lib/workspace-structures";
import { prisma } from "@/lib/prisma";
import { getAvailableParentAccounts } from "@/lib/current-parent-account";
import { getMarketingDraft, listMarketingDrafts } from "@/lib/marketing-drafts.server";
import { MarketingError } from "@/lib/marketing-drafts";

export default async function MarketingToolPage({ params, searchParams }: { params: Promise<{ tool: string }>; searchParams: Promise<{ draft?: string }> }) {
  const { tool: key } = await params;
  const tool = MARKETING_TOOLS.find((entry) => entry.key === key);
  if (!tool) notFound();
  const [scope, identity] = await Promise.all([getPlatformScope(), getWorkspaceIdentity()]);
  const clients = await prisma.client.findMany({
    where: { id: { in: scope.clientIds } }, orderBy: { name: "asc" },
    select: { id: true, name: true, parentAccountId: true, isParentRecord: true, parentAccount: { select: { name: true } } },
  });
  const parents = tool.key === "proposals" ? await getAvailableParentAccounts() : [];
  const [projects, initialList] = await Promise.all([
    tool.key === "proposals" ? prisma.project.findMany({
      where: { OR: [{ clientId: { in: scope.clientIds } }, { parentAccountId: { in: parents.map((parent) => parent.id) } }] },
      select: { id: true, name: true, clientId: true, parentAccountId: true }, orderBy: { name: "asc" },
    }) : [],
    listMarketingDrafts(tool.key),
  ]);
  const requested = (await searchParams).draft;
  let initialDraft = null;
  if (requested) {
    try { initialDraft = await getMarketingDraft(requested); }
    catch (error) { if (error instanceof MarketingError && [400, 404].includes(error.status)) notFound(); throw error; }
    if (initialDraft.toolKey !== tool.key) notFound();
  }
  return <MarketingDraft key={`${tool.key}:${identity?.person.key ?? "shared"}:${initialDraft?.id ?? "new"}`} tool={tool} personKey={identity?.person.key} initialDraft={initialDraft} initialList={initialList} projects={projects} clients={clients.map((client) => ({ id: client.id, parentAccountId: client.parentAccountId, name: client.isParentRecord ? client.parentAccount?.name ?? client.name : client.name }))} />;
}
