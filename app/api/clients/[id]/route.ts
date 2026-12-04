import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getClientScopeWhere, getCurrentProfile } from "@/lib/current-profile";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();
  if (!currentProfile) {
    return NextResponse.json({ error: "A profile is required to update clients" }, { status: 403 });
  }
  const clientRecord = await prisma.client.findFirst({
    where: { id, ...getClientScopeWhere(currentProfile) },
    select: { id: true },
  });
  if (!clientRecord) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }
  const body = await request.json();
  if (body.parentAccountId !== undefined) {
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
  }
  const client = await prisma.client.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.contact !== undefined ? { contact: body.contact || null } : {}),
      ...(body.contactEmail !== undefined ? { contactEmail: body.contactEmail || null } : {}),
      ...(body.contactPhone !== undefined ? { contactPhone: body.contactPhone || null } : {}),
      ...(body.address !== undefined ? { address: body.address || null } : {}),
      ...(body.userCount !== undefined ? { userCount: body.userCount ?? null } : {}),
      ...(body.mailboxCount !== undefined ? { mailboxCount: body.mailboxCount ?? null } : {}),
      ...(body.staffCount !== undefined ? { staffCount: body.staffCount ?? null } : {}),
      ...(body.studentCount !== undefined ? { studentCount: body.studentCount ?? null } : {}),
      ...(body.deviceCount !== undefined ? { deviceCount: body.deviceCount ?? null } : {}),
      ...(body.totalLocalDataTb !== undefined ? { totalLocalDataTb: body.totalLocalDataTb ?? null } : {}),
      ...(body.auditor !== undefined ? { auditor: body.auditor || null } : {}),
      ...(body.auditDate !== undefined
        ? { auditDate: body.auditDate ? new Date(body.auditDate) : null }
        : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
      ...(body.parentAccountId !== undefined ? { parentAccountId: body.parentAccountId } : {}),
      ...(canManageProfiles(currentProfile) && body.accountManagerId !== undefined
        ? { accountManagerId: body.accountManagerId || null }
        : {}),
    },
  });
  return NextResponse.json(client);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();
  if (!canManageProfiles(currentProfile)) {
    return NextResponse.json({ error: "Only CEO profiles can delete clients" }, { status: 403 });
  }
  await prisma.$transaction([
    prisma.project.deleteMany({ where: { clientId: id } }),
    prisma.client.delete({ where: { id } }),
  ]);
  return NextResponse.json({ ok: true });
}
