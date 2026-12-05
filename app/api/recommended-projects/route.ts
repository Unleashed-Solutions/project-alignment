import { NextResponse } from "next/server";
import { generateRecommendedProjects } from "@/lib/recommended-projects";

export async function POST(request: Request) {
  const body = await request.json();
  if (!body.clientId) {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }

  const result = await generateRecommendedProjects(body.clientId, body.siteId ?? null, {
    regenerate: body.mode === "regenerate",
  });
  return NextResponse.json(result);
}
