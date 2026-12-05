"use client";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Section } from "@/components/platform/ui";
import { LeadPredictionFields } from "@/components/workspace/commercial-fields";
import { penceInput, predictionFromForm } from "@/lib/commercial";
import type { SavedLeadReview } from "@/lib/lead-finder";
import { postWorkflow } from "@/components/workspace/workflow-request";
export function LeadCommercialEditor({ lead, clients }: { lead: SavedLeadReview; clients: { id: string; name: string }[] }) {
  const router = useRouter();
  const [revision, setRevision] = useState(lead.commercialRevision ?? 1);
  const [clientId, setClient] = useState("");
  const [name, setName] = useState(lead.title ? `${lead.organisationName} - ${lead.title}`.slice(0, 200) : lead.organisationName.slice(0, 200));
  const [pending, setPending] = useState(false), [error, setError] = useState(""), [feedback, setFeedback] = useState("");
  return <div className="space-y-5">{error && <p role="alert" className="rounded border border-red-400 p-3 text-sm">{error}</p>}{feedback && <p role="status" className="text-sm">{feedback}</p>}
    <Section title={lead.opportunityId ? "Retained lead baseline" : "Save predicted figures"} description="Explicit Save only. After conversion this baseline is read-only; official quotes change current figures, not the original prediction.">
      <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setPending(true); setError(""); try {
        const parsed = predictionFromForm(new FormData(e.currentTarget));
        const input = { offering: parsed.offering, termMonths: parsed.termMonths, monthlyCost: penceInput(parsed.monthlyCostPence), monthlySell: penceInput(parsed.monthlySellPence), upfrontCost: penceInput(parsed.upfrontCostPence), upfrontSell: penceInput(parsed.upfrontSellPence), taxNote: parsed.taxNote };
        const result = await postWorkflow("/api/commercial", { action: "lead-save", key: lead.recordKey, revision, prediction: input });
        const saved = result.lead;
        if (!saved || typeof saved !== "object" || !("commercialRevision" in saved) || typeof saved.commercialRevision !== "number") throw new Error("The saved lead response is invalid.");
        setRevision(saved.commercialRevision); setFeedback("Prediction saved. No opportunity or Client was created."); router.refresh();
      } catch (failure) { setError(failure instanceof Error ? failure.message : "Prediction save failed."); } finally { setPending(false); } }}>
        <LeadPredictionFields initial={lead.predictedCommercial ?? null} revision={revision} readOnly={!!lead.opportunityId} />
        {!lead.opportunityId && <Button type="submit" disabled={pending}>Save predicted figures</Button>}
      </form>
    </Section>
    <Section title="Convert to opportunity" description="Select an existing Client explicitly. This creates one linked opportunity; repeated conversion returns that same opportunity. No Client is created automatically, and the original prediction is retained.">
      {lead.opportunityId ? <Link href={`/opportunities/quotes/${lead.opportunityId}`} className="font-semibold underline">Open linked opportunity / quote builder</Link> : <form className="space-y-3" onSubmit={async (e) => { e.preventDefault(); setPending(true); setError(""); try {
        const result = await postWorkflow("/api/commercial", { action: "lead-convert", key: lead.recordKey, revision, clientId, name });
        if (typeof result.projectId !== "string") throw new Error("The converted opportunity response is invalid.");
        router.push(`/opportunities/quotes/${result.projectId}`);
      } catch (failure) { setError(failure instanceof Error ? failure.message : "Conversion failed."); } finally { setPending(false); } }}>
        <label className="block text-sm">Client<select aria-label="Conversion Client" required className="mt-1 h-10 w-full rounded border bg-background px-3" value={clientId} onChange={(e) => setClient(e.target.value)}><option value="">Select Client</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="block text-sm">Opportunity name<Input required maxLength={200} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <p className="text-xs text-muted-foreground">For a new prospect, create its Client record explicitly in Account management first. Save prediction edits before conversion; this action uses the saved baseline, not unsaved preview fields.</p>
        <Button type="submit" disabled={pending}>Convert saved lead to opportunity</Button><Link href="/clients/manage?add=1" className="ml-3 text-sm underline">Add a Client separately</Link>
      </form>}
    </Section>
  </div>;
}
