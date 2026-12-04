import Link from "next/link";
import { TrendingUp } from "lucide-react";
import type { TopCostProject } from "@/lib/home-overview";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

/** CEO home page widget: the biggest-ticket projects across every client, ranked by proposed CapEx. */
export function TopCostProjectsCard({ projects }: { projects: TopCostProject[] }) {
  const top = projects.filter((p) => p.newCapEx > 0 || p.newMonthly > 0).slice(0, 6);

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium flex items-center gap-1.5">
          <TrendingUp className="size-4 text-primary" /> Highest Cost Projects
        </h2>
      </div>
      {top.length === 0 ? (
        <p className="text-sm text-muted-foreground">No project costs recorded yet.</p>
      ) : (
        <div className="divide-y">
          {top.map((p) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className="flex items-center justify-between gap-3 py-2 hover:bg-accent/50 -mx-1 px-1 rounded transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{p.name}</p>
                <p className="text-xs text-muted-foreground truncate">{p.clientName ?? "Unassigned"}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold">{currencyFormatter.format(p.newCapEx)}</p>
                <p className="text-[11px] text-muted-foreground">{currencyFormatter.format(p.newMonthly)}/mo</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
