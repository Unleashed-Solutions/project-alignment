import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { getBrilliantBasics } from "@/lib/flagged-items";
import { getCyberEssentialsReadiness } from "@/lib/cyber-essentials-readiness";
import { CyberEssentialsReadiness } from "@/components/assessments/cyber-essentials-readiness";

export default async function CyberEssentialsReadinessPage() {
  const client = await getCurrentClient();

  if (!client) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">Cyber Essentials Readiness</h1>
        <p className="max-w-md text-muted-foreground">Select or create a client/site to review Cyber Essentials readiness.</p>
        <Button render={<Link href="/clients" />}>Go to Clients</Button>
      </div>
    );
  }

  const site = client.isMultiSite ? await getCurrentSite(client.id) : null;
  if (client.isMultiSite && !site) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <h1 className="text-2xl font-semibold">Cyber Essentials Readiness</h1>
        <p className="max-w-md text-muted-foreground">
          Choose a site first so mapped VCTO questionnaire gaps are scoped correctly.
        </p>
        <Button render={<Link href="/dashboard" />}>Back to dashboard</Button>
      </div>
    );
  }

  const siteId = site?.id ?? null;
  const scopeId = site?.id ?? client.id;
  const scopeName = site ? `${client.name} - ${site.name}` : client.name;
  const basics = await getBrilliantBasics(client.id, siteId);
  const readiness = await getCyberEssentialsReadiness(client.id, siteId, scopeId, scopeName, basics);

  return <CyberEssentialsReadiness readiness={readiness} />;
}
