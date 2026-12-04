export interface HeroBreakdownItem {
  clientId: string;
  label: string;
  count: number;
}

/**
 * Small clickable "top contributors" list shown under a Home page hero
 * stat tile (e.g. Assets tracked / Flagged Items) - lets the CEO see which
 * clients make up that total and jump straight into one without using the
 * client switcher first.
 */
export function HeroStatBreakdown({ items, suffix }: { items: HeroBreakdownItem[]; suffix?: string }) {
  const top = items.filter((i) => i.count > 0).slice(0, 4);
  if (top.length === 0) return null;

  return (
    <div className="mt-1.5 space-y-0.5 border-t pt-1.5">
      {top.map((i) => (
        <div
          key={i.clientId}
          className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
        >
          <span className="truncate">{i.label}</span>
          <span className="font-medium tabular-nums shrink-0">
            {i.count}
            {suffix ?? ""}
          </span>
        </div>
      ))}
    </div>
  );
}
