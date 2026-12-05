import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { ScopeEditor } from "@/components/workspace/scope-editor";
import { listScopes, scopeOptions } from "@/lib/scopes-of-work.server";
export default async function ScopesPage() {
  const [records, options] = await Promise.all([listScopes(), scopeOptions()]);
  return <div className="space-y-6"><PageHeader eyebrow="Marketing / pre-sales" title="Scope of Works" accent="pink" description="Shared manual scopes with planned tasks and an explicit, duplicate-safe project handover. No generated scopes or automatic sale-won changes." actions={<Link href="/marketing" className="underline">Marketing overview</Link>} />
    <Section title="Saved scopes">{records.length ? <div className="space-y-3">{records.map((s) => <div key={s.id} className="rounded border p-3 text-sm"><Link href={`/marketing/scopes/${s.id}`} className="font-semibold underline">{s.title}</Link><p>{s.clientLabel ?? "Not yet associated"} · {s.status} · {s.ownerLabel} · Updated {new Date(s.updatedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })}</p>{s.projectId && <Link href={`/projects/${s.projectId}`} className="underline">Handover project</Link>}</div>)}</div> : <p className="text-sm">No saved scopes. Add your own scope below; no examples or customer facts are seeded.</p>}</Section>
    <ScopeEditor options={options} />
  </div>;
}
