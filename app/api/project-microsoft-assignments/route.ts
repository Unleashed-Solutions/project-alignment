import { NextResponse } from "next/server";
import { MICROSOFT_PROJECTS } from "@/lib/microsoft-project";
import { prisma } from "@/lib/prisma";
import {
  findAssignmentSourceItem,
  SOLUTION_ASSIGNMENT_SOURCES,
  type SolutionAssignmentSource,
} from "@/lib/solution-assignment-sources";

const PROJECT_KEYS = new Set(MICROSOFT_PROJECTS.map((project) => project.key));

export async function POST(request: Request) {
  const body = await request.json();
  const sourceType = typeof body.sourceType === "string" ? body.sourceType : "";
  const sourceId = typeof body.sourceId === "string" ? body.sourceId : "";
  const scopeId = typeof body.scopeId === "string" ? body.scopeId : "";
  const clientId = typeof body.clientId === "string" ? body.clientId : "";
  const projectKey = typeof body.projectKey === "string" && body.projectKey ? body.projectKey : null;

  if (!clientId || !scopeId || !sourceId || !SOLUTION_ASSIGNMENT_SOURCES.has(sourceType as SolutionAssignmentSource)) {
    return NextResponse.json({ error: "clientId, scopeId, sourceType and sourceId are required" }, { status: 400 });
  }

  if (projectKey && !PROJECT_KEYS.has(projectKey)) {
    return NextResponse.json({ error: "Unknown Project Microsoft workstream" }, { status: 400 });
  }

  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const requestedSiteId = typeof body.siteId === "string" && body.siteId ? body.siteId : null;
  const resolvedSiteId = scopeId === clientId ? null : scopeId;

  if (requestedSiteId && requestedSiteId !== resolvedSiteId) {
    return NextResponse.json({ error: "siteId must match scopeId" }, { status: 400 });
  }

  if (resolvedSiteId) {
    const site = await prisma.site.findFirst({ where: { id: resolvedSiteId, clientId }, select: { id: true } });
    if (!site) {
      return NextResponse.json({ error: "Site not found for client" }, { status: 404 });
    }
  }

  const item = await findAssignmentSourceItem({
    clientId,
    scopeId,
    sourceType: sourceType as SolutionAssignmentSource,
    sourceId,
  });
  if (!item || item.siteId !== resolvedSiteId) {
    return NextResponse.json({ error: "Source item not found for this scope" }, { status: 404 });
  }

  if (!projectKey) {
    await prisma.microsoftProjectAssignment.deleteMany({
      where: { scopeId, sourceType, sourceId },
    });
    return NextResponse.json({ ok: true, assigned: false });
  }

  // A cyber control lives in one product only (see Product Consolidation board).
  if (sourceType === "CYBER_CONTROL") {
    await prisma.acronisProjectAssignment.deleteMany({ where: { scopeId, sourceType, sourceId } });
  }

  await prisma.microsoftProjectAssignment.upsert({
    where: { scopeId_sourceType_sourceId: { scopeId, sourceType, sourceId } },
    create: { scopeId, sourceType, sourceId, projectKey, clientId, siteId: resolvedSiteId },
    update: { projectKey, clientId, siteId: resolvedSiteId },
  });

  return NextResponse.json({ ok: true, assigned: true });
}
