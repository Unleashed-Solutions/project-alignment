import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getCurrentProfile } from "@/lib/current-profile";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentProfile = await getCurrentProfile();
  if (!canManageProfiles(currentProfile)) {
    return NextResponse.json({ error: "Only CEO profiles can update profiles" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const profile = await prisma.userProfile.update({
    where: { id },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.email !== undefined ? { email: body.email || null } : {}),
      ...(body.role !== undefined ? { role: body.role } : {}),
    },
  });

  return NextResponse.json(profile);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const currentProfile = await getCurrentProfile();
  if (!canManageProfiles(currentProfile)) {
    return NextResponse.json({ error: "Only CEO profiles can delete profiles" }, { status: 403 });
  }

  const { id } = await params;
  if (currentProfile?.id === id) {
    return NextResponse.json({ error: "Switch away from this profile before deleting it" }, { status: 400 });
  }

  await prisma.userProfile.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
