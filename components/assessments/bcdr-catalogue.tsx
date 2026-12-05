"use client";

import * as React from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  BCDR_SECTIONS,
  benchmarkFor,
  calculateBcdr,
  createBcdrApplication,
  formatGbp,
  gapText,
  hoursLabel,
  rtoRpo,
  sizeUnitKey,
  type BcdrApplication,
  type BcdrBenchmark,
  type BcdrBenchmarks,
  type BcdrCategory,
  type BcdrField,
} from "@/lib/bcdr-catalogue";

const inputClass =
  "w-full rounded-lg border border-[#D9E7F5] bg-white px-3 py-2 text-sm font-semibold text-slate-700";
const labelClass = "block text-[11px] font-black uppercase tracking-wide text-slate-500";

export function BcdrCatalogue({
  clientId,
  scopeId,
  siteId,
  clientName,
  siteName,
  initialApplications,
  initialBenchmarks,
}: {
  clientId: string;
  scopeId: string;
  siteId: string | null;
  clientName: string;
  siteName: string | null;
  initialApplications: BcdrApplication[];
  initialBenchmarks: BcdrBenchmarks;
}) {
  const [applications, setApplications] = React.useState(initialApplications);
  const [benchmarks, setBenchmarks] = React.useState(initialBenchmarks);
  const [activeId, setActiveId] = React.useState<string | null>(initialApplications[0]?.id ?? null);
  const [saving, setSaving] = React.useState(false);
  const active = applications.find((application) => application.id === activeId) ?? null;
  const calculations = applications.map((application) => calculateBcdr(application, benchmarks));
  const highRisk = applications.filter((application, index) =>
    application.risk === "Critical" ||
    application.risk === "High" ||
    calculations[index].gapRisk === "High",
  ).length;

  function update(id: string, patch: Record<string, string>) {
    setApplications((current) =>
      current.map((application) => application.id === id ? { ...application, ...patch } : application),
    );
  }

  function updateBenchmark(
    category: BcdrCategory,
    key: keyof BcdrBenchmark,
    value: string,
  ) {
    setBenchmarks((current) => ({
      ...current,
      [category]: { ...current[category], [key]: value },
    }));
  }

  function addApplication() {
    const application = createBcdrApplication();
    setApplications((current) => [...current, application]);
    setActiveId(application.id);
  }

  async function saveWorkbook() {
    setSaving(true);
    try {
      const response = await fetch("/api/service-assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scopeId,
          clientId,
          siteId,
          assessmentKey: "backup-business-continuity",
          questionKey: "__catalogue__",
          answer: JSON.stringify({ benchmarks, applications }),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The workbook could not be saved.");
      toast.success("Backup and continuity catalogue saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The workbook could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function renderField(application: BcdrApplication, field: BcdrField) {
    const value = application[field.key] ?? "";
    const set = (next: string) => update(application.id, { [field.key]: next });
    let control: React.ReactNode;
    if (field.type === "area") {
      control = <textarea className={inputClass} rows={3} value={value} onChange={(event) => set(event.target.value)} />;
    } else if (field.type === "yn" || field.type === "ynp" || field.type === "select") {
      const options = field.options ?? (field.type === "yn" ? ["Yes", "No"] : ["Yes", "Partially", "No"]);
      control = (
        <select className={inputClass} value={value} onChange={(event) => set(event.target.value)}>
          <option value="">Select...</option>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select>
      );
    } else if (field.type === "size") {
      control = (
        <div className="flex gap-2">
          <input className={inputClass} type="number" min="0" step="any" value={value} onChange={(event) => set(event.target.value)} />
          <select
            className="rounded-lg border border-[#D9E7F5] bg-white px-2 text-sm font-bold"
            value={application[sizeUnitKey(field.key)] || "GB"}
            onChange={(event) => update(application.id, { [sizeUnitKey(field.key)]: event.target.value })}
          >
            <option>MB</option>
            <option>GB</option>
            <option>TB</option>
          </select>
        </div>
      );
    } else {
      const type = field.type === "date" ? "date" : field.type === "text" ? "text" : "number";
      control = (
        <input
          className={inputClass}
          type={type}
          min={type === "number" ? "0" : undefined}
          step={type === "number" ? "any" : undefined}
          value={value}
          onChange={(event) => set(event.target.value)}
        />
      );
    }
    return (
      <label key={field.key} className={`${labelClass} ${field.type === "area" ? "md:col-span-2" : ""}`}>
        {field.label}
        <div className="mt-1">{control}</div>
      </label>
    );
  }

  const stat = (label: string, value: string) => (
    <div className="rounded-xl bg-white p-3 ring-1 ring-[#D9E7F5]">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-base font-black text-slate-900">{value}</p>
    </div>
  );

  const activeCalculation = active ? calculateBcdr(active, benchmarks) : null;
  const activeBenchmark = active ? benchmarkFor(active, benchmarks) : null;

  return (
    <div className="space-y-5">
      <section className="rounded-[30px] bg-[#071A3F] p-6 text-white shadow-2xl">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-300">Fractional CTO service</p>
        <h1 className="mt-2 font-heading text-3xl font-black tracking-tight">Backup, DR & Business Continuity Assessment</h1>
        <p className="mt-2 text-sm font-semibold text-slate-300">{siteName ? `${clientName} - ${siteName}` : clientName}</p>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-[#D9E7F5]">
        <div>
          <h2 className="font-heading text-2xl font-black tracking-tight">Recovery benchmark targets</h2>
          <p className="mt-2 text-sm font-semibold text-slate-600">
            Set the high-level target RTO and RPO once for Critical, Standard and Non-critical applications. Each application is then measured against its selected category.
          </p>
        </div>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-xs">
            <thead>
              <tr className="bg-[#071A3F] text-white">
                {["Category", "Local RTO", "Local RPO", "Cloud RTO", "Cloud RPO", "DR RTO", "DR RPO"].map((heading) => (
                  <th key={heading} className="px-3 py-2 font-black">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(["Critical", "Standard", "Non-critical"] as BcdrCategory[]).map((category) => (
                <tr key={category} className="border-b border-[#EAF1F8]">
                  <td className="px-3 py-2 font-black text-slate-900">{category}</td>
                  {(["locRto", "locRpo", "cldRto", "cldRpo", "drRto", "drRpo"] as (keyof BcdrBenchmark)[]).map((key) => (
                    <td key={key} className="px-2 py-2">
                      <input
                        className={inputClass}
                        type="number"
                        min="0"
                        step="any"
                        value={benchmarks[category][key]}
                        onChange={(event) => updateBenchmark(category, key, event.target.value)}
                        aria-label={`${category} ${key}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs font-semibold text-slate-500">All benchmark values are in hours.</p>
        </div>
      </section>

      <section className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-[#D9E7F5]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-heading text-2xl font-black tracking-tight">Backup, DR & Business Continuity Service Catalogue</h2>
            <p className="mt-2 max-w-4xl text-sm font-semibold leading-6 text-slate-600">
              Complete one concise record per application, assign its benchmark category and record the recovery results achieved through local, cloud/offsite and DR testing.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={addApplication} className="rounded-xl bg-[#B8157A] px-4 py-2 text-sm font-black text-white">
              + Add application
            </button>
            <button type="button" onClick={saveWorkbook} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#071A3F] px-4 py-2 text-sm font-black text-white disabled:opacity-50">
              {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {saving ? "Saving..." : "Save catalogue"}
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stat("Applications", String(applications.length))}
          {stat("High / critical risk", String(highRisk))}
          {stat("Annual protection cost", formatGbp(calculations.reduce((sum, calculation) => sum + calculation.annualProtection, 0)))}
          {stat("Upfront cost", formatGbp(calculations.reduce((sum, calculation) => sum + calculation.upfront, 0)))}
        </div>

        {applications.length === 0 ? (
          <p className="mt-5 rounded-2xl bg-[#F8FBFF] p-5 text-sm font-semibold text-slate-600">
            No applications yet. Add the first application to start the catalogue.
          </p>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-xs">
              <thead>
                <tr className="bg-[#071A3F] text-white">
                  {["Application", "Category", "Critical?", "Downtime cost", "Local achieved", "Cloud achieved", "DR achieved", "Annual cost", "Risk"].map((heading) => (
                    <th key={heading} className="px-2 py-2 font-black">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {applications.map((application, index) => {
                  const calculation = calculations[index];
                  const cells = [
                    application.name || "(unnamed)",
                    application.category || "—",
                    application.critical || "—",
                    calculation.costPerHour ? `${formatGbp(calculation.costPerHour)}/hr` : "—",
                    rtoRpo(application.locAchievedRto, application.locAchievedRpo),
                    rtoRpo(application.cldAchievedRto, application.cldAchievedRpo),
                    rtoRpo(application.drAchievedRto, application.drAchievedRpo),
                    calculation.annualProtection ? formatGbp(calculation.annualProtection) : "—",
                    application.risk || calculation.gapRisk,
                  ];
                  return (
                    <tr
                      key={application.id}
                      onClick={() => setActiveId(application.id)}
                      className={`cursor-pointer border-b border-[#EAF1F8] hover:bg-[#F2F8FF] ${application.id === activeId ? "bg-[#EEF4FF]" : ""}`}
                    >
                      {cells.map((cell, cellIndex) => (
                        <td key={cellIndex} className={`px-2 py-2 font-semibold ${cellIndex === 0 ? "font-black text-slate-900" : "text-slate-700"}`}>{cell}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {active && activeCalculation && (
        <section className="space-y-4 rounded-3xl bg-white p-6 shadow-xl ring-1 ring-[#D9E7F5]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-heading text-xl font-black">{active.name || "New application"}</h3>
            <button
              type="button"
              className="text-xs font-black text-red-600"
              onClick={() => {
                setApplications((current) => current.filter((application) => application.id !== active.id));
                setActiveId(null);
              }}
            >
              Remove application
            </button>
          </div>

          {BCDR_SECTIONS.map((section, index) => (
            <details key={section.id} open={index === 0} className="rounded-2xl border border-[#D9E7F5] bg-[#F8FBFF] p-4">
              <summary className="cursor-pointer text-sm font-black text-slate-800">
                {section.title} <span className="font-semibold text-slate-500">· {section.intro}</span>
              </summary>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                {section.fields.map((item) => renderField(active, item))}
              </div>
              {section.id === "impact" && (
                <div className="mt-4 grid gap-3 md:grid-cols-4">
                  {stat("Cost per hour", formatGbp(activeCalculation.costPerHour))}
                  {stat("Cost per day", formatGbp(activeCalculation.costPerDay))}
                  {stat("Max tolerable downtime", hoursLabel(active.mtd))}
                  {stat("Estimated outage cost", formatGbp(activeCalculation.outageCost))}
                </div>
              )}
              {section.id === "assessment" && (
                <div className="mt-4 grid gap-3 md:grid-cols-3 xl:grid-cols-5">
                  {stat("Monthly protection cost", formatGbp(activeCalculation.monthlyProtection))}
                  {stat("Annual protection cost", formatGbp(activeCalculation.annualProtection))}
                  {stat("Upfront cost", formatGbp(activeCalculation.upfront))}
                  {stat("Total first-year cost", formatGbp(activeCalculation.firstYear))}
                  {stat("Cost vs one day downtime", activeCalculation.costPerDay ? `${(activeCalculation.annualProtection / activeCalculation.costPerDay).toFixed(2)}x` : "—")}
                </div>
              )}
              {section.id === "assurance" && activeBenchmark && (
                <div className="mt-4 space-y-3">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[11px] font-black uppercase tracking-wide text-slate-500"><th>Recovery option</th><th>Target RTO</th><th>Target RPO</th><th>Achieved RTO</th><th>Achieved RPO</th></tr></thead>
                    <tbody className="font-semibold text-slate-700">
                      <tr><td>Local backup</td><td>{hoursLabel(activeBenchmark.locRto)}</td><td>{hoursLabel(activeBenchmark.locRpo)}</td><td>{hoursLabel(active.locAchievedRto)}</td><td>{hoursLabel(active.locAchievedRpo)}</td></tr>
                      <tr><td>Cloud / offsite</td><td>{hoursLabel(activeBenchmark.cldRto)}</td><td>{hoursLabel(activeBenchmark.cldRpo)}</td><td>{hoursLabel(active.cldAchievedRto)}</td><td>{hoursLabel(active.cldAchievedRpo)}</td></tr>
                      <tr><td>Full DR</td><td>{hoursLabel(activeBenchmark.drRto)}</td><td>{hoursLabel(activeBenchmark.drRpo)}</td><td>{hoursLabel(active.drAchievedRto)}</td><td>{hoursLabel(active.drAchievedRpo)}</td></tr>
                      <tr className="font-black text-slate-900"><td>Worst gap</td><td colSpan={2}>{active.category || "No category selected"}</td><td>{gapText(activeCalculation.rtoGap)}</td><td>{gapText(activeCalculation.rpoGap)}</td></tr>
                    </tbody>
                  </table>
                  <p className={`rounded-xl px-4 py-3 text-sm font-black ${
                    activeCalculation.gapRisk === "High"
                      ? "bg-red-50 text-red-800"
                      : activeCalculation.gapRisk === "Medium"
                        ? "bg-amber-50 text-amber-900"
                        : activeCalculation.gapRisk === "Within requirement"
                          ? "bg-emerald-50 text-emerald-800"
                          : "bg-white text-slate-600"
                  }`}>
                    {activeCalculation.gapRisk === "Not assessed"
                      ? "Select a benchmark category, enter its targets above and record achieved test RTO/RPO values to calculate the gap."
                      : activeCalculation.gapRisk === "Within requirement"
                        ? "Current recovery capability meets the business requirement."
                        : `Gap: RTO ${gapText(activeCalculation.rtoGap)}, RPO ${gapText(activeCalculation.rpoGap)} - ${activeCalculation.gapRisk.toUpperCase()} RISK`}
                  </p>
                </div>
              )}
            </details>
          ))}
        </section>
      )}
    </div>
  );
}
