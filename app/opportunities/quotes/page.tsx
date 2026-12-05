import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { getPlatformScope } from "@/lib/platform-scope";
import { getPipeline } from "@/lib/pipeline";
export default async function QuotesPage() {
  const scope = await getPlatformScope(), rows = await getPipeline(scope.clientIds);
  return <div className="space-y-6"><PageHeader title="Opportunity quote builder" eyebrow="Opportunity management" accent="pink" description="Manual cost and sell lines, separate monthly / upfront totals, GP and explicit contract terms. Drafts do not override estimates; explicitly applied official snapshots do." /><Section title="Select opportunity">{rows.length ? <div className="space-y-3">{rows.map((p) => <Link href={`/opportunities/quotes/${p.id}`} className="block rounded border p-3 text-sm font-semibold" key={p.id}>{p.name} · {p.clientName} · {p.stage} · {p.commercialSource === "OFFICIAL" ? "Official figures applied" : p.commercialSource === "PREDICTION" ? "Predicted figures" : "Legacy figures / no official quote"}</Link>)}</div> : <p>No Client opportunities in the current scope.</p>}<Link className="mt-4 inline-block underline" href="/pipeline">Open opportunity pipeline</Link></Section></div>;
}
