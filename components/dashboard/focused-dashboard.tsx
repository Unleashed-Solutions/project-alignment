import Link from "next/link";
import type React from "react";
import { ArrowRight } from "lucide-react";

export function FocusedDashboardShell({
  title,
  scopeName,
  description,
  actions,
  children,
}: {
  title: string;
  scopeName: string;
  description: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={scopeName} title={title} description={description} actions={actions} />
      {children}
    </div>
  );
}

/** Deck-style navy title band used at the top of every page. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  accent = "cyan",
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  accent?: "cyan" | "purple" | "pink";
}) {
  const accentText = accent === "purple" ? "text-[#b48cff]" : accent === "pink" ? "text-brand-pink" : "text-brand-cyan";
  return (
    <div className="relative overflow-hidden rounded-3xl bg-navy text-white shadow-[0_24px_60px_-40px_rgba(7,26,63,0.9)]">
      <div className="pointer-events-none absolute -right-16 -bottom-24 size-64 rounded-full bg-brand-purple" aria-hidden />
      <div className="pointer-events-none absolute right-28 -top-10 size-20 rounded-full bg-brand-pink" aria-hidden />
      <div className="relative flex flex-col gap-4 p-6 lg:flex-row lg:items-end lg:justify-between lg:p-8">
        <div className="max-w-4xl">
          <p className={`text-[11px] font-black uppercase tracking-[0.24em] ${accentText}`}>{eyebrow}</p>
          <h1 className="mt-2 text-white">{title}</h1>
          {description ? <p className="mt-3 text-sm leading-6 text-white/75">{description}</p> : null}
        </div>
        {actions ? <div className="relative shrink-0">{actions}</div> : null}
      </div>
      <div className="brand-stripe h-1" />
    </div>
  );
}

export function EmptyFocusedDashboard({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="max-w-md text-muted-foreground">{message}</p>
      <Link className="rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" href="/clients">
        Select a client
      </Link>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
  tone = "default",
}: {
  label: string;
  value: string | number;
  detail?: string;
  tone?: "default" | "good" | "warning" | "danger" | "info";
}) {
  const toneClass =
    tone === "danger"
      ? "text-brand-pink"
      : tone === "warning"
        ? "text-amber-600"
        : tone === "good"
          ? "text-brand-green"
          : tone === "info"
            ? "text-brand-purple"
            : "text-navy";
  const barClass =
    tone === "danger" ? "bg-brand-pink" : tone === "warning" ? "bg-amber-500" : tone === "good" ? "bg-brand-green" : tone === "info" ? "bg-brand-purple" : "bg-brand-cyan";
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-card p-4 pl-5">
      <span className={`absolute inset-y-0 left-0 w-1.5 ${barClass}`} aria-hidden />
      <p className="text-[11px] font-black uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className={`mt-2 text-3xl font-black tabular-nums ${toneClass}`}>{value}</p>
      {detail ? <p className="mt-1 text-xs text-muted-foreground">{detail}</p> : null}
    </div>
  );
}

export function DashboardLinkCard({
  href,
  title,
  description,
  meta,
}: {
  href: string;
  title: string;
  description: string;
  meta?: string;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
          {meta ? <p className="mt-3 text-xs font-medium text-primary">{meta}</p> : null}
        </div>
        <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
    </Link>
  );
}

export function InsightList({
  title,
  items,
  empty,
}: {
  title: string;
  items: Array<{ id: string; title: string; detail?: string | null; badge?: string | null }>;
  empty: string;
}) {
  return (
    <section className="rounded-2xl border bg-card">
      <div className="border-b px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
      </div>
      <div className="divide-y">
        {items.length > 0 ? (
          items.map((item) => (
            <div key={item.id} className="flex items-start justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.title}</p>
                {item.detail ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.detail}</p> : null}
              </div>
              {item.badge ? (
                <span className="shrink-0 rounded-full border px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {item.badge}
                </span>
              ) : null}
            </div>
          ))
        ) : (
          <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p>
        )}
      </div>
    </section>
  );
}
