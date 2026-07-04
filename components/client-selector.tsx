"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
    <Select
      value={currentClientId ?? undefined}
      onValueChange={handleChange}
      disabled={pending}
    >
      <SelectTrigger className="w-[220px] border-white/25 bg-white/10 text-white hover:bg-white/15 [&_svg]:text-white/70" size="sm">
        <SelectValue placeholder="Select a client/site" />
      </SelectTrigger>
      <SelectContent>
        {clients.map((c) => (
          <SelectItem key={c.id} value={c.id}>
            {c.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
