import { NextResponse } from "next/server";
import { MAX_MARKETING_BODY_BYTES, MarketingError } from "@/lib/marketing-drafts";

export async function readMarketingRequest(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new MarketingError("Draft request body is required.");
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_MARKETING_BODY_BYTES) { await reader.cancel(); throw new MarketingError("Draft request is too large (maximum 96 KB).", 413); }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally { reader.releaseLock(); }
  try { return JSON.parse(text); } catch { throw new MarketingError("Draft request is not valid JSON."); }
}

export function marketingFailure(error: unknown) {
  if (error instanceof MarketingError) return NextResponse.json({ error: error.message }, { status: error.status });
  // Never log user-authored content or database query arguments.
  console.error("Marketing draft operation failed", { errorType: error instanceof Error ? error.name : "Unknown" });
  return NextResponse.json({ error: "The app could not complete the draft operation. Nothing was reported as saved; try again." }, { status: 500 });
}
