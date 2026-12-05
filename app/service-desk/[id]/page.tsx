import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Pill, Section } from "@/components/platform/ui";
import { TicketActions } from "@/components/workspace/service-desk-forms";
import { getServiceTicket, serviceDeskOptions } from "@/lib/service-desk.server";
import { WorkflowError } from "@/lib/workflow-input";
import { ticketRoute, ticketRouteLabel } from "@/lib/service-desk";

function when(value: string | null) { return value ? new Date(value).toLocaleString("en-GB", { timeZone: "Europe/London" }) : "Not recorded"; }
export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await getServiceTicket(id).catch((error: unknown) => { if (error instanceof WorkflowError && error.status === 404) notFound(); throw error; });
  const options = await serviceDeskOptions();
  const t = record.ticket;
  return <div className="space-y-6">
    <PageHeader eyebrow={t.clientLabel} title={t.subject} accent="cyan" description={`Ticket ${t.id} · ${t.status.replaceAll("_", " ")} · ${ticketRouteLabel(ticketRoute(t))} · ${t.engineerLabel ?? "Unassigned engineer"}`} actions={<Link href={`/service-desk?client=${encodeURIComponent(t.clientId)}`} className="underline">Client ticket queue</Link>} />
    <Section title="Ticket details"><p className="whitespace-pre-wrap text-sm">{t.description}</p><p className="mt-3 text-sm">Contact: {t.contactName ?? "Not recorded"} · {t.contactEmail ?? "No email recorded"}. No email is sent by this app.</p></Section>
    <Section title="First-response SLA"><Pill>{t.sla.state}</Pill><div className="mt-3 grid gap-2 text-sm sm:grid-cols-2"><p>First triage: {when(t.triagedAt)}</p><p>Due: {when(t.sla.dueAt)}</p><p>First human contact: {when(t.firstResponseAt)}</p><p>Counted time: {t.sla.elapsedMinutes === null ? "Unknown / not started" : `${t.sla.elapsedMinutes.toFixed(2)} business minutes`}</p><p>Remaining: {t.sla.remainingMinutes === null ? "Unknown / not started" : `${Math.ceil(t.sla.remainingMinutes)} business minutes`}</p><p>Breach history: {when(t.sla.breachedAt)}</p></div>{t.sla.error && <p role="alert" className="mt-3 text-red-600">{t.sla.error}</p>}<p className="mt-3 text-xs text-muted-foreground">Server-calculated at {when(t.calculatedAt)} London time. Refresh to update. P4 is 24 business hours, not one workday.</p></Section>
    <TicketActions ticket={t} options={options} />
    <Section title="Event history" description="Author is presentation attribution, not authenticated identity. Server timestamps; manual communication records never claim an app-sent email."><div className="space-y-3">{record.events.map((e) => <div key={e.id} className="rounded-lg border p-3 text-sm"><p className="font-semibold">{e.type.replaceAll("_", " ")} · {e.actor} · {when(e.createdAt)}</p><p className="mt-1 whitespace-pre-wrap">{e.text}</p></div>)}</div></Section>
  </div>;
}
