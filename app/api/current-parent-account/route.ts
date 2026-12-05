import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ALL_CLIENTS_COOKIE_VALUE,
  CURRENT_CLIENT_COOKIE,
  CURRENT_SITE_COOKIE,
} from "@/lib/current-client";
import { CURRENT_PARENT_ACCOUNT_COOKIE, getAvailableParentAccounts } from "@/lib/current-parent-account";

export async function POST(request: Request) {
  const { parentAccountId, clearChild = true } = await request.json();
  const available = await getAvailableParentAccounts();
  const selectedParent = available.find((account) => account.id === parentAccountId);
  if (!selectedParent) {
    return NextResponse.json({ error: "Parent is not available" }, { status: 403 });
  }

  const cookieStore = await cookies();
  cookieStore.set(CURRENT_PARENT_ACCOUNT_COOKIE, parentAccountId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  if (clearChild) {
    const clientId = selectedParent.isMultiSite
      ? ALL_CLIENTS_COOKIE_VALUE
      : selectedParent.clients[0]?.id ?? ALL_CLIENTS_COOKIE_VALUE;
    cookieStore.set(CURRENT_CLIENT_COOKIE, clientId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
    cookieStore.delete(CURRENT_SITE_COOKIE);
  }
  return NextResponse.json({ ok: true });
}
