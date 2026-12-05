import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Pill, Section } from "@/components/platform/ui";
import { getPlatformScope } from "@/lib/platform-scope";
export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const [{ client }, scope] = await Promise.all([searchParams, getPlatformScope()]);
  if (client && !scope.clientIds.includes(client)) notFound();
  return <div className="space-y-6"><PageHeader title="Alerts" eyebrow="Service Desk" accent="cyan" description="Planned Acronis, Microsoft Defender and CyberSmart alert feeds. No external connections or live alert intake are enabled." /><div className="grid gap-4 lg:grid-cols-3">{["Acronis", "Microsoft Defender", "CyberSmart"].map((vendor) => <Section key={vendor} title={vendor}><Pill>Pending / not connected</Pill><p className="mt-3 text-sm">No live feed. Existing summary scores or demo snapshots are not individual operational alerts.</p></Section>)}</div><Section title="Alert queue" description={client ? "Current Client filter retained. No connected alert records are available." : "All permitted Clients. No connected alert records are available."}><p className="text-sm">No live alerts available. Future records need the actual Client, vendor event reference, severity, event time and source provenance. No alerts or tickets have been invented or automatically generated.</p><Link href="/marketing#connections" className="mt-4 inline-block font-semibold underline">Pending connections / knowledge sources</Link></Section></div>;
}
