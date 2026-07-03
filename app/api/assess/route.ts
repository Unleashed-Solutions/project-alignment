import { NextResponse } from "next/server";
import { recomputeAllAssessments } from "@/lib/assessment";

export async function POST(request: Request) {
  const { clientId } = await request.json().catch(() => ({ clientId: undefined }));
  await recomputeAllAssessments(clientId);
  return NextResponse.json({ ok: true });
}
