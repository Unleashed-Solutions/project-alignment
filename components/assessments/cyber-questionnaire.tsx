"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  QUESTIONNAIRE_SECTIONS,
  QUESTIONNAIRE_LEVEL_LABELS,
  QUESTIONNAIRE_FRAMEWORK_LABELS,
  QUESTIONNAIRE_FRAMEWORK_SOURCES,
  ANSWER_SCORE_LABELS,
  CYBER_QUESTIONNAIRE,
  getQuestionFrameworks,
  type QuestionnaireQuestion,
  type QuestionnaireSectionSlug,
  type QuestionnaireLevel,
  type QuestionnaireFramework,
} from "@/lib/cyber-questionnaire";
import {
  computeQuestionnaireScore,
  getAnswerBand,
  getScoreBand,
  SCORE_BAND_CLASSES,
  LEVEL_MULTIPLIERS,
  POINTS_PER_ANSWER_LEVEL,
  MAX_POINTS_PER_QUESTION,
  type AnswerLookup,
  type BonusScore,
} from "@/lib/cyber-score";
import { AddToProjectDialog, type ProjectOption } from "@/components/assets/add-to-project-dialog";
import { MessageSquarePlus, ChevronDown, HelpCircle, Info } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";

interface AnswerRecord {
  questionKey: string;
  score: number | null;
  notes: string | null;
}

export function CyberQuestionnaire({
  clientId,
  scopeId,
  siteId,
  clientName,
  initialAnswers,
  projects,
}: {
  clientId: string;
  scopeId: string;
  siteId: string | null;
  clientName: string;
  initialAnswers: AnswerRecord[];
  projects: ProjectOption[];
}) {
  const router = useRouter();
  const [answers, setAnswers] = React.useState<Record<string, AnswerRecord>>(() =>
    Object.fromEntries(initialAnswers.map((a) => [a.questionKey, a]))
  );
  const [savingKey, setSavingKey] = React.useState<string | null>(null);
  const [savingNotesKey, setSavingNotesKey] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<"section" | "level">("section");
  const [levelFilter, setLevelFilter] = React.useState<QuestionnaireLevel | "all">("all");
  const [sectionFilter, setSectionFilter] = React.useState<QuestionnaireSectionSlug | "all">("all");
  const [frameworkFilter, setFrameworkFilter] = React.useState<QuestionnaireFramework>("unleashed");

  const answerLookup: AnswerLookup = React.useMemo(
    () => Object.fromEntries(Object.values(answers).map((a) => [a.questionKey, a.score])),
    [answers]
  );

  const score = React.useMemo(() => computeQuestionnaireScore(answerLookup), [answerLookup]);
  const overallBand = getScoreBand(score.assessmentEarnedPoints, score.assessmentMaxPoints);

  const questions = React.useMemo(() => {
    return CYBER_QUESTIONNAIRE.filter((q) => {
      if (levelFilter !== "all" && q.level !== levelFilter) return false;
      if (sectionFilter !== "all" && q.section !== sectionFilter) return false;
      if (frameworkFilter !== "unleashed" && !getQuestionFrameworks(q).includes(frameworkFilter)) return false;
      return true;
    });
  }, [levelFilter, sectionFilter, frameworkFilter]);

  async function saveAnswer(questionKey: string, newScore: number) {
    const prev = answers[questionKey];
    setSavingKey(questionKey);
    setAnswers((a) => ({ ...a, [questionKey]: { questionKey, score: newScore, notes: prev?.notes ?? null } }));
    try {
      const res = await fetch("/api/cyber-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopeId, clientId, siteId, questionKey, score: newScore }),
      });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      toast.error("Failed to save answer");
      setAnswers((a) => ({ ...a, [questionKey]: prev ?? { questionKey, score: null, notes: null } }));
    } finally {
      setSavingKey(null);
    }
  }

  async function saveNotes(questionKey: string, newNotes: string) {
    const prev = answers[questionKey];
    setSavingNotesKey(questionKey);
    setAnswers((a) => ({
      ...a,
      [questionKey]: { questionKey, score: prev?.score ?? null, notes: newNotes },
    }));
    try {
      const res = await fetch("/api/cyber-assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scopeId, clientId, siteId, questionKey, notes: newNotes }),
      });
      if (!res.ok) throw new Error();
      toast.success("Note saved");
      router.refresh();
    } catch {
      toast.error("Failed to save note");
      setAnswers((a) => ({ ...a, [questionKey]: prev ?? { questionKey, score: null, notes: null } }));
    } finally {
      setSavingNotesKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">VCTO Baseline Questionnaire</h1>
          <p className="text-sm text-muted-foreground">{clientName}</p>
        </div>
        <OverallScoreCard
          displayScore={score.displayScore}
          displayMax={score.displayMax}
          band={overallBand}
          percentage={score.percentage}
          bonuses={score.bonuses}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <ScorePanel title="By Section" bars={score.sections.map((s) => ({
          label: s.label,
          earned: s.earnedPoints,
          max: s.maxPoints,
          sub: `${s.answeredCount}/${s.questionCount} answered`,
        }))} />
        <ScorePanel title="By Level" bars={score.levels.map((l) => ({
          label: QUESTIONNAIRE_LEVEL_LABELS[l.level],
          earned: l.averageScore ?? 0,
          max: 5,
          sub: `${l.answeredCount}/${l.questionCount} answered${l.averageScore != null ? ` · avg ${l.averageScore.toFixed(1)}/5` : ""}`,
        }))} />
      </div>

      <ScoringInfoPanel />

      <div className="flex flex-wrap items-center gap-2">
        <Select value={levelFilter === "all" ? "all" : String(levelFilter)} onValueChange={(v) => setLevelFilter(v === "all" ? "all" : (Number(v) as QuestionnaireLevel))}>
          <SelectTrigger size="sm" className="w-[190px]">
            <SelectValue placeholder="Level" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All levels</SelectItem>
            {([1, 2, 3, 4, 5] as QuestionnaireLevel[]).map((lvl) => (
              <SelectItem key={lvl} value={String(lvl)}>
                {QUESTIONNAIRE_LEVEL_LABELS[lvl]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={sectionFilter} onValueChange={(v) => setSectionFilter(v as QuestionnaireSectionSlug | "all")}>
          <SelectTrigger size="sm" className="w-[200px]">
            <SelectValue placeholder="Section" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sections</SelectItem>
            {QUESTIONNAIRE_SECTIONS.map((s) => (
              <SelectItem key={s.slug} value={s.slug}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={frameworkFilter} onValueChange={(v) => setFrameworkFilter(v as QuestionnaireFramework)}>
          <SelectTrigger size="sm" className="w-[230px]">
            <SelectValue placeholder="Framework" />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(QUESTIONNAIRE_FRAMEWORK_LABELS) as QuestionnaireFramework[]).map((fw) => (
              <SelectItem key={fw} value={fw}>
                {QUESTIONNAIRE_FRAMEWORK_LABELS[fw]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="text-xs text-muted-foreground ml-auto">{questions.length} question(s)</span>
      </div>

      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "section" | "level")}>
        <TabsList>
          <TabsTrigger value="section">Group by Section</TabsTrigger>
          <TabsTrigger value="level">Group by Level</TabsTrigger>
        </TabsList>
        <TabsContent value="section" className="space-y-6 pt-4">
          {QUESTIONNAIRE_SECTIONS.filter((s) => sectionFilter === "all" || s.slug === sectionFilter).map((section) => {
            const sectionQuestions = questions.filter((q) => q.section === section.slug);
            if (sectionQuestions.length === 0) return null;
            return (
              <QuestionGroup
                key={section.slug}
                title={section.label}
                subtitle={section.description}
                questions={sectionQuestions}
                answers={answers}
                savingKey={savingKey}
                onScore={saveAnswer}
                savingNotesKey={savingNotesKey}
                onNotes={saveNotes}
                projects={projects}
                clientId={clientId}
                scopeId={scopeId}
                siteId={siteId}
              />
            );
          })}
        </TabsContent>
        <TabsContent value="level" className="space-y-6 pt-4">
          {([1, 2, 3, 4, 5] as QuestionnaireLevel[])
            .filter((lvl) => levelFilter === "all" || lvl === levelFilter)
            .map((lvl) => {
              const levelQuestions = questions.filter((q) => q.level === lvl);
              if (levelQuestions.length === 0) return null;
              return (
                <QuestionGroup
                  key={lvl}
                  title={QUESTIONNAIRE_LEVEL_LABELS[lvl]}
                  subtitle={null}
                  questions={levelQuestions}
                  answers={answers}
                  savingKey={savingKey}
                  onScore={saveAnswer}
                  savingNotesKey={savingNotesKey}
                  onNotes={saveNotes}
                  showSectionBadge
                  projects={projects}
                  clientId={clientId}
                  scopeId={scopeId}
                  siteId={siteId}
                />
              );
            })}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OverallScoreCard({
  displayScore,
  displayMax,
  band,
  percentage,
  bonuses,
}: {
  displayScore: number;
  displayMax: number;
  band: "red" | "orange" | "green";
  percentage: number;
  bonuses?: BonusScore[];
}) {
  const ceBonus = bonuses?.find((b) => b.framework === "cyber-essentials");
  const cePlusBonus = bonuses?.find((b) => b.framework === "cyber-essentials-plus");
  const totalBonusEarned = (ceBonus?.earnedPoints ?? 0) + (cePlusBonus?.earnedPoints ?? 0);
  const totalBonusMax = (ceBonus?.maxPoints ?? 0) + (cePlusBonus?.maxPoints ?? 0);
  return (
    <div className={cn("rounded-lg border px-4 py-3 text-right min-w-[200px]", SCORE_BAND_CLASSES[band])}>
      <div className="text-2xl font-bold tabular-nums">
        {displayScore} <span className="text-sm font-normal opacity-70">/ {displayMax}</span>
      </div>
      <div className="text-xs opacity-80">{percentage}% overall maturity</div>
      {totalBonusMax > 0 && (
        <div className="text-[11px] opacity-70 space-x-2 mt-0.5">
          {ceBonus && ceBonus.maxPoints > 0 && (
            <span>{ceBonus.achieved ? "✓" : "✗"} CE +{ceBonus.maxPoints}</span>
          )}
          {cePlusBonus && cePlusBonus.maxPoints > 0 && (
            <span>{cePlusBonus.achieved ? "✓" : "✗"} CE+ +{cePlusBonus.maxPoints}</span>
          )}
          <span className="opacity-60">({totalBonusEarned}/{totalBonusMax} bonus earned)</span>
        </div>
      )}
    </div>
  );
}

function ScorePanel({
  title,
  bars,
}: {
  title: string;
  bars: { label: string; earned: number; max: number; sub: string }[];
}) {
  return (
    <div className="rounded-lg border p-4 space-y-3">
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      <div className="space-y-2.5">
        {bars.map((bar) => {
          const pct = bar.max > 0 ? Math.round((bar.earned / bar.max) * 100) : 0;
          const band = getScoreBand(bar.earned, bar.max);
          const barColor =
            band === "green" ? "bg-green-500" : band === "orange" ? "bg-orange-500" : "bg-red-500";
          return (
            <div key={bar.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{bar.label}</span>
                <span className="text-muted-foreground">{pct}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                <div className={cn("h-full rounded-full transition-all", barColor)} style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[10px] text-muted-foreground">{bar.sub}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function QuestionGroup({
  title,
  subtitle,
  questions,
  answers,
  savingKey,
  onScore,
  savingNotesKey,
  onNotes,
  showSectionBadge,
  projects,
  clientId,
  scopeId,
  siteId,
}: {
  title: string;
  subtitle: string | null;
  questions: QuestionnaireQuestion[];
  answers: Record<string, AnswerRecord>;
  savingKey: string | null;
  onScore: (questionKey: string, score: number) => void;
  savingNotesKey: string | null;
  onNotes: (questionKey: string, notes: string) => void;
  showSectionBadge?: boolean;
  projects?: ProjectOption[];
  clientId?: string;
  scopeId?: string;
  siteId?: string | null;
}) {
  const [open, setOpen] = React.useState(true);
  const answeredCount = questions.filter((q) => answers[q.key]?.score != null).length;

  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <div>
          <p className="font-medium">{title}</p>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <Badge variant="secondary" className="text-[11px]">
          {answeredCount}/{questions.length} answered
        </Badge>
      </button>
      {open && (
        <div className="border-t divide-y">
          {questions.map((q) => (
            <QuestionRow
              key={q.key}
              question={q}
              answer={answers[q.key]}
              saving={savingKey === q.key}
              onScore={(s) => onScore(q.key, s)}
              savingNotes={savingNotesKey === q.key}
              onNotes={(n) => onNotes(q.key, n)}
              showSectionBadge={showSectionBadge}
              projects={projects}
              clientId={clientId}
              scopeId={scopeId}
              siteId={siteId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function QuestionRow({
  question,
  answer,
  saving,
  onScore,
  savingNotes,
  onNotes,
  showSectionBadge,
  projects,
  clientId,
  scopeId,
  siteId,
}: {
  question: QuestionnaireQuestion;
  answer: AnswerRecord | undefined;
  saving: boolean;
  onScore: (score: number) => void;
  savingNotes: boolean;
  onNotes: (notes: string) => void;
  showSectionBadge?: boolean;
  projects?: ProjectOption[];
  clientId?: string;
  scopeId?: string;
  siteId?: string | null;
}) {
  const sectionInfo = QUESTIONNAIRE_SECTIONS.find((s) => s.slug === question.section);
  // Available regardless of score - clients may want to raise a project for
  // any question, not just ones that scored poorly (1-3).
  const showAddToProject = Boolean(projects && clientId);
  // Cyber Essentials / Cyber Essentials Plus source citation, if this
  // question is tagged for either (never both - see getQuestionFrameworks).
  const frameworkSourceNote = React.useMemo(() => {
    const frameworks = getQuestionFrameworks(question);
    const fw = frameworks.find((f) => f === "cyber-essentials" || f === "cyber-essentials-plus");
    return fw ? QUESTIONNAIRE_FRAMEWORK_SOURCES[fw] : undefined;
  }, [question]);
  return (
    <div className="p-4 space-y-2">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {showSectionBadge && sectionInfo && (
              <Badge variant="secondary" className="text-[10px]">
                {sectionInfo.label}
              </Badge>
            )}
            <Badge variant="outline" className="text-[10px]">
              {QUESTIONNAIRE_LEVEL_LABELS[question.level]}
            </Badge>
          </div>
          <p className="text-sm font-medium">{question.question}</p>
          <p className="text-xs text-muted-foreground">{question.description}</p>
          <p className="text-xs text-muted-foreground italic">e.g. {question.example}</p>
          {question.frameworkRefs.length > 0 && (
            <p className="text-[10px] text-muted-foreground/70">{question.frameworkRefs.join(" · ")}</p>
          )}
          {frameworkSourceNote && (
            <p className="text-[10px] font-medium text-blue-700 dark:text-blue-400">{frameworkSourceNote}</p>
          )}
          <ScoreLevelGuide question={question} />
          {showAddToProject && (
            <div className="pt-1">
              <AddToProjectDialog
                itemTitle={question.question}
                itemId={question.key}
                sourceCategory=""
                clientId={clientId!}
                scopeId={scopeId}
                siteId={siteId}
                projects={projects!}
                origin="CYBER_QUESTIONNAIRE"
                triggerLabel="Add to project"
              />
            </div>
          )}
        </div>
        <ScorePicker value={answer?.score ?? null} saving={saving} onChange={onScore} />
      </div>
      <NotesEditor value={answer?.notes ?? ""} saving={savingNotes} onSave={onNotes} />
    </div>
  );
}

/**
 * Free-text context/rationale for why a given score was chosen. Stored per
 * answer (CyberAssessmentAnswer.notes) and intended for use in PDF/report
 * exports, so an assessor can explain "why" behind the number rather than
 * just leaving a bare score.
 */
function NotesEditor({
  value,
  saving,
  onSave,
}: {
  value: string;
  saving: boolean;
  onSave: (notes: string) => void;
}) {
  const [open, setOpen] = React.useState(!!value);
  const textRef = React.useRef<HTMLTextAreaElement>(null);

  function handleBlur(nextText: string) {
    if (nextText !== (value ?? "")) {
      onSave(nextText);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
      >
        <MessageSquarePlus className="size-3" />
        {value ? (
          <span className="italic truncate max-w-[32rem]">&ldquo;{value}&rdquo;</span>
        ) : (
          "Add note / rationale for reporting"
        )}
      </button>
    );
  }

  return (
    <div className="space-y-1">
      <Textarea
        ref={textRef}
        key={value}
        defaultValue={value}
        onBlur={(event) => handleBlur(event.currentTarget.value)}
        rows={2}
        autoFocus
        placeholder="Explain why this score was chosen. Included in PDF/report exports."
        className="text-xs"
      />
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground">
          {saving ? "Saving…" : "Saved on blur"}
        </span>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 px-2 text-[11px]"
          onClick={() => {
            handleBlur(textRef.current?.value ?? "");
            setOpen(false);
          }}
        >
          Done
        </Button>
      </div>
    </div>
  );
}

/**
 * Per-question "what does each level mean?" reference so a client filling
 * in the questionnaire isn't left guessing what score to give - shows a
 * short, concrete description of what Not Implemented/Poor/Average/Good/
 * Excellent looks like in practice for this specific question, colour-coded
 * to match the ScorePicker buttons (1=black, 2=red, 3=orange, 4-5=green).
 * Collapsed by default (there are 77 questions on a page) but always
 * available - click to expand.
 */
function ScoreLevelGuide({ question }: { question: QuestionnaireQuestion }) {
  const [open, setOpen] = React.useState(false);
  const qe = question.qualityExamples;
  const frameworks = getQuestionFrameworks(question);
  const isCEPlus = frameworks.includes("cyber-essentials-plus");
  const isCE = frameworks.includes("cyber-essentials") || isCEPlus;
  const ceShortLabel = isCEPlus ? "CE+" : "CE";

  const rows: { score: number; label: string; text: string; ceBadge?: string; pts: number; maxPts: number }[] = [
    { score: 1, label: ANSWER_SCORE_LABELS[1], text: "No control of this kind is in place at all.",                                            pts: Math.round(POINTS_PER_ANSWER_LEVEL[1] * LEVEL_MULTIPLIERS[question.level]), maxPts: Math.round(MAX_POINTS_PER_QUESTION * LEVEL_MULTIPLIERS[question.level]) },
    { score: 2, label: ANSWER_SCORE_LABELS[2], text: qe?.poor ?? "Something exists but is inconsistent, informal or partial.",                 pts: Math.round(POINTS_PER_ANSWER_LEVEL[2] * LEVEL_MULTIPLIERS[question.level]), maxPts: Math.round(MAX_POINTS_PER_QUESTION * LEVEL_MULTIPLIERS[question.level]) },
    { score: 3, label: ANSWER_SCORE_LABELS[3], text: qe?.average ?? "A reasonable control is in place but has gaps or isn't fully enforced.",  pts: Math.round(POINTS_PER_ANSWER_LEVEL[3] * LEVEL_MULTIPLIERS[question.level]), maxPts: Math.round(MAX_POINTS_PER_QUESTION * LEVEL_MULTIPLIERS[question.level]) },
    {
      score: 4,
      label: ANSWER_SCORE_LABELS[4],
      text: qe?.good ?? "A solid, organisation-wide control is in place.",
      ceBadge: isCE ? `🛡 ${ceShortLabel} Pass` : undefined,
      pts: Math.round(POINTS_PER_ANSWER_LEVEL[4] * LEVEL_MULTIPLIERS[question.level]),
      maxPts: Math.round(MAX_POINTS_PER_QUESTION * LEVEL_MULTIPLIERS[question.level]),
    },
    {
      score: 5,
      label: ANSWER_SCORE_LABELS[5],
      text: qe?.excellent ?? "A best-practice control is in place, enforced and regularly reviewed.",
      ceBadge: isCE ? `🛡 ${ceShortLabel} Pass ⭐ Exceptional` : undefined,
      pts: Math.round(POINTS_PER_ANSWER_LEVEL[5] * LEVEL_MULTIPLIERS[question.level]),
      maxPts: Math.round(MAX_POINTS_PER_QUESTION * LEVEL_MULTIPLIERS[question.level]),
    },
  ];

  return (
    <div className="rounded-md border border-dashed border-muted-foreground/30">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-muted-foreground hover:text-foreground"
      >
        <HelpCircle className="size-3" />
        Not sure what to answer? See what each level 1-5 means for this question
        <ChevronDown className={cn("size-3 ml-auto transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="space-y-1.5 px-2 pb-2">
          {rows.map((r) => {
            const band = getAnswerBand(r.score)!;
            return (
              <div key={r.score} className="flex items-start gap-2 text-[11px]">
                <span
                  className={cn(
                    "mt-0.5 shrink-0 rounded px-1.5 py-0.5 font-semibold text-white",
                    band === "black" && "bg-slate-900 dark:bg-slate-700",
                    band === "red" && "bg-red-600",
                    band === "orange" && "bg-orange-500",
                    band === "green" && "bg-green-600"
                  )}
                >
                  {r.score} · {r.label}
                </span>
                <span className="text-muted-foreground flex-1">
                  {r.text}
                  {r.ceBadge && (
                    <span className="ml-1.5 inline-block rounded-full border border-green-600/30 bg-green-600/10 px-1.5 py-0 font-medium text-green-700 dark:text-green-400 whitespace-nowrap">
                      {r.ceBadge}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums text-muted-foreground/60 font-mono whitespace-nowrap">
                  {r.pts} / {r.maxPts} pts
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Collapsible "How this is scored" panel — explains the level-weighted
 * 1,000-point system, CE/CE+ bonuses, and benchmark scores by org type.
 */
function ScoringInfoPanel() {
  const [open, setOpen] = React.useState(false);

  const levelRows: { level: number; name: string; multiplier: number; maxPts: number; qs: number }[] = [
    { level: 1, name: "Getting Started", multiplier: 1, maxPts: 5, qs: CYBER_QUESTIONNAIRE.filter((q) => q.level === 1).length },
    { level: 2, name: "Foundation", multiplier: 2, maxPts: 10, qs: CYBER_QUESTIONNAIRE.filter((q) => q.level === 2).length },
    { level: 3, name: "Intermediate", multiplier: 3, maxPts: 15, qs: CYBER_QUESTIONNAIRE.filter((q) => q.level === 3).length },
    { level: 4, name: "Advanced", multiplier: 4, maxPts: 20, qs: CYBER_QUESTIONNAIRE.filter((q) => q.level === 4).length },
    { level: 5, name: "Expert / Threat Hunt", multiplier: 5, maxPts: 25, qs: CYBER_QUESTIONNAIRE.filter((q) => q.level === 5).length },
  ];
  const baseMax = levelRows.reduce((sum, r) => sum + r.qs * r.maxPts, 0);
  const masteryRows = [
    { level: 1, bonus: 11 },
    { level: 2, bonus: 17 },
    { level: 3, bonus: 23 },
    { level: 4, bonus: 29 },
    { level: 5, bonus: 35 },
  ];
  const masteryMax = masteryRows.reduce((sum, r) => sum + r.bonus, 0);

  const orgBenchmarks: { type: string; typical: string; good: string; excellent: string }[] = [
    { type: "Small Business (1–50 users)",   typical: "30–60%", good: "60–75%", excellent: "75%+" },
    { type: "SME (50–250 users)",            typical: "40–70%", good: "70–80%", excellent: "80%+" },
    { type: "MSP Managed Client",            typical: "60–85%", good: "75–85%", excellent: "85%+" },
    { type: "Charity / Non-Profit",          typical: "35–65%", good: "65–80%", excellent: "80%+" },
    { type: "Schools",                       typical: "40–70%", good: "70–80%", excellent: "80%+" },
    { type: "Multi-Academy Trusts",          typical: "50–75%", good: "75–85%", excellent: "85%+" },
    { type: "Healthcare",                    typical: "65–85%", good: "80%+",   excellent: "90%+" },
    { type: "Financial Services",            typical: "70–90%", good: "85%+",   excellent: "90%+" },
    { type: "Enterprise",                    typical: "65–90%", good: "80%+",   excellent: "90%+" },
  ];

  const nonProfitBands: { range: string; label: string; color: string }[] = [
    { range: "Below 40%", label: "High risk, significant improvement required",        color: "text-red-600 dark:text-red-400" },
    { range: "40–55%",    label: "Typical unmanaged charity",                          color: "text-orange-600 dark:text-orange-400" },
    { range: "55–70%",    label: "Fair security posture",                              color: "text-amber-600 dark:text-amber-400" },
    { range: "70–80%",    label: "Well managed environment",                           color: "text-lime-700 dark:text-lime-400" },
    { range: "80–90%",    label: "Strong cyber maturity",                              color: "text-green-700 dark:text-green-400" },
    { range: "90%+",      label: "Exceptional — usually dedicated security oversight", color: "text-emerald-700 dark:text-emerald-400" },
  ];

  return (
    <div className="rounded-lg border border-dashed border-blue-400/40 bg-blue-50/30 dark:bg-blue-950/20">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-blue-800 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-200"
      >
        <Info className="size-4 shrink-0" />
        How is this scored? Level weighting, certification bonuses & benchmarks
        <ChevronDown className={cn("size-4 ml-auto transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-5 text-sm">

          {/* Level multipliers */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground">Level weighting — harder questions are worth more</h4>
            <p className="text-xs text-muted-foreground">
              Each answer uses score 1-5, and each level has a multiplier. Formula:
              {" "}
              <code className="rounded bg-muted px-1 py-0.5 text-[11px]">
                questionPoints = answerScore × levelWeight
              </code>
              . So a stronger answer and a higher maturity level both earn more.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="border px-2 py-1 text-left font-semibold">Level</th>
                    <th className="border px-2 py-1 text-left font-semibold">Name</th>
                    <th className="border px-2 py-1 text-center font-semibold">Qs</th>
                    <th className="border px-2 py-1 text-center font-semibold">Weight</th>
                    <th className="border px-2 py-1 text-center font-semibold">Max pts per question</th>
                    <th className="border px-2 py-1 text-center font-semibold">Base level max</th>
                    <th className="border px-2 py-1 text-left font-semibold">What it takes</th>
                  </tr>
                </thead>
                <tbody>
                  {levelRows.map((r) => (
                    <tr key={r.level} className="even:bg-muted/20">
                      <td className="border px-2 py-1 font-bold">{r.level}</td>
                      <td className="border px-2 py-1">{r.name}</td>
                      <td className="border px-2 py-1 text-center">{r.qs}</td>
                      <td className="border px-2 py-1 text-center font-mono">×{r.multiplier}</td>
                      <td className="border px-2 py-1 text-center font-mono">{r.maxPts} pts</td>
                      <td className="border px-2 py-1 text-center font-mono">{(r.qs * r.maxPts).toLocaleString()}</td>
                      <td className="border px-2 py-1 text-muted-foreground">
                        {r.level === 1 && "Basic hygiene: policies, AV, patching awareness"}
                        {r.level === 2 && "Foundation controls: MFA, firewall, asset mgmt"}
                        {r.level === 3 && "Intermediate: MDM, SIEM basics, segmentation"}
                        {r.level === 4 && "Advanced: Zero trust, EDR, pen testing"}
                        {r.level === 5 && "Expert: SOC, threat intel, incident response"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Base question max = <strong>{baseMax}</strong>. Then level mastery bonuses are added to reach the 1,000-point core scale.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="border px-2 py-1 text-left font-semibold">Level</th>
                    <th className="border px-2 py-1 text-center font-semibold">Mastery bonus</th>
                    <th className="border px-2 py-1 text-left font-semibold">When awarded</th>
                  </tr>
                </thead>
                <tbody>
                  {masteryRows.map((r) => (
                    <tr key={r.level} className="even:bg-muted/20">
                      <td className="border px-2 py-1 font-bold">Level {r.level}</td>
                      <td className="border px-2 py-1 text-center font-mono">+{r.bonus}</td>
                      <td className="border px-2 py-1 text-muted-foreground">All questions in that level scored 4 or 5</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Mastery max = <strong>{masteryMax}</strong>. Core total = <strong>{baseMax + masteryMax}</strong> (before CE/CE+ bonus).
            </p>
          </div>

          {/* Certification bonuses */}
          <div className="space-y-1.5">
            <h4 className="font-semibold text-foreground">Certification bonuses (on top of the 1,000-point baseline)</h4>
            <div className="grid sm:grid-cols-2 gap-2">
              <div className="rounded-md border border-green-600/30 bg-green-50/50 dark:bg-green-950/20 px-3 py-2 text-xs space-y-0.5">
                <p className="font-semibold text-green-800 dark:text-green-300">🛡 Cyber Essentials — +100 bonus pts</p>
                <p className="text-muted-foreground">All Cyber Essentials-mapped questions must be scored <strong>4 or 5</strong>. All-or-nothing — no partial credit. Achieving this unlocks the UK government&apos;s baseline certification standard.</p>
              </div>
              <div className="rounded-md border border-emerald-600/30 bg-emerald-50/50 dark:bg-emerald-950/20 px-3 py-2 text-xs space-y-0.5">
                <p className="font-semibold text-emerald-800 dark:text-emerald-300">🛡 Cyber Essentials Plus — +150 bonus pts</p>
                <p className="text-muted-foreground">All CE+-mapped questions must be scored <strong>4 or 5</strong>. CE+ involves independent technical verification and represents a higher assurance level than CE alone.</p>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">Maximum possible score = <strong>1,250</strong> (1,000 baseline + 100 CE + 150 CE+)</p>
          </div>

          {/* Org type benchmarks */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground">Benchmark scores by organisation type</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="border px-2 py-1 text-left font-semibold">Organisation type</th>
                    <th className="border px-2 py-1 text-center font-semibold">Typical</th>
                    <th className="border px-2 py-1 text-center font-semibold text-lime-700 dark:text-lime-400">Good</th>
                    <th className="border px-2 py-1 text-center font-semibold text-green-700 dark:text-green-400">Excellent</th>
                  </tr>
                </thead>
                <tbody>
                  {orgBenchmarks.map((r) => (
                    <tr key={r.type} className="even:bg-muted/20">
                      <td className="border px-2 py-1 font-medium">{r.type}</td>
                      <td className="border px-2 py-1 text-center text-muted-foreground">{r.typical}</td>
                      <td className="border px-2 py-1 text-center text-lime-700 dark:text-lime-400 font-medium">{r.good}</td>
                      <td className="border px-2 py-1 text-center text-green-700 dark:text-green-400 font-medium">{r.excellent}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* UK Non-Profit reference */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground">Unleashed view — UK Charity / Non-Profit assessment</h4>
            <p className="text-[11px] text-muted-foreground">
              These thresholds are loosely aligned to{" "}
              <strong className="text-foreground">Microsoft Secure Score</strong> benchmarks for the charity/non-profit
              sector. MS Secure Score measures similar control coverage across your Microsoft 365 environment; the
              ranges below reflect how organisations in this sector typically map across both tools.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="border px-2 py-1 text-left font-semibold">Score</th>
                    <th className="border px-2 py-1 text-left font-semibold">Assessment</th>
                  </tr>
                </thead>
                <tbody>
                  {nonProfitBands.map((r) => (
                    <tr key={r.range} className="even:bg-muted/20">
                      <td className={cn("border px-2 py-1 font-semibold tabular-nums whitespace-nowrap", r.color)}>{r.range}</td>
                      <td className="border px-2 py-1 text-muted-foreground">{r.label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

function ScorePicker({
  value,
  saving,
  onChange,
}: {
  value: number | null;
  saving: boolean;
  onChange: (score: number) => void;
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      {[1, 2, 3, 4, 5].map((n) => {
        const selected = value === n;
        const band = getAnswerBand(n)!;
        return (
          <Button
            key={n}
            type="button"
            size="icon-sm"
            variant={selected ? "default" : "outline"}
            disabled={saving}
            onClick={() => onChange(n)}
            className={cn(
              "size-7 text-xs font-semibold",
              selected && band === "black" && "bg-slate-900 hover:bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:hover:bg-slate-100 dark:text-slate-900 dark:border-slate-100",
              selected && band === "red" && "bg-red-600 hover:bg-red-600 text-white border-red-600",
              selected && band === "orange" && "bg-orange-500 hover:bg-orange-500 text-white border-orange-500",
              selected && band === "green" && "bg-green-600 hover:bg-green-600 text-white border-green-600"
            )}
          >
            {n}
          </Button>
        );
      })}
    </div>
  );
}
