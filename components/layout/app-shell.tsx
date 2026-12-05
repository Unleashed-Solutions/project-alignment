import { ShellFrame } from "@/components/layout/shell-frame";
import { getCurrentClient } from "@/lib/current-client";
import { getAvailableParentAccounts, getCurrentParentAccount } from "@/lib/current-parent-account";
import { canManageProfiles, getCurrentProfile } from "@/lib/current-profile";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const [currentProfile, parentAccounts, currentParent, currentClient] = await Promise.all([
    getCurrentProfile(),
    getAvailableParentAccounts(),
    getCurrentParentAccount(),
    getCurrentClient(),
  ]);
  const isCeo = canManageProfiles(currentProfile);

  return (
    <ShellFrame
      parentAccounts={parentAccounts.map((parent) => ({
        id: parent.id,
        name: parent.name,
        isMultiSite: parent.isMultiSite,
        children: parent.clients,
      }))}
      currentParentId={currentClient?.parentAccountId ?? currentParent?.id ?? null}
      currentChildId={currentClient?.id ?? null}
      isCeo={isCeo}
      currentClient={currentClient ? { id: currentClient.id, name: currentClient.name } : null}
    >
      {children}
    </ShellFrame>
  );
}
