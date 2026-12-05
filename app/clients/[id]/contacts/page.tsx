import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { ContactsPanel } from "@/components/platform/client-panels";
import { SelectClient } from "@/components/platform/select-client";
import { Section } from "@/components/platform/ui";
import { getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { prisma } from "@/lib/prisma";
export default async function ClientContactsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, scope = await getSectionDashboardScope(id);
  const client = scope.clients.find((c) => c.id === id);
  if (!client) notFound();
  const contacts = await prisma.contact.findMany({ where: { clientId: { in: scope.clientIds } }, orderBy: [{ isPrimary: "desc" }, { lastName: "asc" }] });
  return <div className="space-y-6"><SelectClient clientId={id} isCurrent={scope.currentClientId === id} /><PageHeader title={`${client.name} contacts`} eyebrow="Account management" accent="cyan" description="Only contacts for the Client in this page's URL. This is a dedicated contact page, not the services area of the general account overview." /><Section title={`Client contacts (${contacts.length})`}><ContactsPanel clientId={id} contacts={contacts.map((c) => ({ id: c.id, clientId: c.clientId, clientName: client.name, firstName: c.firstName, lastName: c.lastName, email: c.email, phone: c.phone, jobTitle: c.jobTitle, isPrimary: c.isPrimary, marketingOptIn: c.marketingOptIn, notes: c.notes }))} /></Section><Link className="underline" href={`/account-management?client=${id}`}>Account management dashboard</Link></div>;
}
