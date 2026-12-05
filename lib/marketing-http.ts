import { NextResponse } from "next/server";
import { MarketingError } from "@/lib/marketing-drafts";
import { readWorkflowRequest } from "@/lib/workflow-http";

export async function readMarketingRequest(request: Request): Promise<unknown> {
  return readWorkflowRequest(request, (message, status) => new MarketingError(message, status));
}

export function marketingFailure(error: unknown) {
  if (error instanceof MarketingError) return NextResponse.json({ error: error.message }, { status: error.status });
  // Never log user-authored content or database query arguments.
  console.error("Marketing draft operation failed", { errorType: error instanceof Error ? error.name : "Unknown" });
  return NextResponse.json({ error: "The app could not complete the draft operation. Nothing was reported as saved; try again." }, { status: 500 });
}
