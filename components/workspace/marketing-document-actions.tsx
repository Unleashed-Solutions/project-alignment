"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { MarketingDraftRecord } from "@/lib/marketing-drafts";

export function MarketingDocumentActions({ draft }: { draft: Pick<MarketingDraftRecord, "id" | "toolKey" | "status" | "revision"> & { nativePowerpoint: boolean } }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function revise() {
    setPending(true); setError("");
    try {
      const response = await fetch(`/api/marketing-drafts/${draft.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "revise", revision: draft.revision }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error ?? "Could not revise the proposal."); return; }
      router.push(`/marketing/proposals?draft=${encodeURIComponent(result.draft.id)}`);
    } catch { setError("Could not create the revised draft. No success was reported; check the local server."); }
    finally { setPending(false); }
  }
  return <div className="space-y-3 print:hidden">
    <div className="flex flex-wrap gap-3">
      <Button variant="outline" onClick={() => window.print()}>Print view</Button>
      {draft.nativePowerpoint ? <a href={`/api/marketing-drafts/${draft.id}/powerpoint`} className="rounded-xl border px-4 py-2 text-sm font-semibold">Download native PowerPoint</a> : null}
      {draft.status === "DRAFT" ? <Link className="rounded-xl border px-4 py-2 text-sm font-semibold" href={`/marketing/${draft.toolKey}?draft=${draft.id}`}>Edit saved draft</Link> : draft.toolKey === "proposals" ? <Button disabled={pending} onClick={revise}>Revise as new draft</Button> : null}
      <Link className="rounded-xl border px-4 py-2 text-sm font-semibold" href="/marketing">Marketing overview</Link>
    </div>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}
