import Link from "next/link";
import { EmptyFocusedDashboard, MetricCard, PageHeader } from "@/components/dashboard/focused-dashboard";
import { ConsolidationBoard } from "@/components/platform/consolidation-board";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { MICROSOFT_PROJECTS } from "@/lib/microsoft-project";
import { getConsolidationBoard } from "@/lib/product-consolidation";

export default async function ProductConsolidationPage() {
  const client = await getCurrentClient();
  if (!client) {
    return <EmptyFocusedDashboard title="Product Consolidation" message="Open a client to place their cyber controls into Microsoft or Acronis." />;
  }
  const site = await getCurrentSite(client.id);
  const controls = await getConsolidationBoard(client.id, site?.id ?? null);
  const count = (p: string) => controls.filter((c) => c.placement === p).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`${site ? `${client.name} · ${site.name}` : client.name} · Product Consolidation`}
        title="Microsoft & Acronis"
        accent="pink"
        description="Every cyber control from the client's IT audit. Drag each one into the product that will deliver it. The Microsoft and Acronis reports follow this board."
        actions={
          <div className="flex gap-2">
            <Link href="/project-microsoft" className="rounded-full border border-white/25 px-4 py-2 text-xs font-black text-white hover:bg-white hover:text-navy">Microsoft report view</Link>
            <Link href="/project-acronis" className="rounded-full border border-white/25 px-4 py-2 text-xs font-black text-white hover:bg-white hover:text-navy">Acronis report view</Link>
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-4">
        <MetricCard label="Cyber controls" value={controls.length} detail="from the IT audit" />
        <MetricCard label="Microsoft" value={count("MICROSOFT")} tone="info" />
        <MetricCard label="Acronis" value={count("ACRONIS")} tone="danger" />
        <MetricCard label="Not assigned" value={count("NONE")} tone="warning" />
      </div>
      {controls.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-white p-8 text-center text-sm text-brand-slate">
          No cyber controls recorded yet. Add them in <Link href="/assets/cyber" className="font-bold text-brand-purple underline">Client Inventory → Cyber controls</Link>.
        </p>
      ) : (
        <ConsolidationBoard controls={controls} workstreams={MICROSOFT_PROJECTS.map((p) => ({ key: p.key, title: p.title }))} />
      )}
    </div>
  );
}
