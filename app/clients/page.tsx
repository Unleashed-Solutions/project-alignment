import { UserPlus } from "lucide-react";
import Link from "next/link";
import { MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { ClientsGrid } from "@/components/platform/clients-grid";
import { money } from "@/components/platform/ui";
import { getAccountSummaries } from "@/lib/accounts";
import { getPlatformScope } from "@/lib/platform-scope";

export default async function ClientsPage() {
  const scope = await getPlatformScope();
  const { accounts } = await getAccountSummaries(scope.clientIds);
  const totals = accounts.reduce(
    (t, a) => ({
      open: t.open + a.pipeline.openValue,
      weighted: t.weighted + a.pipeline.weighted,
      unknown: t.unknown + a.pipeline.unknownCount,
      gaps: t.gaps + a.coverage.gaps.length,
      flagged: t.flagged + a.flaggedItems,
      attention: t.attention + (a.visibility && ["CRITICAL", "WARNING"].includes(a.visibility.overall) ? 1 : 0),
    }),
    { open: 0, weighted: 0, unknown: 0, gaps: 0, flagged: 0, attention: 0 }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clients"
        title="Your accounts"
        description="Every client at a glance: open pipeline, assessment flags, service gaps and live health. Open a client to work on everything for that account in one place."
        actions={
          <Link href="/clients/manage?add=1" className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-cyan px-5 text-sm font-black text-navy transition hover:bg-white">
            <UserPlus className="size-4" /> Add client
          </Link>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Accounts" value={accounts.length} />
        <MetricCard label="Open pipeline (year one)" value={money.format(totals.open)} detail={`${money.format(totals.weighted)} weighted · ${totals.unknown} unknown excluded`} tone="info" />
        <MetricCard label="Assessment flags" value={totals.flagged} detail="items flagged across inventories" tone="danger" />
        <MetricCard label="Service gaps" value={totals.gaps} detail="managed services not with Unleashed" tone="warning" />
        <MetricCard label="Need attention" value={totals.attention} detail="security, backup or service health" tone="danger" />
      </div>
      <ClientsGrid accounts={accounts} />
    </div>
  );
}
