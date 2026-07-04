import { cn } from "@/lib/utils";
import { CheckCircle2, XCircle, HelpCircle } from "lucide-react";
import type { BrilliantBasicStatus } from "@/lib/flagged-items";

/** Traffic-light style summary of the "Brilliant Basics" every client should have covered. */
export function BrilliantBasicsCard({ basics }: { basics: BrilliantBasicStatus[] }) {
  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div>
        <h2 className="text-sm font-semibold">Brilliant Basics</h2>
        <p className="text-xs text-muted-foreground">
          The core cyber controls every client should have in place, mapped from the Cyber Security Controls audit.
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {basics.map((b) => {
          const isGood = b.found && b.installed === true && b.riskRating !== "HIGH" && b.riskRating !== "CRITICAL";
          const isBad = !b.found || b.installed === false || b.riskRating === "HIGH" || b.riskRating === "CRITICAL";
          return (
            <div
              key={b.key}
              className={cn(
                "rounded-md border p-3 flex flex-col items-center text-center gap-1",
                isGood && "border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/30",
                isBad && "border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/30",
                !isGood && !isBad && "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/30"
              )}
              title={b.controlArea ?? "Not found in audit"}
            >
              {isGood && <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />}
              {isBad && <XCircle className="size-5 text-red-600 dark:text-red-400" />}
              {!isGood && !isBad && <HelpCircle className="size-5 text-amber-600 dark:text-amber-400" />}
              <p className="text-xs font-medium">{b.label}</p>
              <p className="text-[10px] text-muted-foreground">
                {!b.found ? "Not audited" : b.installed ? "Installed" : "Missing"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
