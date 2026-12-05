import Link from "next/link";
import type React from "react";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/platform-constants";

export const money = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export function formatDate(value: Date | string | null | undefined, withTime = false) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-border bg-ice text-brand-slate",
  info: "border-brand-cyan/40 bg-brand-cyan/12 text-[#0784a0]",
  good: "border-brand-green/35 bg-brand-green/10 text-brand-green",
  warning: "border-amber-500/40 bg-amber-400/15 text-amber-700",
  danger: "border-brand-pink/40 bg-brand-pink/10 text-[#d1087c]",
  accent: "border-brand-purple/35 bg-brand-purple/10 text-brand-purple",
};

export function Pill({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold", TONE_CLASS[tone], className)}>
      {children}
    </span>
  );
}

export function Section({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {description ? <p className="mt-0.5 text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">{children}</p>;
}

export function ClientLink({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/accounts/${id}`} className="font-medium hover:text-primary hover:underline">
      {name}
    </Link>
  );
}

export function DemoBadge() {
  return <Pill tone="warning" className="border-amber-400 bg-amber-300 text-navy">Demo data</Pill>;
}
