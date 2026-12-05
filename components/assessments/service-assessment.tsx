"use client";

import * as React from "react";
import { Loader2, Plus, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  assessmentQuestionReference,
  assessmentSourceLinks,
  assessmentSourceUrl,
  type ServiceAssessmentDefinition,
  type ServiceAssessmentQuestion,
} from "@/lib/service-assessments";
import type { ServiceAssessmentReportAnswer } from "@/lib/service-assessment-pptx";
import {
  EMPTY_MSP_EXTRAS,
  M365_PILLARS,
  M365_TENANT_FIELDS,
  MSP_IMPORTANCE,
  MSP_ORGANISATION_FIELDS,
  MSP_POSITIONS,
  MSP_SCORE_GUIDANCE,
  MSP_SERVICE_CATEGORIES,
  MSP_SERVICE_OUTCOMES,
  SPECIALIST_META_KEY,
  calculateM365Scenario,
  createM365Improvement,
  createMspServiceRow,
  emptyM365SpecialistData,
  emptyMspSpecialistData,
  formatGbp,
  parseM365SpecialistData,
  parseMspExtras,
  parseMspSpecialistData,
  summariseMspServices,
  type M365SpecialistData,
  type MspQuestionExtras,
  type MspServiceRow,
  type MspSpecialistData,
} from "@/lib/specialist-assessments";

interface AnswerRecord extends ServiceAssessmentReportAnswer {
  id?: string;
}

const STATUS_OPTIONS = ["not-assessed", "pass", "partial", "fail", "not-applicable"] as const;
const COMPLIANCE_STATUS_OPTIONS = ["not-assessed", "excellent", "pass", "review", "fail"] as const;
const COMPLIANCE_ASSESSMENTS = new Set([
  "cyber-essentials-pre-assessment",
  "cyber-essentials-plus",
  "iso-27001",
  "cis-controls",
]);

function answerChoices(question: ServiceAssessmentQuestion) {
  return (question.sourceCells?.slice(7) ?? []).map((value) => value.trim()).filter(Boolean);
}

function complianceGradeGuidance(
  definition: ServiceAssessmentDefinition,
  question: ServiceAssessmentQuestion,
) {
  const subject = question.prompt.replace(/\?+\s*$/, "");
  if (definition.id === "cyber-essentials-pre-assessment") {
    return [
      {
        grade: "Excellent",
        className: "border-emerald-300 bg-emerald-50 text-emerald-950",
        description: "The answer fully satisfies every applicable NCSC v3.3 requirement and every mandatory point in the supplied Danzell/IASME guidance across the complete declared scope. Current objective evidence demonstrates consistent operation plus proactive validation, monitoring or improvement beyond the certification minimum.",
      },
      {
        grade: "Pass",
        className: "border-green-200 bg-green-50 text-green-950",
        description: "The answer is complete, accurate and consistent with the supplied Danzell/IASME guidance. Every applicable mandatory requirement in NCSC v3.3—including scope, coverage, technical thresholds and required timeframes—is met, with sufficient evidence for an assessor to validate the response.",
      },
      {
        grade: "Review",
        className: "border-amber-300 bg-amber-50 text-amber-950",
        description: "The answer may broadly align with NCSC v3.3 but is incomplete, ambiguous, inconsistently applied across scope or not yet supported by enough evidence. It must be clarified or validated before it can be treated as a passing answer.",
      },
      {
        grade: "Fail",
        className: "border-red-300 bg-red-50 text-red-950",
        description: "One or more applicable mandatory NCSC v3.3 requirements are not met, including any specified automatic-failure condition, required coverage or timeframe. The answer conflicts with the Danzell guidance, excludes required scope or identifies a control gap that prevents certification.",
      },
    ] as const;
  }
  return [
    {
      grade: "Excellent",
      className: "border-emerald-300 bg-emerald-50 text-emerald-950",
      description: `${subject} is fully implemented across the complete scope, centrally governed or enforced, supported by current objective evidence, regularly tested or monitored, and proactively improved. No material exceptions remain.`,
    },
    {
      grade: "Pass",
      className: "border-green-200 bg-green-50 text-green-950",
      description: `${subject} meets the requirement across the stated scope, is documented and consistently operating, and has sufficient current evidence. Only minor enhancements may remain.`,
    },
    {
      grade: "Review",
      className: "border-amber-300 bg-amber-50 text-amber-950",
      description: `Some relevant control or process exists, but coverage, consistency, scope or evidence for "${subject}" is incomplete, outdated or uncertain. Further validation or improvement is required.`,
    },
    {
      grade: "Fail",
      className: "border-red-300 bg-red-50 text-red-950",
      description: `${subject} is absent, materially ineffective, outside the required scope, or cannot be supported by reliable evidence. The requirement is not currently met and remediation is required.`,
    },
  ] as const;
}

const specialistInput = "mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900";
const specialistLabel = "text-xs font-black uppercase tracking-wide text-slate-500";

function MspSpecialistPanel({
  data,
  onChange,
  onSave,
  saving,
  sections,
}: {
  data: MspSpecialistData;
  onChange: (data: MspSpecialistData) => void;
  onSave: () => void;
  saving: boolean;
  sections: string[];
}) {
  const summary = summariseMspServices(data.services);
  const updateService = (id: string, patch: Partial<MspServiceRow>) =>
    onChange({ ...data, services: data.services.map((service) => service.id === id ? { ...service, ...patch } : service) });
  const serviceFields: Array<[keyof MspServiceRow, string, string]> = [
    ["name", "Service", "text"],
    ["supplier", "Supplier", "text"],
    ["product", "Product / SKU", "text"],
    ["owner", "Service owner", "text"],
    ["criticality", "Business criticality", "text"],
    ["quantityPurchased", "Quantity purchased", "number"],
    ["quantityAssigned", "Quantity assigned", "number"],
    ["quantityUsed", "Quantity used", "number"],
    ["unitCost", "Unit cost / month (£)", "number"],
    ["monthlyCost", "Monthly cost (£)", "number"],
    ["annualCost", "Annual cost (£)", "number"],
    ["oneOffCost", "One-off cost (£)", "number"],
    ["renewalDate", "Renewal date", "date"],
    ["noticePeriod", "Notice period", "text"],
    ["endOfSupport", "End of support", "date"],
  ];

  return (
    <div className="space-y-5">
      <Card className="border-violet-200 bg-violet-50/60 shadow-lg">
        <CardHeader>
          <CardTitle>Organisation and assessment context</CardTitle>
          <CardDescription>Capture the review scope, accountable contacts, supplier context and known concerns.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {MSP_ORGANISATION_FIELDS.map(([key, label], index) => (
            <label key={key} className={index >= 8 ? "md:col-span-2 xl:col-span-3" : ""}>
              <span className={specialistLabel}>{label}</span>
              {index >= 8 ? (
                <Textarea
                  className="mt-1 min-h-24 bg-white"
                  value={data.organisation[key] ?? ""}
                  onChange={(event) => onChange({ ...data, organisation: { ...data.organisation, [key]: event.target.value } })}
                />
              ) : (
                <input
                  className={specialistInput}
                  type={key === "assessmentDate" ? "date" : ["users", "sites"].includes(key) ? "number" : "text"}
                  value={data.organisation[key] ?? ""}
                  onChange={(event) => onChange({ ...data, organisation: { ...data.organisation, [key]: event.target.value } })}
                />
              )}
            </label>
          ))}
        </CardContent>
      </Card>

      <Card className="border-cyan-200 bg-cyan-50/50 shadow-lg">
        <CardHeader>
          <CardTitle>Section supporting data</CardTitle>
          <CardDescription>Record the operational figures, contract evidence and contextual data that support the scored answers.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          {sections.map((section) => (
            <label key={section}>
              <span className={specialistLabel}>{section}</span>
              <Textarea
                className="mt-1 min-h-24 bg-white"
                value={data.sectionNotes[section] ?? ""}
                onChange={(event) => onChange({ ...data, sectionNotes: { ...data.sectionNotes, [section]: event.target.value } })}
                placeholder="Supporting data, service levels, volumes, contract facts and evidence..."
              />
            </label>
          ))}
        </CardContent>
      </Card>

      <Card className="border-pink-200 bg-pink-50/40 shadow-lg">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Service, product and cost register</CardTitle>
              <CardDescription>Add each supplier service, licence, product and contract. Commercial totals and optimisation flags update automatically.</CardDescription>
            </div>
            <Button type="button" onClick={() => onChange({ ...data, services: [...data.services, createMspServiceRow()] })} className="gap-2">
              <Plus className="size-4" /> Add service
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Monthly recurring", formatGbp(summary.monthly)],
              ["Annual recurring", formatGbp(summary.annualRecurring)],
              ["First-year cost", formatGbp(summary.firstYear)],
              ["Three-year cost", formatGbp(summary.threeYear)],
              ["Unused licence cost", formatGbp(summary.unusedLicenceCost)],
              ["Unknown costs", String(summary.unknownCosts.length)],
              ["Renewing within 6 months", String(summary.renewingSoon.length)],
              ["End of support within 12 months", String(summary.endOfSupport.length)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white p-3">
                <p className={specialistLabel}>{label}</p>
                <p className="mt-1 text-xl font-black text-slate-950">{value}</p>
              </div>
            ))}
          </div>

          {data.services.map((service, index) => (
            <details key={service.id} className="rounded-xl border border-slate-200 bg-white p-4" open={index === data.services.length - 1 && !service.name}>
              <summary className="cursor-pointer font-black text-slate-900">
                {service.name || service.product || `Service ${index + 1}`}
                <span className="ml-2 text-sm font-semibold text-slate-500">· {service.category}{service.outcome ? ` · ${service.outcome}` : ""}</span>
              </summary>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <label>
                  <span className={specialistLabel}>Category</span>
                  <select className={specialistInput} value={service.category} onChange={(event) => updateService(service.id, { category: event.target.value })}>
                    {MSP_SERVICE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
                {serviceFields.map(([key, label, type]) => (
                  <label key={key}>
                    <span className={specialistLabel}>{label}</span>
                    <input className={specialistInput} type={type} step={type === "number" ? "any" : undefined} value={service[key]} onChange={(event) => updateService(service.id, { [key]: event.target.value })} />
                  </label>
                ))}
                <label>
                  <span className={specialistLabel}>Supplier outcome</span>
                  <select className={specialistInput} value={service.outcome} onChange={(event) => updateService(service.id, { outcome: event.target.value })}>
                    <option value="">Select...</option>
                    {MSP_SERVICE_OUTCOMES.map((outcome) => <option key={outcome}>{outcome}</option>)}
                  </select>
                </label>
              </div>
              <label className="mt-3 block">
                <span className={specialistLabel}>Description and notes</span>
                <Textarea className="mt-1 bg-white" value={service.notes} onChange={(event) => updateService(service.id, { notes: event.target.value })} />
              </label>
              <Button type="button" variant="ghost" className="mt-2 gap-2 text-red-600" onClick={() => onChange({ ...data, services: data.services.filter((item) => item.id !== service.id) })}>
                <Trash2 className="size-4" /> Remove service
              </Button>
            </details>
          ))}
          {data.services.length === 0 && <p className="rounded-xl bg-white p-4 text-sm font-semibold text-slate-500">No supplier services have been added.</p>}

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <p className={specialistLabel}>Commercial optimisation flags</p>
              <p className="mt-2">Possible duplicates: {summary.duplicates.join(", ") || "none"}</p>
              <p>Unknown renewal dates: {summary.unknownRenewals.length}</p>
              <p>Unused licence cost: {formatGbp(summary.unusedLicenceCost)}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <p className={specialistLabel}>Annual recurring spend by category</p>
              {summary.byCategory.map((item) => <p key={item.category} className="mt-1 flex justify-between"><span>{item.category} ({item.count})</span><strong>{formatGbp(item.annual)}</strong></p>)}
              {summary.byCategory.length === 0 && <p className="mt-2 text-slate-500">No cost data recorded.</p>}
            </div>
          </div>
          <div className="flex justify-end">
            <Button onClick={onSave} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save specialist data
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-emerald-200 bg-emerald-50/50">
        <CardHeader>
          <CardTitle>MSP scoring guide</CardTitle>
          <CardDescription>Scores are weighted by section. A zero represents a critical gap and should cap the overall conclusion at an attention state.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 lg:grid-cols-2">
          {MSP_SCORE_GUIDANCE.map((item) => (
            <div key={item.score} className="rounded-lg border border-emerald-200 bg-white p-3">
              <p className="font-black">{item.score}/5 · {item.label}</p>
              <p className="mt-1 text-sm text-slate-600">{item.description}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function M365SpecialistPanel({
  data,
  onChange,
  onSave,
  saving,
}: {
  data: M365SpecialistData;
  onChange: (data: M365SpecialistData) => void;
  onSave: () => void;
  saving: boolean;
}) {
  const scenario = calculateM365Scenario(data);
  const updateImprovement = (id: string, patch: Record<string, string>) =>
    onChange({ ...data, improvements: data.improvements.map((item) => item.id === id ? { ...item, ...patch } : item) });
  const scoreFields = [
    ["currentPoints", "Current points"],
    ["maximumPoints", "Maximum available points"],
    ["licenceScore", "Current licence score"],
    ["achievableScore", "Achievable score"],
    ["plannedScore", "Planned score"],
  ] as const;

  return (
    <div className="space-y-5">
      <Card className="border-violet-200 bg-violet-50/60 shadow-lg">
        <CardHeader>
          <CardTitle>Tenant overview and Microsoft Secure Score</CardTitle>
          <CardDescription>Combine tenant context and Microsoft Secure Score data with the detailed hardening assessment.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {M365_TENANT_FIELDS.map(([key, label], index) => (
              <label key={key} className={index === M365_TENANT_FIELDS.length - 1 ? "md:col-span-2 xl:col-span-3" : ""}>
                <span className={specialistLabel}>{label}</span>
                {index === M365_TENANT_FIELDS.length - 1 ? (
                  <Textarea className="mt-1 bg-white" value={data.tenant[key] ?? ""} onChange={(event) => onChange({ ...data, tenant: { ...data.tenant, [key]: event.target.value } })} />
                ) : (
                  <input className={specialistInput} type={key === "assessmentDate" ? "date" : "text"} value={data.tenant[key] ?? ""} onChange={(event) => onChange({ ...data, tenant: { ...data.tenant, [key]: event.target.value } })} />
                )}
              </label>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
            {scoreFields.map(([key, label]) => (
              <label key={key}>
                <span className={specialistLabel}>{label}</span>
                <input className={specialistInput} type="number" min="0" step="any" value={data.secureScore[key] ?? ""} onChange={(event) => onChange({ ...data, secureScore: { ...data.secureScore, [key]: event.target.value } })} />
              </label>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ["Current Secure Score", scenario.currentPercent],
              ["After priority improvements", scenario.priorityPercent],
              ["After all improvements", scenario.allPercent],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className={specialistLabel}>{label}</p>
                <p className="mt-1 text-2xl font-black text-slate-950">{Number(value).toFixed(1)}%</p>
              </div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead><tr className="text-left text-xs font-black uppercase tracking-wide text-slate-500"><th className="p-2">Pillar</th><th className="p-2">Current points</th><th className="p-2">Available points</th><th className="p-2">Comments</th></tr></thead>
              <tbody>
                {M365_PILLARS.map((pillar) => (
                  <tr key={pillar} className="border-t border-slate-200">
                    <td className="p-2 font-black">{pillar}</td>
                    <td className="p-2"><input className={specialistInput} type="number" value={data.secureScore[`${pillar}Current`] ?? ""} onChange={(event) => onChange({ ...data, secureScore: { ...data.secureScore, [`${pillar}Current`]: event.target.value } })} /></td>
                    <td className="p-2"><input className={specialistInput} type="number" value={data.secureScore[`${pillar}Available`] ?? ""} onChange={(event) => onChange({ ...data, secureScore: { ...data.secureScore, [`${pillar}Available`]: event.target.value } })} /></td>
                    <td className="p-2"><input className={specialistInput} value={data.secureScore[`${pillar}Comments`] ?? ""} onChange={(event) => onChange({ ...data, secureScore: { ...data.secureScore, [`${pillar}Comments`]: event.target.value } })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="border-pink-200 bg-pink-50/40 shadow-lg">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Prioritised improvement register</CardTitle>
              <CardDescription>Record Microsoft Secure Score actions, risk, predicted points, implementation detail, evidence, owner and delivery status.</CardDescription>
            </div>
            <Button type="button" onClick={() => onChange({ ...data, improvements: [...data.improvements, createM365Improvement()] })} className="gap-2">
              <Plus className="size-4" /> Add improvement
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.improvements.map((item, index) => (
            <details key={item.id} className="rounded-xl border border-slate-200 bg-white p-4" open={index === data.improvements.length - 1 && !item.action}>
              <summary className="cursor-pointer font-black text-slate-900">
                {item.action || `Improvement ${index + 1}`} <span className="ml-2 text-sm font-semibold text-slate-500">· {item.risk} · {item.status}</span>
              </summary>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {[
                  ["action", "Secure Score action", "text"],
                  ["category", "Category", "text"],
                  ["currentPoints", "Current points", "number"],
                  ["maximumPoints", "Maximum points", "number"],
                  ["expectedPoints", "Expected points", "number"],
                  ["risk", "Security risk", "text"],
                  ["tier", "Microsoft tier", "text"],
                  ["effort", "Implementation effort", "text"],
                  ["userImpact", "User impact", "text"],
                  ["owner", "Owner", "text"],
                  ["status", "Status", "text"],
                  ["targetDate", "Target date", "date"],
                ].map(([key, label, type]) => (
                  <label key={key}>
                    <span className={specialistLabel}>{label}</span>
                    <input className={specialistInput} type={type} value={item[key as keyof typeof item]} onChange={(event) => updateImprovement(item.id, { [key]: event.target.value })} />
                  </label>
                ))}
              </div>
              <div className="mt-3 grid gap-3 lg:grid-cols-2">
                {[
                  ["currentConfiguration", "Current configuration"],
                  ["finding", "Finding"],
                  ["riskDetail", "Risk / why this matters"],
                  ["recommendation", "Recommended improvement"],
                  ["implementationNotes", "Implementation notes"],
                  ["evidence", "Evidence"],
                  ["customerComments", "Customer comments"],
                ].map(([key, label]) => (
                  <label key={key}>
                    <span className={specialistLabel}>{label}</span>
                    <Textarea className="mt-1 bg-white" value={item[key as keyof typeof item]} onChange={(event) => updateImprovement(item.id, { [key]: event.target.value })} />
                  </label>
                ))}
              </div>
              <Button type="button" variant="ghost" className="mt-2 gap-2 text-red-600" onClick={() => onChange({ ...data, improvements: data.improvements.filter((improvement) => improvement.id !== item.id) })}>
                <Trash2 className="size-4" /> Remove improvement
              </Button>
            </details>
          ))}
          {data.improvements.length === 0 && <p className="rounded-xl bg-white p-4 text-sm font-semibold text-slate-500">No improvement actions have been added.</p>}
          <div className="flex justify-end">
            <Button onClick={onSave} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save specialist data
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function ServiceAssessment({
  definition,
  clientId,
  scopeId,
  siteId,
  clientName,
  siteName,
  initialAnswers,
}: {
  definition: ServiceAssessmentDefinition;
  clientId: string;
  scopeId: string;
  siteId: string | null;
  clientName: string;
  siteName: string | null;
  initialAnswers: AnswerRecord[];
}) {
  const [answers, setAnswers] = React.useState<Record<string, AnswerRecord>>(() =>
    Object.fromEntries(initialAnswers.map((answer) => [answer.questionKey, answer])),
  );
  const [mspData, setMspData] = React.useState<MspSpecialistData>(() =>
    definition.id === "msp-supplier-review"
      ? parseMspSpecialistData(initialAnswers.find((answer) => answer.questionKey === SPECIALIST_META_KEY)?.answer)
      : emptyMspSpecialistData(),
  );
  const [m365Data, setM365Data] = React.useState<M365SpecialistData>(() =>
    definition.id === "m365-hardening"
      ? parseM365SpecialistData(initialAnswers.find((answer) => answer.questionKey === SPECIALIST_META_KEY)?.answer)
      : emptyM365SpecialistData(),
  );
  const [savingKey, setSavingKey] = React.useState<string | null>(null);
  const complianceMode = COMPLIANCE_ASSESSMENTS.has(definition.id);
  const mspMode = definition.id === "msp-supplier-review";
  const m365Mode = definition.id === "m365-hardening";
  const cisMode = definition.id === "cis-controls";
  const sourceLinks = assessmentSourceLinks(definition);
  const sections = [...new Set(definition.questions.map((question) => question.section))];
  const completed = definition.questions.filter((question) => {
    const answer = answers[question.id];
    return Boolean(answer?.answer || answer?.status || answer?.evidence || answer?.notes || answer?.score != null);
  }).length;

  function update(questionKey: string, patch: Partial<AnswerRecord>) {
    setAnswers((current) => ({
      ...current,
      [questionKey]: Object.assign({
        questionKey,
        answer: null,
        score: null,
        status: null,
        evidence: null,
        notes: null,
      }, current[questionKey], patch, { questionKey }),
    }));
  }

  async function persist(questionKey: string, record: AnswerRecord) {
    setSavingKey(questionKey);
    try {
      const response = await fetch("/api/service-assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scopeId,
          clientId,
          siteId,
          assessmentKey: definition.id,
          ...record,
          questionKey,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The answer could not be saved.");
      update(questionKey, payload);
      toast.success("Assessment answer saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The answer could not be saved.");
    } finally {
      setSavingKey(null);
    }
  }

  async function save(questionKey: string) {
    await persist(questionKey, answers[questionKey] ?? {
      questionKey,
      answer: null,
      score: null,
      status: null,
      evidence: null,
      notes: null,
    });
  }

  async function saveSpecialistData() {
    const record: AnswerRecord = {
      questionKey: SPECIALIST_META_KEY,
      answer: JSON.stringify(mspMode ? mspData : m365Data),
      score: null,
      status: null,
      evidence: mspMode
        ? "Organisation context, section supporting data and the service, product and cost register."
        : "Tenant context, Microsoft Secure Score data and the prioritised improvement register.",
      notes: "Specialist Audit Builder assessment data.",
    };
    setAnswers((current) => ({ ...current, [SPECIALIST_META_KEY]: record }));
    await persist(SPECIALIST_META_KEY, record);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[30px] bg-[#071A3F] p-6 text-white shadow-2xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-4xl">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-300">{definition.sourceLabel}</p>
            <h1 className="mt-2 font-heading text-3xl font-black tracking-tight">{definition.title}</h1>
            <p className="mt-2 text-sm font-semibold text-slate-300">{siteName ? `${clientName} - ${siteName}` : clientName}</p>
            <p className="mt-4 text-sm leading-6 text-slate-200">{definition.description}</p>
            {sourceLinks.length > 0 && (
              <div className="mt-4 flex flex-col gap-1 text-xs font-bold text-cyan-200">
                {sourceLinks.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                    {source.label}
                  </a>
                ))}
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-3">
            <Badge className="bg-white/10 text-white">{completed}/{definition.questions.length} answered</Badge>
          </div>
        </div>
      </div>

      {mspMode && (
        <MspSpecialistPanel
          data={mspData}
          onChange={setMspData}
          onSave={saveSpecialistData}
          saving={savingKey === SPECIALIST_META_KEY}
          sections={sections}
        />
      )}

      {m365Mode && (
        <M365SpecialistPanel
          data={m365Data}
          onChange={setM365Data}
          onSave={saveSpecialistData}
          saving={savingKey === SPECIALIST_META_KEY}
        />
      )}

      {cisMode && (
        <section className="rounded-[28px] border border-violet-200 bg-[linear-gradient(120deg,#effaff,#f6f0ff,#fff1f8)] p-5 shadow-lg">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-violet-700">CIS Controls v8.1</p>
            <h2 className="mt-2 font-heading text-2xl font-black tracking-tight text-[#071A3F]">CIS implementation levels</h2>
            <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
              The full assessment contains the exact Audit Builder question structure: one Level 1, Level 2 and Level 3 question for each of the 18 CIS Controls. Excellent and Pass are passing grades; Review and Fail require follow-up.
            </p>
          </div>
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            {([
              { level: 1, title: "CIS Level 1 · IG1", description: "Foundational cyber hygiene and essential safeguards.", colour: "border-cyan-300 bg-cyan-50 text-cyan-950" },
              { level: 2, title: "CIS Level 2 · IG2", description: "Managed, measured and consistently governed controls.", colour: "border-violet-300 bg-violet-50 text-violet-950" },
              { level: 3, title: "CIS Level 3 · IG3", description: "Advanced, threat-led testing and continuous improvement.", colour: "border-pink-300 bg-pink-50 text-pink-950" },
            ] as const).map((item) => {
              const questions = definition.questions.filter((question) => question.tier === item.level);
              const statuses = questions.map((question) => answers[question.id]?.status?.toLowerCase() ?? "not-assessed");
              const passing = statuses.filter((status) => status === "excellent" || status === "pass").length;
              const review = statuses.filter((status) => status === "review" || status === "partial").length;
              const fail = statuses.filter((status) => status === "fail").length;
              return (
                <div key={item.level} className={`rounded-2xl border p-4 ${item.colour}`}>
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-heading text-lg font-black">{item.title}</h3>
                    <Badge className="bg-white/80 text-[#071A3F]">{questions.length} questions</Badge>
                  </div>
                  <p className="mt-2 min-h-10 text-xs font-semibold leading-5 opacity-80">{item.description}</p>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white/80 p-2">
                      <p className="text-lg font-black text-emerald-700">{passing}</p>
                      <p className="text-[10px] font-black uppercase text-slate-500">Passing</p>
                    </div>
                    <div className="rounded-xl bg-white/80 p-2">
                      <p className="text-lg font-black text-amber-600">{review}</p>
                      <p className="text-[10px] font-black uppercase text-slate-500">Review</p>
                    </div>
                    <div className="rounded-xl bg-white/80 p-2">
                      <p className="text-lg font-black text-red-700">{fail}</p>
                      <p className="text-[10px] font-black uppercase text-slate-500">Fail</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {sections.map((section) => (
        <section key={section} className="space-y-3">
          <div>
            <h2 className="font-heading text-2xl font-black tracking-tight text-slate-950">{section}</h2>
            <p className="text-sm text-slate-500">
              {definition.questions.filter((question) => question.section === section).length} assessment item(s)
            </p>
          </div>
          {definition.questions.filter((question) => question.section === section).map((question) => {
            const answer = answers[question.id] ?? {
              questionKey: question.id,
              answer: null,
              score: null,
              status: null,
              evidence: null,
              notes: null,
            };
            const choices = answerChoices(question);
            const yesNo = /yes\s*\/?\s*no/i.test(question.answerType ?? "");
            const multipleChoice = /multiple choice/i.test(question.answerType ?? "") && choices.length > 0;
            const sourceReference = assessmentQuestionReference(definition, question);
            const sourceUrl = assessmentSourceUrl(definition);
            const mspExtras = mspMode ? parseMspExtras(answer.answer) : EMPTY_MSP_EXTRAS;

            return (
              <Card key={question.id} className="border-slate-200 bg-white/90 shadow-lg">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="max-w-5xl">
                      <CardTitle>{question.prompt}</CardTitle>
                      {definition.id === "cyber-essentials-pre-assessment" && (
                        <p className="mt-3 text-[11px] font-black uppercase tracking-wide text-slate-500">
                          Supplied Danzell / IASME answer and passing guidance
                        </p>
                      )}
                      <CardDescription className="mt-2 whitespace-pre-wrap">{question.evidencePrompt}</CardDescription>
                      {complianceMode && (
                        <p className="mt-3 text-xs font-black text-[#0A5CAE]">
                          Source:{" "}
                          {sourceUrl ? (
                            <a href={sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
                              {sourceReference}
                            </a>
                          ) : sourceReference}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {cisMode && question.tier && (
                        <Badge className={
                          question.tier === 1
                            ? "bg-cyan-100 text-cyan-950"
                            : question.tier === 2
                              ? "bg-violet-100 text-violet-950"
                              : "bg-pink-100 text-pink-950"
                        }>
                          CIS Level {question.tier} (IG{question.tier})
                        </Badge>
                      )}
                      {question.answerType && <Badge variant="outline">{question.answerType}</Badge>}
                      {question.sourceRow && <Badge variant="outline">Workbook row {question.sourceRow}</Badge>}
                    </div>
                  </div>
                  {question.guidance && (
                    <p className="mt-3 whitespace-pre-wrap rounded-xl bg-cyan-50 p-3 text-xs font-semibold text-cyan-950">
                      {question.guidance}
                    </p>
                  )}
                  {complianceMode && (
                    <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <summary className="cursor-pointer text-xs font-black uppercase tracking-wide text-slate-700">
                        Assessor grading guidance
                      </summary>
                      <p className="mt-2 text-xs font-semibold text-slate-600">
                        Judge the complete stated scope using current, objective evidence. Excellent and Pass are both passing grades; Review and Fail require follow-up.
                      </p>
                      <div className="mt-3 grid gap-2 lg:grid-cols-2">
                        {complianceGradeGuidance(definition, question).map((item) => (
                          <div key={item.grade} className={`rounded-lg border p-3 ${item.className}`}>
                            <p className="text-xs font-black uppercase tracking-wide">{item.grade}</p>
                            <p className="mt-1 text-xs font-semibold leading-5">{item.description}</p>
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  {definition.scoring === "maturity" ? (
                    <div>
                      <label className="text-xs font-black uppercase tracking-wide text-slate-500">Score</label>
                      <Select
                        value={answer.score == null ? "unanswered" : String(answer.score)}
                        onValueChange={(value) => update(question.id, { score: value === "unanswered" ? null : Number(value) })}
                      >
                        <SelectTrigger className="mt-1 w-full sm:w-72"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unanswered">Not assessed</SelectItem>
                          {[0, 1, 2, 3, 4, 5].map((score) => <SelectItem key={score} value={String(score)}>{score}/5</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : definition.scoring === "status" ? (
                    <div className="space-y-4">
                      <div>
                        <label className="text-xs font-black uppercase tracking-wide text-slate-500">Result</label>
                        <Select value={answer.status ?? "not-assessed"} onValueChange={(status) => update(question.id, { status })}>
                          <SelectTrigger className="mt-1 w-full sm:w-72"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {(complianceMode ? COMPLIANCE_STATUS_OPTIONS : STATUS_OPTIONS).map((status) => (
                              <SelectItem key={status} value={status}>
                                {status.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {complianceMode && (
                        <div>
                          <label className="text-xs font-black uppercase tracking-wide text-slate-500">Manual answer / wording</label>
                          <Textarea
                            className="mt-1 min-h-24"
                            value={answer.answer ?? ""}
                            onChange={(event) => update(question.id, { answer: event.target.value })}
                          />
                        </div>
                      )}
                    </div>
                  ) : yesNo || multipleChoice ? (
                    <div>
                      <label className="text-xs font-black uppercase tracking-wide text-slate-500">Answer</label>
                      <Select value={answer.answer ?? "unanswered"} onValueChange={(value) => update(question.id, { answer: value === "unanswered" ? null : value })}>
                        <SelectTrigger className="mt-1 w-full"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unanswered">Not answered</SelectItem>
                          {(yesNo ? ["Yes", "No"] : choices).map((choice) => <SelectItem key={choice} value={choice}>{choice}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  ) : (
                    <div>
                      <label className="text-xs font-black uppercase tracking-wide text-slate-500">Answer</label>
                      <Textarea
                        className="mt-1 min-h-24"
                        value={answer.answer ?? ""}
                        onChange={(event) => update(question.id, { answer: event.target.value })}
                      />
                    </div>
                  )}
                  {mspMode && (
                    <div className="space-y-4 rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <label className={specialistLabel}>Importance</label>
                          <Select
                            value={mspExtras.importance || "unanswered"}
                            onValueChange={(value) => update(question.id, {
                              answer: JSON.stringify({ ...mspExtras, importance: value === "unanswered" ? "" : value ?? "" } satisfies MspQuestionExtras),
                            })}
                          >
                            <SelectTrigger className="mt-1 bg-white"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unanswered">Not recorded</SelectItem>
                              {MSP_IMPORTANCE.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className={specialistLabel}>Current position</label>
                          <Select
                            value={mspExtras.position || "unanswered"}
                            onValueChange={(value) => update(question.id, {
                              answer: JSON.stringify({ ...mspExtras, position: value === "unanswered" ? "" : value ?? "" } satisfies MspQuestionExtras),
                            })}
                          >
                            <SelectTrigger className="mt-1 bg-white"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="unanswered">Not recorded</SelectItem>
                              {MSP_POSITIONS.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div className="grid gap-4 lg:grid-cols-2">
                        {[
                          ["risk", "Risk / issue"],
                          ["recommendation", "Recommendation"],
                          ["futureRequirement", "Future requirement"],
                          ["customerComments", "Customer comments"],
                        ].map(([key, label]) => (
                          <label key={key}>
                            <span className={specialistLabel}>{label}</span>
                            <Textarea
                              className="mt-1 min-h-24 bg-white"
                              value={mspExtras[key as keyof MspQuestionExtras]}
                              onChange={(event) => update(question.id, {
                                answer: JSON.stringify({ ...mspExtras, [key]: event.target.value } satisfies MspQuestionExtras),
                              })}
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <label className="text-xs font-black uppercase tracking-wide text-slate-500">
                        {complianceMode ? "Justification / evidence" : "Evidence reviewed"}
                      </label>
                      <Textarea
                        className="mt-1 min-h-24"
                        value={answer.evidence ?? ""}
                        onChange={(event) => update(question.id, { evidence: event.target.value })}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-black uppercase tracking-wide text-slate-500">Assessor notes / actions</label>
                      <Textarea
                        className="mt-1 min-h-24"
                        value={answer.notes ?? ""}
                        onChange={(event) => update(question.id, { notes: event.target.value })}
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={() => save(question.id)} disabled={savingKey === question.id} className="gap-2">
                      {savingKey === question.id ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                      Save answer
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </section>
      ))}
    </div>
  );
}
