import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * Cyber questionnaire answers are scoped by `scopeId` = siteId if the
 * client has sites, otherwise clientId itself. The caller (UI) resolves
 * which scopeId to use and passes it explicitly.
 */

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scopeId = searchParams.get("scopeId");
  if (!scopeId) {
    return NextResponse.json({ error: "scopeId is required" }, { status: 400 });
  }
  const answers = await prisma.cyberAssessmentAnswer.findMany({ where: { scopeId } });
  return NextResponse.json(answers);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { scopeId, clientId, siteId, questionKey } = body;
  if (!scopeId || !clientId || !questionKey) {
    return NextResponse.json(
      { error: "scopeId, clientId and questionKey are required" },
      { status: 400 }
    );
  }
  // `score` is only touched when explicitly present in the request body, so a
  // notes-only save (e.g. adding reporting context to an existing answer)
  // doesn't accidentally reset/clobber the score, and vice versa.
  const hasScore = Object.prototype.hasOwnProperty.call(body, "score");
  const score = hasScore ? (body.score === null ? null : Number(body.score)) : null;

  const answer = await prisma.cyberAssessmentAnswer.upsert({
    where: { scopeId_questionKey: { scopeId, questionKey } },
    create: {
      scopeId,
      clientId,
      siteId: siteId || null,
      questionKey,
      score,
      notes: body.notes ?? null,
    },
    update: {
      ...(hasScore ? { score } : {}),
      ...(body.notes !== undefined ? { notes: body.notes || null } : {}),
    },
  });
  return NextResponse.json(answer);
}
