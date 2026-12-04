import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const PLATFORMS = new Set(["microsoft", "google", "both"]);
const STATUSES = new Set(["fail", "partial", "unknown", "pass"]);

function cleanText(value: unknown, field: string): string | NextResponse {
  const text = String(value ?? "").trim();
  if (!text) return NextResponse.json({ error: `${field} is required` }, { status: 400 });
  return text;
}

export async function POST(request: Request) {
  const body = await request.json();
  const scopeId = String(body.scopeId ?? "").trim();
  const clientId = String(body.clientId ?? "").trim();
  const siteId = body.siteId ? String(body.siteId) : null;
  const title = cleanText(body.title, "title");
  const detail = cleanText(body.detail, "detail");
  const action = cleanText(body.action, "action");
  const platform = String(body.platform ?? "both").trim();
  const status = String(body.status ?? "fail").trim();

  if (!scopeId || !clientId) {
    return NextResponse.json({ error: "scopeId and clientId are required" }, { status: 400 });
  }
  if (title instanceof NextResponse) return title;
  if (detail instanceof NextResponse) return detail;
  if (action instanceof NextResponse) return action;
  if (!PLATFORMS.has(platform)) {
    return NextResponse.json({ error: "platform must be microsoft, google, or both" }, { status: 400 });
  }
  if (!STATUSES.has(status)) {
    return NextResponse.json({ error: "status must be fail, partial, unknown, or pass" }, { status: 400 });
  }
  if (!prisma.migrationCriticalFinding) {
    return NextResponse.json({ error: "Prisma client needs regenerating before migration critical findings can be saved" }, { status: 503 });
  }

  const highestOrder = await prisma.migrationCriticalFinding.aggregate({
    where: { scopeId },
    _max: { sortOrder: true },
  });
  const finding = await prisma.migrationCriticalFinding.create({
    data: {
      scopeId,
      clientId,
      siteId,
      title,
      detail,
      action,
      platform,
      status,
      sortOrder: (highestOrder._max.sortOrder ?? 0) + 1,
    },
  });

  return NextResponse.json(finding, { status: 201 });
}
