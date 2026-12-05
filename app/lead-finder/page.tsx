import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { LeadFinder } from "@/components/lead-finder/lead-finder";
import { companiesHouseConfigured } from "@/lib/integrations/companies-house/client";
import { getCurrentProfile } from "@/lib/current-profile";
import { recentLeadReviews } from "@/lib/lead-reviews.server";
import { londonDate } from "@/lib/lead-finder";

export const dynamic = "force-dynamic";

export default async function LeadFinderPage() {
  const profile = await getCurrentProfile();
  const reviews = profile ? await recentLeadReviews(profile.id) : [];
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Lead Finder"
        accent="cyan"
        description="Review new organisations, leadership signals and public tenders. Free sources only; no scraping, automatic outreach or client creation."
      />
      <LeadFinder
        configured={companiesHouseConfigured()}
        profileAvailable={!!profile}
        initialReviews={reviews}
        today={londonDate()}
      />
    </div>
  );
}
