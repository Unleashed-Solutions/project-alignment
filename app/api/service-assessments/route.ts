import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getServiceAssessment } from "@/lib/service-assessments";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const scopeId = searchParams.get("scopeId");
  const assessmentKey = searchParams.get("assessmentKey");
  if (!scopeId || !assessmentKey) {
    return NextResponse.json({ error: "scopeId and assessmentKey are required" }, { status: 400 });
  }

  const answers = await prisma.serviceAssessmentAnswer.findMany({
    where: { scopeId, assessmentKey },
    orderBy: { questionKey: "asc" },
  });
  return NextResponse.json(answers);
}

export async function POST(request: Request) {
  const body = await request.json();
  const { scopeId, clientId, siteId, assessmentKey, questionKey } = body;
  if (!scopeId || !clientId || !assessmentKey || !questionKey) {
    return NextResponse.json(
      { error: "scopeId, clientId, assessmentKey and questionKey are required" },
      { status: 400 },
    );
  }
  if (!getServiceAssessment(assessmentKey)) {
    return NextResponse.json({ error: "Unknown assessment" }, { status: 404 });
  }

  const nullableText = (value: unknown) =>
    value === undefined ? undefined : String(value || "").trim() || null;
  const score =
    body.score === undefined ? undefined : body.score === null || body.score === "" ? null : Number(body.score);
  if (score !== undefined && score !== null && (!Number.isInteger(score) || score < 0 || score > 5)) {
    return NextResponse.json({ error: "score must be an integer from 0 to 5" }, { status: 400 });
  }

  const answer = await prisma.serviceAssessmentAnswer.upsert({
    where: {
      scopeId_assessmentKey_questionKey: { scopeId, assessmentKey, questionKey },
    },
    create: {
      scopeId,
      clientId,
      siteId: siteId || null,
      assessmentKey,
      questionKey,
      answer: nullableText(body.answer) ?? null,
      score: score ?? null,
      status: nullableText(body.status) ?? null,
      evidence: nullableText(body.evidence) ?? null,
      notes: nullableText(body.notes) ?? null,
    },
    update: {
      ...(body.answer !== undefined ? { answer: nullableText(body.answer) } : {}),
      ...(score !== undefined ? { score } : {}),
      ...(body.status !== undefined ? { status: nullableText(body.status) } : {}),
      ...(body.evidence !== undefined ? { evidence: nullableText(body.evidence) } : {}),
      ...(body.notes !== undefined ? { notes: nullableText(body.notes) } : {}),
    },
  });

  return NextResponse.json(answer);
}
