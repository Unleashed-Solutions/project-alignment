import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { LeadCommercialEditor } from "@/components/workspace/lead-commercial-editor";
import { getCommercialLead } from "@/lib/commercial.server";
import { recentLeadReviews, requireLeadProfile } from "@/lib/lead-reviews.server";
import { getPlatformScope } from "@/lib/platform-scope";
import { prisma } from "@/lib/prisma";
import { WorkflowError } from "@/lib/workflow-input";
export default async function LeadCommercialPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const { key } = await searchParams;
  const [profile, scope] = await Promise.all([requireLeadProfile(), getPlatformScope()]);
  if (!key) {
    const leads = await recentLeadReviews(profile.id);
    return <div className="space-y-6"><PageHeader title="Saved lead commercial details" eyebrow="Opportunity management" accent="pink" description="Manually saved source reviews only, not automatically created API candidates. Add an offering and predictions, then explicitly convert to one opportunity." /><Section title="Select a saved lead">{leads.length ? <div className="space-y-3">{leads.map((lead) => <Link className="block rounded border p-3 text-sm font-semibold" key={lead.recordKey} href={`/lead-finder/commercial?key=${encodeURIComponent(lead.recordKey)}`}>{lead.organisationName} · {lead.sourceKind} · {lead.opportunityId ? "Converted / baseline retained" : "Not converted"}</Link>)}</div> : <p>No saved reviews. Save a manual review in Lead Finder first.</p>}<Link href="/lead-finder" className="mt-4 inline-block underline">Open Lead Finder</Link></Section></div>;
  }
  const lead = await getCommercialLead(key).catch((error: unknown) => { if (error instanceof WorkflowError && error.status === 404) notFound(); throw error; });
  const clients = await prisma.client.findMany({ where: { id: { in: scope.clientIds } }, select: { id: true, name: true, isParentRecord: true, parentAccount: { select: { name: true } } }, orderBy: { name: "asc" } });
  return <div className="space-y-6"><PageHeader title={lead.organisationName} eyebrow={`${lead.sourceKind} source review · Commercial lead`} accent="pink" description="Discovery source and service / offering type are separate. No paid AI, source connection or automatic Client creation." /><LeadCommercialEditor key={`${lead.recordKey}:${lead.opportunityId ?? "draft"}`} lead={lead} clients={clients.map((c) => ({ id: c.id, name: c.isParentRecord ? c.parentAccount?.name ?? c.name : c.name }))} /></div>;
}
