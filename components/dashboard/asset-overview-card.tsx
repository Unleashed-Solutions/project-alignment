import Link from "next/link";
import {
  Server,
  Network,
  Laptop,
  AppWindow,
  ShieldCheck,
  ArrowRightLeft,
  type LucideIcon,
} from "lucide-react";
import type { AssetCategorySlug } from "@/lib/asset-config";

interface CategoryCount {
  slug: AssetCategorySlug;
  label: string;
  total: number;
}

const ICONS: Record<AssetCategorySlug, LucideIcon> = {
  "data-infra": Server,
  network: Network,
  "client-compute": Laptop,
  software: AppWindow,
  cyber: ShieldCheck,
  migration: ArrowRightLeft,
};

/** High-level "how big is this estate" widget — total asset counts per category, at a glance. */
export function AssetOverviewCard({ categories }: { categories: CategoryCount[] }) {
  const grandTotal = categories.reduce((sum, c) => sum + c.total, 0);

  return (
    <div className="section-card p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Asset overview</h2>
          <p className="mt-1 text-xs text-muted-foreground">A quick snapshot of the estate composition by category.</p>
        </div>
        <span className="rounded-full border border-border/70 bg-background/70 px-3 py-1 text-xs text-muted-foreground">
          {grandTotal} assets tracked
        </span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {categories.map((c) => {
          const Icon = ICONS[c.slug];
          return (
            <Link
              key={c.slug}
              href={`/assets/${c.slug}`}
              className="rounded-2xl border border-border/70 bg-background/75 p-4 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:bg-accent/55"
            >
              <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/15 bg-primary/8 text-primary">
                <Icon className="size-5 text-primary" />
              </span>
              <span className="mt-3 block text-2xl font-semibold tabular-nums">{c.total}</span>
              <span className="mt-1 block text-xs leading-tight text-muted-foreground">{c.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
