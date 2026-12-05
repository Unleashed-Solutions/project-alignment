"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";

/**
 * Generic clickable element used across the Home page's breakdown widgets
 * (asset/flagged tiles, category contributor lists, cost rankings, etc).
 * Clicking sets the active client (and optionally a specific site) cookie -
 * same mechanism as the sidebar client/site switcher - then navigates to
 * that client/site's own /dashboard, so the CEO can drill straight in from
 * any number on the Home overview instead of using the switcher first.
 */
export function ClientSiteLink({
  clientId,
  siteId = null,
  className,
  children,
}: {
  clientId: string;
  siteId?: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className={cn("text-left disabled:opacity-60 cursor-pointer", className)}
      onClick={() =>
        startTransition(async () => {
          await fetch("/api/current-client", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId, siteId }),
          });
          router.push("/dashboard");
        })
      }
    >
      {children}
    </button>
  );
}
