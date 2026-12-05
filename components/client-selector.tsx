"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SearchableSelect } from "@/components/ui/searchable-select";

interface ClientOption {
  id: string;
  name: string;
}

export function ClientSelector({
  clients,
  currentClientId,
}: {
  clients: ClientOption[];
  currentClientId: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  async function handleChange(clientId: string | null) {
    if (!clientId) return;
    startTransition(async () => {
      await fetch("/api/current-client", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });
      router.refresh();
    });
  }

  if (clients.length === 0) {
    return <span className="text-sm text-muted-foreground">No clients yet</span>;
  }

  return (
    <SearchableSelect
      options={clients.map((client) => ({ value: client.id, label: client.name }))}
      value={currentClientId ?? null}
      onChange={handleChange}
      disabled={pending}
      placeholder="Select a client"
      searchPlaceholder="Search clients..."
      emptyLabel="No matching clients."
      className="w-[240px] border-border/70 bg-background/80 text-foreground shadow-sm hover:bg-accent/60"
      size="sm"
    />
  );
}
