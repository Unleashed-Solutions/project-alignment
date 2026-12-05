"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

/** Makes this client the "current client" so every module in the sidebar opens on it. */
export function SelectClient({ clientId, isCurrent }: { clientId: string; isCurrent: boolean }) {
  const router = useRouter();
  React.useEffect(() => {
    if (isCurrent) return;
    fetch("/api/current-client", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId }),
    }).then(() => router.refresh());
  }, [clientId, isCurrent, router]);
  return null;
}
