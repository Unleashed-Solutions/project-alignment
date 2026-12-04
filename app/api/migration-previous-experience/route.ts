import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function coerceCount(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.round(parsed);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { scopeId, clientId, siteId } = body;

  if (!scopeId || !clientId) {
    return NextResponse.json({ error: "scopeId and clientId are required" }, { status: 400 });
  }

  const data = {
    teamsWithGuests: coerceCount(body.teamsWithGuests),
    classroomTeams: coerceCount(body.classroomTeams),
    notes: body.notes === undefined ? undefined : String(body.notes || "").trim() || null,
  };

  if (data.teamsWithGuests === undefined && "teamsWithGuests" in body) {
    return NextResponse.json({ error: "teamsWithGuests must be a positive whole number or blank" }, { status: 400 });
  }
  if (data.classroomTeams === undefined && "classroomTeams" in body) {
    return NextResponse.json({ error: "classroomTeams must be a positive whole number or blank" }, { status: 400 });
  }

  const record = await prisma.migrationPreviousExperience.upsert({
    where: { scopeId },
    create: {
      scopeId,
      clientId,
      siteId: siteId || null,
      teamsWithGuests: data.teamsWithGuests ?? null,
      classroomTeams: data.classroomTeams ?? null,
      notes: data.notes ?? null,
    },
    update: data,
  });

  return NextResponse.json(record);
}
