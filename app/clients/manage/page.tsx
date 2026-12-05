import { prisma } from "@/lib/prisma";
import { ClientsManager } from "@/components/clients/clients-manager";
import { getCurrentProfile } from "@/lib/current-profile";
import { getAvailableParentAccounts } from "@/lib/current-parent-account";

export default async function ClientsPage() {
  const currentProfile = await getCurrentProfile();
  const isCeo = currentProfile?.role === "CEO";
  const [clients, profiles, parentAccounts] = await Promise.all([
    prisma.client.findMany({
      where: {
        isParentRecord: false,
        ...(currentProfile?.role === "ACCOUNT_MANAGER" ? { accountManagerId: currentProfile.id } : {}),
      },
      orderBy: { name: "asc" },
      include: {
        accountManager: { select: { id: true, name: true } },
        parentAccount: { select: { id: true, name: true } },
        sites: { orderBy: { name: "asc" } },
      },
    }),
    isCeo
      ? prisma.userProfile.findMany({
          where: { role: "ACCOUNT_MANAGER" },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
    getAvailableParentAccounts(),
  ]);
  const serialized = clients.map((c) => ({
    id: c.id,
    name: c.name,
    contact: c.contact,
    contactEmail: c.contactEmail,
    contactPhone: c.contactPhone,
    address: c.address,
    userCount: c.userCount,
    mailboxCount: c.mailboxCount,
    totalLocalDataTb: c.totalLocalDataTb,
    auditor: c.auditor,
    auditDate: c.auditDate ? c.auditDate.toISOString() : null,
    notes: c.notes,
    isMultiSite: c.isMultiSite,
    accountManagerId: c.accountManagerId,
    accountManagerName: c.accountManager?.name ?? null,
    parentAccountId: c.parentAccountId,
    parentAccountName: c.parentAccount?.name ?? null,
    sites: c.sites.map((s) => ({
      id: s.id,
      name: s.name,
      address: s.address,
      contact: s.contact,
      totalLocalDataTb: s.totalLocalDataTb,
      auditor: s.auditor,
      auditDate: s.auditDate ? s.auditDate.toISOString() : null,
      notes: s.notes,
    })),
  }));

  return (
    <ClientsManager
      clients={serialized}
      canAssignAccountManager={isCeo}
      canDeleteClients={isCeo}
      currentProfileName={currentProfile?.name ?? null}
      accountManagers={profiles.map((profile) => ({ id: profile.id, name: profile.name }))}
      parentAccounts={parentAccounts}
    />
  );
}
