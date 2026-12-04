import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getCurrentProfile } from "@/lib/current-profile";

export async function POST(request: Request) {
  const currentProfile = await getCurrentProfile();
  if (!canManageProfiles(currentProfile)) {
    return NextResponse.json({ error: "Only CEO profiles can create parents" }, { status: 403 });
  }

  const body = await request.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Parent name is required" }, { status: 400 });
  }

  const existing = await prisma.parentAccount.findUnique({ where: { name } });
  if (existing) {
    return NextResponse.json({ error: "A parent with this name already exists" }, { status: 409 });
  }

  const isMultiSite = body.isMultiSite === true;
  const parentAccount = await prisma.$transaction(async (tx) => {
    const parent = await tx.parentAccount.create({
      data: {
        name,
        isMultiSite,
        contact: body.contact?.trim() || null,
        contactEmail: body.contactEmail?.trim() || null,
        contactPhone: body.contactPhone?.trim() || null,
        address: body.address?.trim() || null,
        notes: body.notes?.trim() || null,
      },
    });
    if (!isMultiSite) {
      await tx.client.create({
        data: {
          name,
          parentAccountId: parent.id,
          isParentRecord: true,
          contact: body.contact?.trim() || null,
          contactEmail: body.contactEmail?.trim() || null,
          contactPhone: body.contactPhone?.trim() || null,
          address: body.address?.trim() || null,
          notes: "Operational record for a single-site Parent.",
        },
      });
    }
    return parent;
  });
  return NextResponse.json(parentAccount, { status: 201 });
}
