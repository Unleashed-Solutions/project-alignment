import "server-only";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { getCurrentClient } from "@/lib/current-client";
export async function getSectionDashboardScope(requested?: string) {
  const [scope, current] = await Promise.all([getPlatformScope(), getCurrentClient()]);
  const clientId = requested === "all" || requested === "" ? null : requested ?? current?.id ?? null;
  if (clientId && !scope.clientIds.includes(clientId)) notFound();
  const clients = await prisma.client.findMany({ where: { id: { in: scope.clientIds } }, select: { id: true, name: true, isParentRecord: true, parentAccountId: true, parentAccount: { select: { name: true } } }, orderBy: { name: "asc" } });
  const named = clients.map((c) => ({ ...c, name: c.isParentRecord ? c.parentAccount?.name ?? c.name : c.name }));
  return { ...scope, clients: named, clientId, currentClientId: current?.id ?? null, clientIds: clientId ? [clientId] : scope.clientIds, label: clientId ? named.find((c) => c.id === clientId)!.name : "All accessible Clients" };
}
export async function getDashboardProjects(scope: Awaited<ReturnType<typeof getSectionDashboardScope>>) {
  const parentIds = scope.clients.flatMap((c) => c.parentAccountId ? [c.parentAccountId] : []);
  return prisma.project.findMany({ where: scope.clientId ? { clientId: scope.clientId } : { OR: [{ clientId: { in: scope.clientIds } }, { parentAccountId: { in: parentIds } }] }, include: { client: { select: { name: true } }, parentAccount: { select: { name: true } }, tasks: { select: { id: true, title: true, status: true, assignee: true, plannedHours: true } } }, orderBy: { updatedAt: "desc" } });
}
