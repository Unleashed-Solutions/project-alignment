import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getCurrentProfile } from "@/lib/current-profile";

export async function GET() {
  const currentProfile = await getCurrentProfile();
  if (!canManageProfiles(currentProfile)) {
    return NextResponse.json({ error: "Only CEO profiles can view profiles" }, { status: 403 });
  }

  const profiles = await prisma.userProfile.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    include: { _count: { select: { assignedClients: true } } },
  });

  return NextResponse.json(profiles);
}

export async function POST(request: Request) {
  const currentProfile = await getCurrentProfile();
  if (!canManageProfiles(currentProfile)) {
    return NextResponse.json({ error: "Only CEO profiles can create profiles" }, { status: 403 });
  }

  const body = await request.json();
  const profile = await prisma.userProfile.create({
    data: {
      name: body.name,
      email: body.email || null,
      role: body.role ?? "ACCOUNT_MANAGER",
    },
  });

  return NextResponse.json(profile, { status: 201 });
}
