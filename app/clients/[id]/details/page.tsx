import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { SelectClient } from "@/components/platform/select-client";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { prisma } from "@/lib/prisma";
export default async function ClientDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, scope = await getSectionDashboardScope(id);
  const client = await prisma.client.findFirst({ where: { id, AND: { id: { in: scope.clientIds } } }, include: { parentAccount: { select: { name: true } }, accountManager: { select: { name: true } }, contacts: { orderBy: [{ isPrimary: "desc" }, { lastName: "asc" }] } } });
  if (!client) notFound();
  const label = scope.clients.find((c) => c.id === id)!.name;
  return <div className="space-y-6"><SelectClient clientId={id} isCurrent={scope.currentClientId === id} /><PageHeader title={`${label} account details`} eyebrow="Account management" accent="cyan" description="Details, address and contact references for this selected Client only." /><Section title="Details / address"><dl className="grid gap-4 sm:grid-cols-2">{[["Client", label], ["Parent", client.parentAccount?.name ?? "Not linked"], ["Address", client.address ?? "Not recorded"], ["Account manager", client.accountManager?.name ?? "Unassigned"], ["Users", client.userCount?.toString() ?? "Unknown"]].map(([k,v]) => <div key={k}><dt className="text-xs text-muted-foreground">{k}</dt><dd className="whitespace-pre-line font-semibold">{v}</dd></div>)}</dl></Section><Section title={`Contact references (${client.contacts.length})`}>{client.contacts.length ? <div className="space-y-3">{client.contacts.map((c) => <div key={c.id} className="rounded border p-3 text-sm"><p className="font-semibold">{c.firstName} {c.lastName}{c.isPrimary ? " · Primary" : ""}</p><p>{c.jobTitle ?? "Role not recorded"}</p><p>{c.email ?? "Email not recorded"} · {c.phone ?? "Phone not recorded"}</p></div>)}</div> : <p>No contacts recorded for this Client.</p>}<Link className="mt-3 inline-block underline" href={`/clients/${id}/contacts`}>Open this Client&apos;s contacts / edit forms</Link></Section><Link className="underline" href={`/account-management?client=${id}`}>Account management dashboard</Link></div>;
}
