import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const PLATFORMS = new Set(["microsoft", "google", "both"]);
const STATUSES = new Set(["fail", "partial", "unknown", "pass"]);

function optionalText(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  const text = String(value ?? "").trim();
  return text || null;
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();
  const platform = optionalText(body.platform);
  const status = optionalText(body.status);
  const title = optionalText(body.title);
  const detail = optionalText(body.detail);
  const action = optionalText(body.action);

  if (platform && !PLATFORMS.has(platform)) {
    return NextResponse.json({ error: "platform must be microsoft, google, or both" }, { status: 400 });
  }
  if (status && !STATUSES.has(status)) {
    return NextResponse.json({ error: "status must be fail, partial, unknown, or pass" }, { status: 400 });
  }
  if (title === null || detail === null || action === null) {
    return NextResponse.json({ error: "title, detail, and action cannot be blank" }, { status: 400 });
  }
  if (!prisma.migrationCriticalFinding) {
    return NextResponse.json({ error: "Prisma client needs regenerating before migration critical findings can be saved" }, { status: 503 });
  }

  const data: { title?: string; detail?: string; action?: string; platform?: string; status?: string } = {};
  if (typeof title === "string") data.title = title;
  if (typeof detail === "string") data.detail = detail;
  if (typeof action === "string") data.action = action;
  if (typeof platform === "string") data.platform = platform;
  if (typeof status === "string") data.status = status;

  const finding = await prisma.migrationCriticalFinding.update({
    where: { id },
    data,
  });

  return NextResponse.json(finding);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!prisma.migrationCriticalFinding) {
    return NextResponse.json({ error: "Prisma client needs regenerating before migration critical findings can be deleted" }, { status: 503 });
  }
  await prisma.migrationCriticalFinding.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
