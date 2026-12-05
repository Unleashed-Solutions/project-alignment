import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientScopeWhere, getCurrentProfile } from "@/lib/current-profile";
import { seedMigrationChecklistForScope } from "@/lib/migration-checklist-template";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();
  const sites = await prisma.site.findMany({
    where: { clientId: id, client: getClientScopeWhere(currentProfile) },
    orderBy: { name: "asc" },
  });
  return NextResponse.json(sites);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();
  if (!currentProfile) {
    return NextResponse.json({ error: "A profile is required to create sites" }, { status: 403 });
  }
  const client = await prisma.client.findFirst({
    where: { id, ...getClientScopeWhere(currentProfile) },
    select: { id: true },
  });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }
  const body = await request.json();
  const site = await prisma.$transaction(async (tx) => {
    const createdSite = await tx.site.create({
      data: {
        clientId: id,
        name: body.name,
        address: body.address || null,
        contact: body.contact || null,
        contactEmail: body.contactEmail || null,
        contactPhone: body.contactPhone || null,
        staffCount: body.staffCount ?? null,
        studentCount: body.studentCount ?? null,
        deviceCount: body.deviceCount ?? null,
        totalLocalDataTb: body.totalLocalDataTb ?? null,
        auditor: body.auditor || null,
        auditDate: body.auditDate ? new Date(body.auditDate) : null,
        notes: body.notes || null,
      },
    });
    await seedMigrationChecklistForScope(tx, id, createdSite.id);
    return createdSite;
  });
  return NextResponse.json(site, { status: 201 });
}
