import { NextResponse } from "next/server";
import { WorkflowError } from "@/lib/workflow-input";

export async function readWorkflowRequest(
  request: Request,
  makeError: (message: string, status?: number) => Error = (message, status) => new WorkflowError(message, status),
  maxBytes = 96000,
): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw makeError("Request body is required.");
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) { await reader.cancel(); throw makeError(`Request is too large (maximum ${maxBytes / 1000} KB).`, 413); }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally { reader.releaseLock(); }
  try { return JSON.parse(text); } catch { throw makeError("Request is not valid JSON."); }
}

export function workflowFailure(error: unknown) {
  if (error instanceof WorkflowError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error("Internal workflow operation failed", { errorType: error instanceof Error ? error.name : "Unknown" });
  return NextResponse.json({ error: "The app could not complete this operation. Reload the saved record before retrying." }, { status: 500 });
}
