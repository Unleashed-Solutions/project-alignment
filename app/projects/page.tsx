import { prisma } from "@/lib/prisma";
import { getAllClients, getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { getAvailableParentAccounts, getCurrentParentAccount } from "@/lib/current-parent-account";
import { ProjectsManager } from "@/components/projects/projects-manager";

export default async function ProjectsPage() {
  const [currentClient, clients, parents, currentParent] = await Promise.all([
    getCurrentClient(),
    getAllClients(),
    getAvailableParentAccounts(),
    getCurrentParentAccount(),
  ]);
  const currentSite = currentClient?.isMultiSite ? await getCurrentSite(currentClient.id) : null;
  const visibleClientIds = clients.map((client) => client.id);
  const activeParentId = currentClient?.parentAccountId ?? currentParent?.id ?? null;
  const where = currentClient
    ? currentSite
      ? { OR: [{ clientId: currentClient.id, siteId: currentSite.id }, ...(activeParentId ? [{ parentAccountId: activeParentId }] : [])] }
      : { OR: [{ clientId: currentClient.id }, ...(activeParentId ? [{ parentAccountId: activeParentId }] : [])] }
    : activeParentId
      ? { OR: [{ parentAccountId: activeParentId }, { client: { parentAccountId: activeParentId } }] }
      : visibleClientIds.length
        ? { clientId: { in: visibleClientIds } }
      : null;
  const projects = visibleClientIds.length || activeParentId
    ? await prisma.project.findMany({
        where: where ?? undefined,
        include: { client: true, parentAccount: true, site: true, tasks: true },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const summaries = projects.map((p) => ({
    oneOffTotal: p.tasks.reduce((sum, task) => {
      const qty = task.newQuantity ?? 1;
      return sum + ((task.newHardwareCost ?? 0) + (task.newSoftwareCost ?? 0) + (task.newSupportCost ?? 0)) * qty;
    }, 0),
    monthlyTotal: p.tasks.reduce((sum, task) => {
      const qty = task.newQuantity ?? 1;
      return sum + (task.newMonthlyCost ?? 0) * qty;
    }, 0),
    id: p.id,
    name: p.name,
    description: p.description,
    priority: p.priority,
    status: p.status,
    clientId: p.clientId,
    parentAccountId: p.parentAccountId,
    siteId: p.siteId,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    endDate: p.endDate ? p.endDate.toISOString() : null,
    scopeType: p.parentAccountId ? "parent" as const : "client" as const,
    scopeName: p.parentAccount?.name ??
      (p.site ? `${p.client?.name ?? "Client"} — ${p.site.name}` : p.client?.name ?? "Unassigned"),
    taskCount: p.tasks.length,
    doneCount: p.tasks.filter((t) => t.status === "DONE").length,
    tasks: p.tasks
      .sort((a, b) => a.order - b.order || a.createdAt.getTime() - b.createdAt.getTime())
      .map((task) => ({
        title: task.title,
        description: task.description,
        status: task.status,
        sourceCategory: task.sourceCategory,
      })),
  }));

  return (
    <ProjectsManager
      projects={summaries}
      clients={clients.map((c) => ({ id: c.id, name: c.name, parentAccountId: c.parentAccountId }))}
      parents={parents.map((parent) => ({ id: parent.id, name: parent.name }))}
      defaultClientId={currentClient?.id ?? null}
      defaultParentAccountId={activeParentId}
      defaultSiteId={currentSite?.id ?? null}
    />
  );
}
