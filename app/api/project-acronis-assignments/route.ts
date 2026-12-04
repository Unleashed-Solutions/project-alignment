import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  findAssignmentSourceItem,
  SOLUTION_ASSIGNMENT_SOURCES,
  type SolutionAssignmentSource,
} from "@/lib/solution-assignment-sources";

export async function POST(request: Request) {
  const body = await request.json();
  const sourceType = typeof body.sourceType === "string" ? body.sourceType : "";
  const sourceId = typeof body.sourceId === "string" ? body.sourceId : "";
  const scopeId = typeof body.scopeId === "string" ? body.scopeId : "";
  const clientId = typeof body.clientId === "string" ? body.clientId : "";
  const assign = body.assign !== false;

  if (!clientId || !scopeId || !sourceId || !SOLUTION_ASSIGNMENT_SOURCES.has(sourceType as SolutionAssignmentSource)) {
    return NextResponse.json({ error: "clientId, scopeId, sourceType and sourceId are required" }, { status: 400 });
  }

  const client = await prisma.client.findUnique({ where: { id: clientId }, select: { id: true } });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  if (scopeId !== clientId) {
    const site = await prisma.site.findFirst({ where: { id: scopeId, clientId }, select: { id: true } });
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
  if (!item) {
    return NextResponse.json({ error: "Source item not found for this scope" }, { status: 404 });
  }

  if (!assign) {
    await prisma.acronisProjectAssignment.deleteMany({ where: { scopeId, sourceType, sourceId } });
    return NextResponse.json({ ok: true, assigned: false });
  }

  await prisma.acronisProjectAssignment.upsert({
    where: { scopeId_sourceType_sourceId: { scopeId, sourceType, sourceId } },
    create: { scopeId, sourceType, sourceId, clientId, siteId: item.siteId },
    update: { clientId, siteId: item.siteId },
  });

  return NextResponse.json({ ok: true, assigned: true });
}
