"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import {
  MATURITY_GRADE_LABELS,
  MATURITY_GRADE_CLASSES,
  type MaturityGrade,
} from "@/lib/cyber-score";
import { cn } from "@/lib/utils";

export interface SiteRollupRow {
  siteId: string;
  siteName: string;
  percentage: number;
  maturityGrade: MaturityGrade;
  answeredCount: number;
  questionCount: number;
}

/**
 * "All sites" (aggregate) view of the cyber questionnaire. There's no single
 * shared question set to answer across every site, so instead of trying to
 * render one editable form for all of them, this shows a per-site rollup -
 * each site answers its own questionnaire independently, and this table lets
 * you see every site's maturity at a glance and jump straight into one.
 */
export function CyberSitesRollup({
  clientName,
  sites,
}: {
  clientName: string;
  sites: SiteRollupRow[];
}) {
  const router = useRouter();
  const [pending, setPending] = React.useState<string | null>(null);

  async function openSite(siteId: string) {
    setPending(siteId);
    try {
      await fetch("/api/current-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteId }),
      });
      router.refresh();
    } finally {
      setPending(null);
    }
  }

  const answeredSites = sites.filter((s) => s.answeredCount > 0);
  const averagePct =
    answeredSites.length > 0
      ? Math.round(answeredSites.reduce((sum, s) => sum + s.percentage, 0) / answeredSites.length)
      : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Cyber Security Questionnaire</h1>
        <p className="text-sm text-muted-foreground">
          {clientName} — {sites.length} site{sites.length === 1 ? "" : "s"} ·{" "}
          {answeredSites.length} started
          {averagePct != null && ` · ${averagePct}% average maturity across started sites`}
        </p>
      </div>
      <div className="rounded-lg border divide-y max-h-[70vh] overflow-y-auto">
        {sites.length === 0 && (
          <p className="text-sm text-muted-foreground p-6 text-center">
            No sites yet for this client — add a site first, then run its questionnaire.
          </p>
        )}
        {sites.map((s) => (
          <div key={s.siteId} className="flex items-center justify-between gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="font-medium truncate">{s.siteName}</div>
              <div className="text-xs text-muted-foreground">
                {s.answeredCount} of {s.questionCount} questions answered
              </div>
            </div>
            {s.answeredCount > 0 ? (
              <>
                <div className="w-32 shrink-0">
                  <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${s.percentage}%` }}
                    />
                  </div>
                </div>
                <Badge variant="outline" className={cn("shrink-0", MATURITY_GRADE_CLASSES[s.maturityGrade])}>
                  {s.percentage}% · {MATURITY_GRADE_LABELS[s.maturityGrade]}
                </Badge>
              </>
            ) : (
              <Badge variant="secondary" className="shrink-0">
                Not started
              </Badge>
            )}
            <Button
              size="sm"
              variant="outline"
              className="shrink-0"
              disabled={pending === s.siteId}
              onClick={() => openSite(s.siteId)}
            >
              Open <ArrowRight className="size-3.5" />
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
