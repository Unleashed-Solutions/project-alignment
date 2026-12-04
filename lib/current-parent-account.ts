import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { canManageProfiles, getCurrentProfile, getVisibleClientIds } from "@/lib/current-profile";

export const CURRENT_PARENT_ACCOUNT_COOKIE = "currentParentAccountId";
const PARENT_ACCOUNT_ORDER = [
  "West Country School Trust",
  "ION",
  "TWAM",
  "David James",
  "Tall Oaks",
];

export async function getAvailableParentAccounts() {
  const profile = await getCurrentProfile();
  const visibleClientIds = await getVisibleClientIds(profile);
  const accounts = await prisma.parentAccount.findMany({
    where: canManageProfiles(profile)
      ? undefined
      : { clients: { some: { id: { in: visibleClientIds } } } },
    include: {
      clients: {
        where: { id: { in: visibleClientIds } },
        orderBy: { name: "asc" },
        select: { id: true, name: true, isParentRecord: true },
      },
    },
    orderBy: { name: "asc" },
  });
  return accounts.sort((left, right) => {
    const leftIndex = PARENT_ACCOUNT_ORDER.indexOf(left.name);
    const rightIndex = PARENT_ACCOUNT_ORDER.indexOf(right.name);
    if (leftIndex !== -1 || rightIndex !== -1) {
      return (leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex) -
        (rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex);
    }
    return left.name.localeCompare(right.name);
  });
}

export async function getCurrentParentAccount() {
  const available = await getAvailableParentAccounts();
  const cookieStore = await cookies();
  const selectedId = cookieStore.get(CURRENT_PARENT_ACCOUNT_COOKIE)?.value;
  return available.find((account) => account.id === selectedId) ?? available[0] ?? null;
}
