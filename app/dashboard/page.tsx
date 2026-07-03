import Link from "next/link";
import { getCurrentClient } from "@/lib/current-client";
import { getDashboardSummary, getFlaggedItems } from "@/lib/flagged-items";
import { CategorySummaryCard } from "@/components/dashboard/category-summary-card";
import { DashboardChart } from "@/components/dashboard/dashboard-chart";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

export default async function DashboardPage() {
  const client = await getCurrentClient();

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
        <h1 className="text-2xl font-semibold">Welcome to Project Alignment</h1>
        <p className="text-muted-foreground max-w-md">
          Add a client or site to begin importing audit data and running assessments.
        </p>
        <Button render={<Link href="/clients" />}>Add your first client</Button>
      </div>
    );
  }

  const [summary, flaggedItems] = await Promise.all([
    getDashboardSummary(client.id),
    getFlaggedItems(client.id),
  ]);

  const totalFlagged = summary.reduce((sum, s) => sum + s.flagged, 0);
  const totalItems = summary.reduce((sum, s) => sum + s.total, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Assessment Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {client.name} &middot; {totalFlagged} of {totalItems} items flagged for attention
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {summary.map((s) => (
          <CategorySummaryCard key={s.slug} label={s.label} total={s.total} flagged={s.flagged} />
        ))}
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h2 className="text-sm font-medium mb-2">Flagged items by category</h2>
        <DashboardChart data={summary.map((s) => ({ label: s.label, total: s.total, flagged: s.flagged }))} />
      </div>

      <div className="rounded-lg border bg-card p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-medium flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-500" /> Most recent flagged items
          </h2>
          <Button variant="link" render={<Link href="/assessments" />} className="h-auto p-0">
            View all flagged items →
          </Button>
        </div>
        {flaggedItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">No items are currently flagged. 🎉</p>
        ) : (
          <ul className="divide-y">
            {flaggedItems.slice(0, 8).map((item) => (
              <li key={`${item.category}-${item.id}`} className="py-2 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{item.title}</span>
                    <Badge variant="secondary">{item.categoryLabel}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground truncate">{item.reasons.join(", ")}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
