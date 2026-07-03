import { cn } from "@/lib/utils";

interface Props {
  label: string;
  total: number;
  flagged: number;
}

function trafficLight(total: number, flagged: number): { color: string; text: string } {
  if (total === 0) return { color: "bg-muted", text: "No data" };
  const ratio = flagged / total;
  if (flagged === 0) return { color: "bg-green-500", text: "Healthy" };
  if (ratio < 0.34) return { color: "bg-yellow-500", text: "Needs attention" };
  return { color: "bg-red-500", text: "At risk" };
}

export function CategorySummaryCard({ label, total, flagged }: Props) {
  const { color, text } = trafficLight(total, flagged);

  return (
    <div className="rounded-lg border bg-card p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <span className={cn("size-3 rounded-full shrink-0", color)} title={text} />
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold">{flagged}</span>
        <span className="text-sm text-muted-foreground">/ {total} flagged</span>
      </div>
      <span className="text-xs text-muted-foreground">{text}</span>
    </div>
  );
}
