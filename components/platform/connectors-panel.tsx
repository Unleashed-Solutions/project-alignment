"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { runVendorSync, saveConnection } from "@/app/actions/platform";
import { TextInput, useAction } from "@/components/platform/form-controls";
import { Pill, formatDate } from "@/components/platform/ui";
import type { VendorKey } from "@/lib/integrations/types";

type Vendor = {
  vendor: VendorKey;
  label: string;
  description: string;
  externalIdLabel: string;
  docsHint: string;
  requiredSettings: string[];
  missing: string[];
};

type Connection = { vendor: string; clientId: string; externalId: string | null; lastSyncAt: string | null; lastSyncStatus: string | null };

export function ConnectorsPanel({ vendors, clients, connections }: { vendors: Vendor[]; clients: { id: string; name: string }[]; connections: Connection[] }) {
  const { call, pending } = useAction();
  const router = useRouter();
  const [syncing, setSyncing] = React.useState<string | null>(null);

  async function sync(vendor: VendorKey) {
    setSyncing(vendor);
    const result = await runVendorSync(vendor);
    setSyncing(null);
    if ("error" in result) return toast.error(result.error);
    if (!result.configured) return toast.warning(`Not connected yet — add these settings: ${result.missing.join(", ")}`);
    if (result.errors.length) toast.error(`${result.succeeded}/${result.attempted} synced. ${result.errors[0]}`);
    else toast.success(`${result.succeeded} client${result.succeeded === 1 ? "" : "s"} synced`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {vendors.map((v) => {
        const configured = v.missing.length === 0;
        return (
          <section key={v.vendor} className="rounded-2xl border bg-card">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold">{v.label}</h2>
                  {configured ? <Pill tone="good">API connected</Pill> : <Pill tone="warning">Needs API settings</Pill>}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{v.description}</p>
                <p className="mt-2 text-xs">
                  <span className="text-muted-foreground">Server settings: </span>
                  {v.requiredSettings.map((s) => (
                    <code key={s} className={`mr-1.5 rounded px-1 py-0.5 text-[11px] ${v.missing.includes(s) ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}>{s}</code>
                  ))}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{v.docsHint}</p>
              </div>
              <Button variant="outline" size="sm" disabled={syncing !== null} onClick={() => sync(v.vendor)}>
                <RefreshCw className={`size-3.5 ${syncing === v.vendor ? "animate-spin" : ""}`} /> Sync now
              </Button>
            </div>
            <div className="divide-y">
              {clients.map((c) => {
                const conn = connections.find((x) => x.vendor === v.vendor && x.clientId === c.id);
                return (
                  <form
                    key={c.id}
                    className="grid gap-2 px-4 py-2 md:grid-cols-[220px_1fr_auto_220px] md:items-center"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      call(() => saveConnection(fd), "Saved");
                    }}
                  >
                    <input type="hidden" name="vendor" value={v.vendor} />
                    <input type="hidden" name="clientId" value={c.id} />
                    <span className="text-sm font-medium">{c.name}</span>
                    <TextInput name="externalId" placeholder={v.externalIdLabel} defaultValue={conn?.externalId ?? ""} />
                    <Button type="submit" size="sm" variant="ghost" disabled={pending}>Save</Button>
                    <span className="truncate text-xs text-muted-foreground">
                      {conn?.lastSyncAt ? `Last sync ${formatDate(conn.lastSyncAt, true)} · ${conn.lastSyncStatus}` : conn?.externalId ? "Not synced yet" : "Not linked"}
                    </span>
                  </form>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
