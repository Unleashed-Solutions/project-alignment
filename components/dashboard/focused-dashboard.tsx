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
      <div className="rounded-3xl border bg-[linear-gradient(135deg,rgba(14,165,233,0.12),rgba(255,255,255,0.88)_55%,rgba(148,163,184,0.12))] p-6 shadow-[0_24px_70px_-50px_rgba(15,23,42,0.55)] dark:bg-[linear-gradient(135deg,rgba(15,23,42,0.94),rgba(14,165,233,0.18))]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">{scopeName}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 max-w-4xl text-sm leading-6 text-muted-foreground">{description}</p>
          </div>
          {actions ? <div className="shrink-0">{actions}</div> : null}
        </div>
      </div>
      {children}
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
      ? "text-red-600 dark:text-red-400"
      : tone === "warning"
        ? "text-amber-600 dark:text-amber-400"
        : tone === "good"
          ? "text-emerald-600 dark:text-emerald-400"
          : tone === "info"
            ? "text-sky-600 dark:text-sky-400"
            : "text-foreground";
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</p>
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
