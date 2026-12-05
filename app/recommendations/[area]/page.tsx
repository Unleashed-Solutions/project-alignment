import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, Pill, Section } from "@/components/platform/ui";
import { RECOMMENDATION_AREAS } from "@/lib/workspace-structures";

export default async function RecommendationAreaPage({ params }: { params: Promise<{ area: string }> }) {
  const { area: key } = await params;
  const area = RECOMMENDATION_AREAS.find((entry) => entry.key === key);
  if (!area) notFound();
  return (
    <div className="space-y-6">
      <Link href="/recommendations" className="text-sm font-semibold underline">Recommendations overview</Link>
      <header className="rounded-2xl bg-navy p-6 text-white">
        <h1 className="text-3xl font-black text-white">{area.title}</h1>
        <p className="mt-3 text-sm text-white/75">{area.description}</p>
      </header>
      <Section title="Planned information structure" description="These fields are the proposed page structure, not recorded recommendations or generated results.">
        <Pill>Planned / not connected</Pill>
        <div className="mt-4 grid gap-3 md:grid-cols-2">{area.fields.map((field) => <div key={field} className="rounded-xl border bg-ice p-4 text-sm font-semibold">{field}<p className="mt-1 text-xs font-normal text-muted-foreground">Future recorded field - no value supplied.</p></div>)}</div>
      </Section>
      <EmptyState>No engine or automated workflow is connected. Use the existing operational pages for current evidence and records.</EmptyState>
      <Link href={area.link} className="inline-flex rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white">{area.linkLabel}</Link>
    </div>
  );
}
