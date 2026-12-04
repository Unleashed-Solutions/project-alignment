"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ShieldCheck, Shield, ShieldPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BonusScore, QuestionnaireScoreResult } from "@/lib/cyber-score";
import {
  getMaturityGrade,
  MATURITY_GRADE_CLASSES,
  MATURITY_GRADE_BAR_CLASSES,
  type MaturityGrade,
} from "@/lib/cyber-score";

/**
 * Grade labels for the dashboard's "overall posture" tile, worded as the
 * client specified: Very Poor / Poor / Average / Good / Very Good
 * (Exceptional) - based on % of the core assessment score (/1000), NOT
 * including the CE/CE+ certification bonus points.
 */
const POSTURE_GRADE_LABELS: Record<MaturityGrade, string> = {
  "very-poor": "Very Poor",
  poor: "Poor",
  average: "Average",
  good: "Good",
  excellent: "Very Good / Exceptional",
};

/** Dashboard summary widget for the Unleashed Cyber Security Questionnaire score. */
export function CyberScoreCard({ score }: { score: QuestionnaireScoreResult }) {
  // "Overall CE posture" is graded on the core assessment only (/1000).
  // Certification bonuses are shown separately below.
  const assessmentPct =
    score.assessmentMaxPoints > 0
      ? Math.round((score.assessmentEarnedPoints / score.assessmentMaxPoints) * 100)
      : 0;
  const postureGrade = getMaturityGrade(score.assessmentEarnedPoints, score.assessmentMaxPoints);

  const ceBonus = score.bonuses.find((b) => b.framework === "cyber-essentials");
  const cePlusBonus = score.bonuses.find((b) => b.framework === "cyber-essentials-plus");
  const [selectedBonus, setSelectedBonus] = React.useState<BonusScore | null>(null);

  return (
    <div className="section-card space-y-4 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="size-4 text-primary" /> Unleashed Cyber Security Questionnaire
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">A maturity-led view of cyber posture, certification readiness, and coverage.</p>
        </div>
        <Link href="/assessments/cyber" className="text-xs text-primary hover:underline">
          Open questionnaire →
        </Link>
      </div>

      <div className="glass-panel flex flex-wrap items-center gap-4 rounded-2xl px-4 py-3">
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold tabular-nums">{score.displayScore}</span>
          <span className="text-sm text-muted-foreground">/ 1,000 pts</span>
        </div>
        <span
            className={cn(
              "text-xs font-medium rounded-full border px-2 py-0.5",
              MATURITY_GRADE_CLASSES[postureGrade]
            )}
          >
            {POSTURE_GRADE_LABELS[postureGrade]} &middot; {assessmentPct}%
          </span>
        <span className="text-xs text-muted-foreground ml-auto">
          {score.answeredCount} of {score.questionCount} questions answered
        </span>
      </div>

      {/* Overall CE posture / Cyber Essentials / Cyber Essentials Plus tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-border/70 bg-background/70 p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Overall CE Posture</span>
            <span
              className={cn(
                "text-[10px] font-medium rounded-full border px-1.5 py-0.5",
                MATURITY_GRADE_CLASSES[postureGrade]
              )}
            >
              {POSTURE_GRADE_LABELS[postureGrade]}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold tabular-nums">{score.displayScore}</span>
            <span className="text-xs text-muted-foreground">/ 1,000 pts</span>
          </div>
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className={cn("h-full rounded-full", MATURITY_GRADE_BAR_CLASSES[postureGrade])}
              style={{ width: `${Math.min(100, assessmentPct)}%` }}
            />
          </div>
          <p className="text-[10px] text-muted-foreground">
            {assessmentPct}% &middot; general assessment score, excludes bonus points
          </p>
        </div>

        {[
          { icon: Shield, bonus: ceBonus },
          { icon: ShieldPlus, bonus: cePlusBonus },
        ].map(({ icon: Icon, bonus }) => (
          <button
            key={bonus?.framework ?? Icon.name}
            type="button"
            className="rounded-2xl border border-border/70 bg-background/70 p-3 flex flex-col gap-2 text-left transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => bonus && setSelectedBonus(bonus)}
            disabled={!bonus}
            title={bonus ? `View ${bonus.label} failures` : undefined}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Icon className="size-3.5" /> {bonus?.label ?? ""}
              </span>
              <span
                className={cn(
                  "text-[10px] font-medium rounded-full border px-1.5 py-0.5",
                  bonus?.achieved
                    ? "border-green-600/30 bg-green-600/15 text-green-700 dark:text-green-400"
                    : "border-muted-foreground/20 text-muted-foreground"
                )}
              >
                {bonus?.achieved ? "Achieved" : "Not achieved"}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums">{bonus?.earnedPoints ?? 0}</span>
              <span className="text-xs text-muted-foreground">/ {bonus?.maxPoints ?? 0} bonus pts</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className={cn("h-full rounded-full", bonus?.achieved ? "bg-green-600" : "bg-muted-foreground/30")}
                style={{ width: bonus?.achieved ? "100%" : "0%" }}
              />
            </div>
            <p className="text-[10px] text-muted-foreground">
              {bonus?.greenCount ?? 0}/{bonus?.questionCount ?? 0} questions at level 4/5 (green)
              {!bonus?.achieved && (bonus?.questionCount ?? 0) > 0 ? " · all must be green to earn bonus" : ""}
            </p>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {score.sections.map((s) => {
          const grade = getMaturityGrade(s.earnedPoints, s.maxPoints);
          const pct = s.maxPoints > 0 ? Math.round((s.earnedPoints / s.maxPoints) * 100) : 0;
          return (
            <div key={s.section} className="rounded-2xl border border-border/70 bg-background/70 p-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="text-xs font-medium truncate" title={s.label}>
                  {s.label}
                </span>
                <span
                  className={cn(
                    "text-[9px] font-medium rounded-full border px-1.5 py-0 shrink-0",
                    MATURITY_GRADE_CLASSES[grade]
                  )}
                >
                  {POSTURE_GRADE_LABELS[grade]}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn("h-full rounded-full", MATURITY_GRADE_BAR_CLASSES[grade])}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground">
                {Math.round(s.earnedPoints)} / {Math.round(s.maxPoints)} pts &middot; {pct}%
              </p>
              <p className="text-[10px] text-muted-foreground">
                {s.answeredCount}/{s.questionCount} answered
              </p>
            </div>
          );
        })}
      </div>
      <Dialog open={selectedBonus !== null} onOpenChange={(open) => !open && setSelectedBonus(null)}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{selectedBonus?.label} readiness gaps</DialogTitle>
            <DialogDescription>
              These are the mapped questions preventing {selectedBonus?.label} from being marked as achieved. Every item must be scored 4 or 5.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 overflow-y-auto space-y-3 pr-1">
            {selectedBonus && selectedBonus.failingQuestions.length === 0 ? (
              <div className="rounded-lg border border-green-600/25 bg-green-600/10 p-4 text-sm text-green-700 dark:text-green-300">
                All mapped questions are green for {selectedBonus.label}.
              </div>
            ) : (
              selectedBonus?.failingQuestions.map((gap) => (
                <div key={gap.key} className="rounded-lg border bg-background p-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="text-[10px]">
                      {gap.sectionLabel}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">
                      Level {gap.level}
                    </Badge>
                    <Badge variant={gap.score == null ? "outline" : "destructive"} className="text-[10px]">
                      {gap.score == null ? "Unanswered" : `Score ${gap.score}/5`}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium">{gap.question}</p>
                  <p className="text-xs text-muted-foreground">
                    {gap.score == null
                      ? "Answer this question and score it at least 4/5 to satisfy this requirement."
                      : "Raise this answer to 4/5 or 5/5 to satisfy this requirement."}
                  </p>
                </div>
              ))
            )}
          </div>
          <Link href="/assessments/cyber" className="text-xs text-primary hover:underline">
            Open questionnaire to update answers →
          </Link>
        </DialogContent>
      </Dialog>
    </div>
  );
}
