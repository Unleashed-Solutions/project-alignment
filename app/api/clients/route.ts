import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getClientScopeWhere, getCurrentProfile } from "@/lib/current-profile";
import { seedMigrationChecklistForScope } from "@/lib/migration-checklist-template";

export async function GET() {
  const currentProfile = await getCurrentProfile();
  const clients = await prisma.client.findMany({
    where: getClientScopeWhere(currentProfile),
    orderBy: { name: "asc" },
  });
  return NextResponse.json(clients);
}

export async function POST(request: Request) {
  const currentProfile = await getCurrentProfile();
  if (!currentProfile) {
    return NextResponse.json({ error: "A profile is required to create clients" }, { status: 403 });
  }
  const body = await request.json();
  if (!body.parentAccountId) {
    return NextResponse.json({ error: "A parent is required" }, { status: 400 });
  }
  const parentAccount = await prisma.parentAccount.findUnique({
    where: { id: body.parentAccountId },
    select: { id: true },
  });
  if (!parentAccount) {
    return NextResponse.json({ error: "Parent not found" }, { status: 400 });
  }
  const client = await prisma.$transaction(async (tx) => {
    const createdClient = await tx.client.create({
      data: {
        name: body.name,
        contact: body.contact || null,
        contactEmail: body.contactEmail || null,
        contactPhone: body.contactPhone || null,
        address: body.address || null,
        userCount: body.userCount ?? null,
        mailboxCount: body.mailboxCount ?? null,
        staffCount: body.staffCount ?? null,
        studentCount: body.studentCount ?? null,
        deviceCount: body.deviceCount ?? null,
        totalLocalDataTb: body.totalLocalDataTb ?? null,
        auditor: body.auditor || null,
        auditDate: body.auditDate ? new Date(body.auditDate) : null,
        notes: body.notes || null,
        isMultiSite: false,
        parentAccountId: parentAccount.id,
        accountManagerId: canManageProfiles(currentProfile)
          ? body.accountManagerId || null
          : currentProfile.id,
      },
    });
    if (!createdClient.isMultiSite) {
      await seedMigrationChecklistForScope(tx, createdClient.id, null);
    }
    return createdClient;
  });
  return NextResponse.json(client, { status: 201 });
}
