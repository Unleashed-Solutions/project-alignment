import { notFound } from "next/navigation";
import { MarketingDraft } from "@/components/workspace/marketing-draft";
import { getPlatformScope } from "@/lib/platform-scope";
import { getWorkspaceIdentity } from "@/lib/current-profile";
import { MARKETING_TOOLS } from "@/lib/workspace-structures";
import { prisma } from "@/lib/prisma";

export default async function MarketingToolPage({ params }: { params: Promise<{ tool: string }> }) {
  const { tool: key } = await params;
  const tool = MARKETING_TOOLS.find((entry) => entry.key === key);
  if (!tool) notFound();
  const [scope, identity] = await Promise.all([getPlatformScope(), getWorkspaceIdentity()]);
  const clients = await prisma.client.findMany({
    where: { id: { in: scope.clientIds } }, orderBy: { name: "asc" },
    select: { id: true, name: true, isParentRecord: true, parentAccount: { select: { name: true } } },
  });
  return <MarketingDraft key={`${tool.key}:${identity?.person.key ?? "shared"}`} tool={tool} personKey={identity?.person.key} clients={clients.map((client) => ({ id: client.id, name: client.isParentRecord ? client.parentAccount?.name ?? client.name : client.name }))} />;
}
