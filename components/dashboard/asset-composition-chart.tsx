"use client";

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { AssetCategorySlug } from "@/lib/asset-config";

interface CategoryCount {
  slug: AssetCategorySlug;
  label: string;
  total: number;
}

const CATEGORY_COLORS: Record<AssetCategorySlug, string> = {
  "data-infra": "#0F3F63",
  network: "#0EA5E9",
  "client-compute": "#059669",
  software: "#8B5CF6",
  cyber: "#F59E0B",
  migration: "#64748B",
};

/**
 * Donut chart showing how the client's audited estate is split across the
 * six asset categories, with the grand total in the middle - a quick "shape
 * of the estate" visual to sit alongside the category icon tiles.
 */
export function AssetCompositionChart({ categories }: { categories: CategoryCount[] }) {
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const data = categories.filter((c) => c.total > 0);

  if (total === 0) {
    return (
      <div className="flex h-full min-h-[220px] items-center justify-center text-sm text-muted-foreground">
        No assets imported yet.
      </div>
    );
  }

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={data}
            dataKey="total"
            nameKey="label"
            innerRadius="62%"
            outerRadius="90%"
            paddingAngle={2}
            strokeWidth={1}
          >
            {data.map((c) => (
              <Cell key={c.slug} fill={CATEGORY_COLORS[c.slug]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value, _name, entry) => [`${value} items`, entry?.payload?.label ?? ""]}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold tabular-nums">{total}</span>
        <span className="text-[11px] text-muted-foreground">total assets</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        {categories.map((c) => (
          <div key={c.slug} className="flex items-center gap-1.5 min-w-0">
            <span
              className="size-2 rounded-full shrink-0"
              style={{ backgroundColor: CATEGORY_COLORS[c.slug] }}
            />
            <span className="truncate text-muted-foreground">{c.label}</span>
            <span className="ml-auto font-medium tabular-nums shrink-0">{c.total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
