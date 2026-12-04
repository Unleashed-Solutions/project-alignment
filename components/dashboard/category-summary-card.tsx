import Link from "next/link";
import { cn } from "@/lib/utils";

interface Props {
  label: string;
  total: number;
  flagged: number;
  href?: string;
  countLabel?: string;
  footerLabel?: string;
}

function trafficLight(total: number, flagged: number): { color: string; text: string } {
  if (total === 0) return { color: "bg-muted", text: "No data" };
  const ratio = flagged / total;
  if (flagged === 0) return { color: "bg-green-500", text: "Healthy" };
  if (ratio < 0.34) return { color: "bg-yellow-500", text: "Needs attention" };
  return { color: "bg-red-500", text: "At risk" };
}

export function CategorySummaryCard({ label, total, flagged, href, countLabel = "flagged", footerLabel }: Props) {
  const { color, text } = trafficLight(total, flagged);
  const pct = total > 0 ? Math.round((flagged / total) * 100) : 0;

  const card = (
    <div className="section-card flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold">{label}</span>
        <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground">
          <span className={cn("size-2.5 rounded-full shrink-0", color)} title={text} />
          {text}
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-semibold tabular-nums">{flagged}</span>
        <span className="text-sm text-muted-foreground">/ {total} {countLabel}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", color)}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground">{footerLabel ?? `${pct}% of this category needs attention`}</span>
    </div>
  );

  if (!href) return card;

  return (
    <Link
      href={href}
      className="block rounded-3xl transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      aria-label={`Open ${label}`}
    >
      {card}
    </Link>
  );
}
