import Link from "next/link";
import type { InventoryBreakdownGroup } from "@/lib/inventory-breakdown";

export function InventoryBreakdownCard({ groups }: { groups: InventoryBreakdownGroup[] }) {
  return (
    <div className="section-card p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Inventory breakdown</h2>
          <p className="mt-1 text-xs text-muted-foreground">Counts by the key asset subtypes used for audit reporting.</p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {groups.map((group) => (
          <div key={group.title} className="rounded-2xl border border-border/70 bg-background/70 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium">{group.title}</h3>
              <Link href={group.href} className="text-xs font-medium text-primary hover:underline">
                Open
              </Link>
            </div>
            <div className="space-y-2">
              {group.items.map((item) => (
                <div key={item.label} className="space-y-1 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-muted-foreground">{item.label}</span>
                    <span className="rounded-full border border-border/70 bg-card px-2 py-0.5 text-xs font-semibold tabular-nums">
                      {item.count}
                    </span>
                  </div>
                  {item.note && <p className="text-[11px] leading-snug text-sky-700 dark:text-sky-300">{item.note}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
