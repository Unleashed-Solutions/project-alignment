import { LayoutGrid } from "lucide-react";
import { PROJECT_STATUS_LABELS } from "@/lib/enums";
import type { ProjectStatusBoardEntry } from "@/lib/home-overview";

const STATUS_COLORS: Record<string, string> = {
  PLANNED: "bg-slate-400",
  ACTIVE: "bg-blue-500",
  ON_HOLD: "bg-amber-500",
  COMPLETE: "bg-emerald-500",
};

/** CEO home page widget: a Kanban-style count of every project across all clients, by status. */
export function ProjectStatusBoard({ board }: { board: ProjectStatusBoardEntry[] }) {
  const total = board.reduce((sum, b) => sum + b.count, 0);

  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium flex items-center gap-1.5">
          <LayoutGrid className="size-4 text-primary" /> Projects Board
        </h2>
        <span className="text-xs text-muted-foreground">{total} total</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {board.map((entry) => (
          <div key={entry.status} className="rounded-md border bg-background p-3 text-center">
            <div className={`mx-auto mb-1.5 size-2 rounded-full ${STATUS_COLORS[entry.status] ?? "bg-slate-400"}`} />
            <p className="text-xl font-bold tabular-nums">{entry.count}</p>
            <p className="text-[11px] text-muted-foreground">{PROJECT_STATUS_LABELS[entry.status] ?? entry.status}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
