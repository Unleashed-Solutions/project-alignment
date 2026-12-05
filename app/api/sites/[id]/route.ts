import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getClientScopeWhere, getCurrentProfile } from "@/lib/current-profile";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();
  if (!currentProfile) {
    return NextResponse.json({ error: "A profile is required to update sites" }, { status: 403 });
  }
  const siteRecord = await prisma.site.findFirst({
    where: { id, client: getClientScopeWhere(currentProfile) },
    select: { id: true },
  });
  if (!siteRecord) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }
  const body = await request.json();
  const site = await prisma.site.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.address !== undefined ? { address: body.address || null } : {}),
      ...(body.contact !== undefined ? { contact: body.contact || null } : {}),
      ...(body.contactEmail !== undefined ? { contactEmail: body.contactEmail || null } : {}),
      ...(body.contactPhone !== undefined ? { contactPhone: body.contactPhone || null } : {}),
      ...(body.staffCount !== undefined ? { staffCount: body.staffCount ?? null } : {}),
      ...(body.studentCount !== undefined ? { studentCount: body.studentCount ?? null } : {}),
      ...(body.deviceCount !== undefined ? { deviceCount: body.deviceCount ?? null } : {}),
      ...(body.totalLocalDataTb !== undefined ? { totalLocalDataTb: body.totalLocalDataTb ?? null } : {}),
      ...(body.auditor !== undefined ? { auditor: body.auditor || null } : {}),
      ...(body.auditDate !== undefined
        ? { auditDate: body.auditDate ? new Date(body.auditDate) : null }
        : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
    },
  });
  return NextResponse.json(site);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const currentProfile = await getCurrentProfile();
  if (!currentProfile) {
    return NextResponse.json({ error: "A profile is required to delete sites" }, { status: 403 });
  }
  const siteRecord = await prisma.site.findFirst({
    where: { id, client: getClientScopeWhere(currentProfile) },
    select: { id: true },
  });
  if (!siteRecord) {
    return NextResponse.json({ error: "Site not found" }, { status: 404 });
  }
  await prisma.$transaction([
    prisma.project.deleteMany({ where: { siteId: id } }),
    prisma.site.delete({ where: { id } }),
  ]);
  return NextResponse.json({ ok: true });
}
