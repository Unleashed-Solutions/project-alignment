"use client";

import * as React from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { AccountSummary } from "@/lib/accounts";
import { HEALTH_STATUS } from "@/lib/platform-constants";
import { TextInput } from "@/components/platform/form-controls";
import { Pill, money } from "@/components/platform/ui";

function Bar({ value, total, className }: { value: number; total: number; className: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-ice">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${total ? Math.max(4, (value / total) * 100) : 0}%` }} />
    </div>
  );
}

export function ClientsGrid({ accounts }: { accounts: AccountSummary[] }) {
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<"name" | "pipeline" | "gaps" | "health">("pipeline");
  const rank = { CRITICAL: 0, WARNING: 1, HEALTHY: 2, UNKNOWN: 3 } as const;
  const rows = accounts
    .filter((a) => !q || `${a.name} ${a.parentName ?? ""} ${a.accountManager ?? ""} ${a.primaryContact?.name ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "pipeline"
          ? b.pipeline.openValue - a.pipeline.openValue
          : sort === "gaps"
            ? b.coverage.gaps.length - a.coverage.gaps.length
            : rank[a.visibility?.overall ?? "UNKNOWN"] - rank[b.visibility?.overall ?? "UNKNOWN"]
    );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-brand-slate" />
          <TextInput className="h-10 rounded-full bg-white pl-9" placeholder="Search clients, contacts, account managers…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1 rounded-full bg-white p-1 text-xs font-bold shadow-sm">
          {(
            [
              ["pipeline", "Biggest pipeline"],
              ["gaps", "Most gaps"],
              ["health", "Needs attention"],
              ["name", "A–Z"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" onClick={() => setSort(k)} className={`rounded-full px-3 py-1.5 transition ${sort === k ? "bg-navy text-white" : "text-brand-slate hover:text-navy"}`}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {rows.map((a) => {
          const health = a.visibility?.overall ?? "UNKNOWN";
          return (
            <Link
              key={a.id}
              href={`/clients/${a.id}`}
              className="group flex flex-col overflow-hidden rounded-3xl border bg-white shadow-[0_18px_50px_-38px_rgba(7,26,63,0.6)] transition hover:-translate-y-0.5 hover:border-brand-purple/40 hover:shadow-[0_24px_60px_-30px_rgba(123,54,238,0.45)]"
            >
              <div className="bg-navy px-5 py-4 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-lg font-black">{a.name}</p>
                    <p className="truncate text-xs text-white/60">
                      {a.parentName ?? "No parent"}
                      {a.accountManager ? ` · ${a.accountManager}` : ""}
                    </p>
                  </div>
                  <Pill tone={HEALTH_STATUS.tone(health)} className="bg-white">{HEALTH_STATUS.label(health)}</Pill>
                </div>
              </div>
              <div className="brand-stripe h-1" />
              <div className="grid grid-cols-3 divide-x border-b">
                <div className="px-4 py-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-brand-slate">Pipeline</p>
                  <p className="mt-1 text-lg font-black text-brand-purple tabular-nums">{money.format(a.pipeline.openValue)}</p>
                  <p className="text-[11px] text-brand-slate">{a.pipeline.openCount} open</p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-brand-slate">Flags</p>
                  <p className="mt-1 text-lg font-black text-brand-pink tabular-nums">{a.flaggedItems}</p>
                  <p className="text-[11px] text-brand-slate">from assessments</p>
                </div>
                <div className="px-4 py-3">
                  <p className="text-[10px] font-black uppercase tracking-widest text-brand-slate">Gaps</p>
                  <p className="mt-1 text-lg font-black text-amber-600 tabular-nums">{a.coverage.gaps.length}</p>
                  <p className="text-[11px] text-brand-slate">managed services</p>
                </div>
              </div>
              <div className="space-y-2.5 px-5 py-4 text-xs">
                <div>
                  <div className="mb-1 flex justify-between"><span className="font-bold">Fractional CTO</span><span className="text-brand-slate">{a.coverage.ctoDone}/{a.coverage.ctoTotal} complete</span></div>
                  <Bar value={a.coverage.ctoDone + a.coverage.ctoActive * 0.5} total={a.coverage.ctoTotal} className="bg-brand-cyan" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between"><span className="font-bold">Fractional CISO</span><span className="text-brand-slate">{a.coverage.cisoDone}/{a.coverage.cisoTotal} complete</span></div>
                  <Bar value={a.coverage.cisoDone + a.coverage.cisoActive * 0.5} total={a.coverage.cisoTotal} className="bg-brand-purple" />
                </div>
                <div>
                  <div className="mb-1 flex justify-between"><span className="font-bold">Managed IT</span><span className="text-brand-slate">{a.coverage.managedByUs}/{a.coverage.managedTotal} with Unleashed</span></div>
                  <Bar value={a.coverage.managedByUs} total={a.coverage.managedTotal} className="bg-brand-pink" />
                </div>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 border-t bg-ice/60 px-5 py-3 text-xs">
                <span className="truncate text-brand-slate">
                  {a.primaryContact ? <><span className="font-bold text-navy">{a.primaryContact.name}</span>{a.primaryContact.jobTitle ? ` · ${a.primaryContact.jobTitle}` : ""}</> : "No primary contact"}
                </span>
                <span className="shrink-0 font-black text-brand-purple transition group-hover:translate-x-0.5">Open →</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
