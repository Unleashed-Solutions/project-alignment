"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/** Makes this client the "current client" so every module in the sidebar opens on it. */
export function SelectClient({ clientId, isCurrent }: { clientId: string; isCurrent: boolean }) {
  const router = useRouter();
  React.useEffect(() => {
    if (isCurrent) return;
    fetch("/api/current-client", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId }),
    }).then((response) => { if (!response.ok) throw new Error("Client context could not be selected. Account details remain scoped to the Client in this page's URL."); router.refresh(); }).catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Client context selection failed."));
  }, [clientId, isCurrent, router]);
  return null;
}
