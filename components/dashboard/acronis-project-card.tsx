import Link from "next/link";
import { ShieldCheck } from "lucide-react";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function AcronisProjectCard({
  mappedControls,
  totalControls,
  monthlyTotal,
}: {
  mappedControls: number;
  totalControls: number;
  monthlyTotal: number;
}) {
  return (
    <Link
      href="/project-acronis"
      className="block rounded-2xl border bg-card p-4 transition hover:-translate-y-0.5 hover:shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Project Acronis</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Acronis pricing mapped to Cyber Control audit rows.
          </p>
        </div>
        <span className="rounded-full bg-sky-500/10 p-2 text-sky-600 dark:text-sky-300">
          <ShieldCheck className="size-4" />
        </span>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xl font-semibold tabular-nums">{currencyFormatter.format(monthlyTotal)}</p>
          <p className="text-[11px] text-muted-foreground">monthly total</p>
        </div>
        <div>
          <p className="text-xl font-semibold tabular-nums">{mappedControls}/{totalControls}</p>
          <p className="text-[11px] text-muted-foreground">controls mapped</p>
        </div>
      </div>
    </Link>
  );
}
