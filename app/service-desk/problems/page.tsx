import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { CreateProblem } from "@/components/workspace/service-desk-forms";
import { listServiceTickets, serviceDeskOptions } from "@/lib/service-desk.server";
import { notFound } from "next/navigation";

export default async function ProblemsPage({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const [{ client }, allOptions, allTickets] = await Promise.all([searchParams, serviceDeskOptions(), listServiceTickets()]);
  if (client && !allOptions.clients.some((c) => c.id === client)) notFound();
  const options = { ...allOptions, clients: allOptions.clients.filter((c) => !client || c.id === client), problems: allOptions.problems.filter((p) => !client || p.clientId === client) };
  const tickets = allTickets.filter((t) => !client || t.clientId === client);
  return <div className="space-y-6"><PageHeader eyebrow="Internal Service Desk" title="Problems" accent="purple" description="Group related tickets within one Client without destructive merges or resetting their response SLAs." actions={<Link href={`/service-desk${client ? `?client=${encodeURIComponent(client)}` : ""}`} className="underline">Ticket queue</Link>} />
    <CreateProblem options={options} tickets={tickets} />
    <Section title="Recorded Problems">{options.problems.length ? <div className="space-y-4">{options.problems.map((p) => <article key={p.id} className="rounded-xl border p-4"><h3 className="font-semibold">{p.title} · {p.clientLabel}</h3><p className="mt-2 whitespace-pre-wrap text-sm">{p.description}</p><div className="mt-3 flex flex-wrap gap-3">{tickets.filter((t) => t.problemId === p.id).map((t) => <Link key={t.id} href={`/service-desk/${t.id}`} className="text-sm underline">{t.subject} · {t.sla.state}</Link>)}</div>{!tickets.some((t) => t.problemId === p.id) && <p className="mt-2 text-sm">No currently linked tickets; previous link events remain on individual tickets.</p>}</article>)}</div> : <p className="text-sm">No Problems recorded.</p>}</Section>
  </div>;
}
