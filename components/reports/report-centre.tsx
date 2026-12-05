"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, FileCheck2, Loader2, Presentation, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ReportCatalogueItem } from "@/lib/report-catalogue";
import { filterReportCatalogue, REPORT_SECTIONS } from "@/lib/report-catalogue";
import type { ReportExportData } from "@/lib/report-centre-pptx";
import type { FullAuditReportProps } from "@/lib/full-audit-report-types";
import type {
  CyberQuestionnairePresentationInput,
} from "@/lib/cyber-questionnaire-pptx";
import type { CoreAssetInventoryPresentationOptions } from "@/lib/core-asset-inventory-pptx";

interface ParentOption {
  id: string;
  name: string;
  isMultiSite: boolean;
  children: { id: string; name: string; isParentRecord: boolean }[];
}

type ProtectedReportResponse =
  | ({ reportType: "compliance" } & CyberQuestionnairePresentationInput)
  | {
      reportType: "core";
      data: FullAuditReportProps;
      options: CoreAssetInventoryPresentationOptions;
    };

function safeFilePart(value: string) {
  return value.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
}

export function ReportCentre({
  reports,
  parents,
  initialParentId,
  initialClientId,
}: {
  reports: ReportCatalogueItem[];
  parents: ParentOption[];
  initialParentId?: string;
  initialClientId?: string;
}) {
  const router = useRouter(), pathname = usePathname(), searchParams = useSearchParams();
  const section = searchParams.get("section") || "ALL";
  const visibleReports = React.useMemo(() => filterReportCatalogue(reports, section), [reports, section]);
  const initialParent = parents.find((parent)=>parent.children.some(c=>c.id===initialClientId)) ?? parents.find((parent) => parent.id === initialParentId) ?? parents[0];
  const [parentId, setParentId] = React.useState(initialParent?.id ?? "");
  const [selectedClients, setSelectedClients] = React.useState<string[]>(
    initialClientId && initialParent?.children.some(c=>c.id===initialClientId) ? [initialClientId] : initialParent?.children[0]?.id ? [initialParent.children[0].id] : [],
  );
  const [selectedReport, setSelectedReport] = React.useState<string>(()=>reports.some(r=>r.key===searchParams.get("report")) ? searchParams.get("report")! : "");
  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const parent = parents.find((item) => item.id === parentId);
  const children = parent?.children ?? [];
  const associatedChildren = children.filter((child) => !child.isParentRecord);
  const isMultiSite = parent?.isMultiSite ?? false;
  const isParentPortfolioReport = selectedReport === "strategic";
  const groupedReports = React.useMemo(() => {
    const groups = new Map<string, ReportCatalogueItem[]>();
    for (const report of visibleReports) groups.set(report.group, [...(groups.get(report.group) ?? []), report]);
    return [...groups.entries()];
  }, [visibleReports]);

  function changeParent(value: string) {
    setParentId(value);
    const nextParent = parents.find((item) => item.id === value);
    setSelectedClients(nextParent?.children[0]?.id ? [nextParent.children[0].id] : []);
    setError(null);
  }

  function toggleClient(id: string) {
    setSelectedClients((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function generatePowerPoint() {
    setGenerating(true);
    setError(null);
    try {
      if (selectedReport === "core" || selectedReport === "compliance") {
        const response = await fetch("/api/multi-site-reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reportType: selectedReport,
            clientIds: selectedClients,
          }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "The report could not be generated.");
        const report = payload as ProtectedReportResponse;
        const reportTitle = reports.find((item) => item.key === selectedReport)?.title ?? "Report";
        const scopeName = selectedClients.length > 1
          ? parent?.name ?? "Portfolio"
          : children.find((child) => child.id === selectedClients[0])?.name ?? parent?.name ?? "Client";
        const fileName = `Unleashed-${safeFilePart(reportTitle)}-${safeFilePart(scopeName)}-${new Date().toISOString().slice(0, 10)}.pptx`;

        if (report.reportType === "compliance") {
          const { createCyberQuestionnairePresentation } = await import("@/lib/cyber-questionnaire-pptx");
          const pptx = await createCyberQuestionnairePresentation(report);
          const { appendFoundationComponents } = await import("@/lib/cto-foundations-pptx");
          appendFoundationComponents(pptx, report.foundationScopes);
          await pptx.writeFile({ fileName, compression: true });
        } else {
          const { createCoreAssetInventoryPresentation } = await import("@/lib/core-asset-inventory-pptx");
          const pptx = await createCoreAssetInventoryPresentation(report.data, report.options);
          await pptx.writeFile({ fileName, compression: true });
        }
        return;
      }

      const response = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentId,
          clientIds: isParentPortfolioReport ? [] : selectedClients,
          reportKeys: selectedReport ? [selectedReport] : [],
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The report could not be generated.");
      const { createReportCentrePresentation } = await import("@/lib/report-centre-pptx");
      const pptx = await createReportCentrePresentation(payload as ReportExportData);
      const reportTitle = reports.find((report) => report.key === selectedReport)?.title ?? "Report";
      await pptx.writeFile({
        fileName: `Unleashed-${safeFilePart(reportTitle)}-${safeFilePart(payload.parentName)}-${new Date().toISOString().slice(0, 10)}.pptx`,
        compression: true,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The report could not be generated.");
    } finally {
      setGenerating(false);
    }
  }

  const ready = Boolean(parentId && selectedReport && (isParentPortfolioReport || selectedClients.length));

  return (
    <div className="flex flex-col gap-7">
      <div className="order-1 rounded-[32px] bg-[#071A3F] p-7 text-white shadow-2xl">
        <p className="text-xs font-black uppercase tracking-[0.24em] text-cyan-300">Reports</p>
        <h1 className="mt-2 font-heading text-3xl font-black tracking-tight sm:text-4xl">Report Centre</h1>
        <p className="mt-3 max-w-4xl text-sm leading-6 text-slate-300">
          Select one report and a Parent. Multi-site Parents can include one or more Clients in the same export.
        </p>
      </div>

      <section className="order-4 rounded-[28px] border border-cyan-200 bg-[linear-gradient(120deg,#effaff,#f6f0ff,#fff1f8)] p-5 shadow-sm">
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="rounded-2xl border border-white/80 bg-white/80 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-[#071A3F] text-sm font-black text-white">2</span>
              <div>
                <p className="font-heading text-lg font-black text-[#071A3F]">Select parent</p>
                <p className="text-xs font-semibold text-slate-500">Choose the customer group.</p>
              </div>
            </div>
            <select
              value={parentId}
              onChange={(event) => changeParent(event.target.value)}
              className="mt-4 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900"
            >
              {parents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/80 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-[#7E3AED] text-sm font-black text-white">3</span>
              <div>
                <p className="font-heading text-lg font-black text-[#071A3F]">
                  {isParentPortfolioReport ? "Parent project portfolio" : isMultiSite ? "Select clients" : "Single-site Parent"}
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  {isParentPortfolioReport
                    ? "Parent projects and every associated Client/site are included automatically."
                    : isMultiSite
                      ? "Choose one, several or all."
                      : "The Parent is selected automatically."}
                </p>
              </div>
            </div>
            {isParentPortfolioReport ? (
              <div className="mt-4 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-bold text-violet-950">
                {associatedChildren.length === 0
                  ? "The report covers the Parent account and states that it has no other associated Clients/sites."
                  : `The report starts with Parent-led projects, then includes projects for all ${associatedChildren.length} associated Client${associatedChildren.length === 1 ? "" : "s"}/site${associatedChildren.length === 1 ? "" : "s"}.`}
              </div>
            ) : isMultiSite ? (
              <>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedClients(selectedClients.length === children.length ? [] : children.map((child) => child.id))}
                className="rounded-lg border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-black text-violet-800"
              >
                {selectedClients.length === children.length && children.length > 0 ? "Clear all" : "Select all clients"}
              </button>
              <span className="self-center text-xs font-bold text-slate-500">{selectedClients.length} selected</span>
            </div>
            <div className="mt-3 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2">
              {children.length ? children.map((child) => (
                <label
                  key={child.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm font-bold transition ${
                    selectedClients.includes(child.id)
                      ? "bg-violet-100 text-violet-950"
                      : "text-slate-700 hover:bg-cyan-50"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={selectedClients.includes(child.id)}
                    onChange={() => toggleClient(child.id)}
                    className="size-4 accent-violet-600"
                  />
                  <span>{child.name}</span>
                </label>
              )) : (
                <p className="px-2 py-3 text-sm font-semibold text-slate-500">No clients are available.</p>
              )}
            </div>
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm font-bold text-cyan-950">
                Reports run directly for {parent?.name ?? "this Parent"}.
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/80 bg-white/80 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-full bg-[#FF2AA0] text-sm font-black text-white">4</span>
              <div>
                <p className="font-heading text-lg font-black text-[#071A3F]">Export PowerPoint</p>
                <p className="text-xs font-semibold text-slate-500">One report type across the selected Clients.</p>
              </div>
            </div>
            <Button
              onClick={generatePowerPoint}
              disabled={!ready || generating}
              className="mt-4 w-full gap-2 bg-[#071A3F] text-white hover:bg-[#0A5CAE]"
            >
              {generating ? <Loader2 className="size-4 animate-spin" /> : <Presentation className="size-4" />}
              {generating ? "Generating PowerPoint…" : "Export selected report"}
            </Button>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-white/80 bg-white/70 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-violet-700" />
              <p className="text-sm font-black text-[#071A3F]">
                {isMultiSite ? "Selected clients" : "Selected Parent"}
              </p>
            </div>
            <p className="text-xs font-bold text-slate-500">{selectedClients.length} of {children.length} selected</p>
          </div>
          {selectedClients.length ? (
            <div className="flex flex-wrap gap-2">
              {children.filter((child) => selectedClients.includes(child.id)).map((child) => (
                <button
                  type="button"
                  key={child.id}
                  onClick={() => toggleClient(child.id)}
                  className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-3 py-1.5 text-xs font-black text-white"
                  title={`Remove ${child.name}`}
                >
                  <Check className="size-3" />
                  {child.name}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm font-semibold text-slate-500">
              {isMultiSite
                ? "Select clients using the checkboxes in Step 2."
                : "No operational record is available for this Parent."}
            </p>
          )}
        </div>
        {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</p>}
      </section>

      <div className="order-2 flex flex-col gap-3 rounded-[24px] border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-[#FF2AA0] text-sm font-black text-white">1</span>
          <FileCheck2 className="size-5 text-pink-600" />
          <div>
            <p className="font-heading text-xl font-black text-[#071A3F]">Select one report</p>
            <p className="text-sm text-slate-500">Choose the report first, then add the Clients that should appear underneath it.</p>
          </div>
        </div>
        {selectedReport && <Button type="button" variant="outline" onClick={() => setSelectedReport("")}>Clear report</Button>}
        <label className="text-sm font-bold text-slate-900">Filter reports by section<select aria-label="Filter reports by section" value={section} onChange={(event) => { const query = new URLSearchParams(searchParams.toString()); if (event.target.value === "ALL") query.delete("section"); else query.set("section", event.target.value); router.replace(`${pathname}${query.size ? `?${query}` : ""}`, { scroll: false }); }} className="mt-1 block rounded-xl border border-slate-300 bg-white p-3"><option value="ALL">All reports ({reports.length})</option>{REPORT_SECTIONS.map((s) => <option value={s.key} key={s.key}>{s.label} ({filterReportCatalogue(reports, s.key).length})</option>)}</select></label>
      </div>

      <div className="order-3 space-y-7">
        <p role="status" className="text-sm font-semibold">{visibleReports.length} available catalogue reports. Filtering does not change the Parent, selected Clients or selected report.</p>
        {selectedReport && !visibleReports.some((r) => r.key === selectedReport) && <p className="rounded-xl border p-3 text-sm">The selected report is outside this filter and remains selected for export. Choose All reports to see it, select another report, or Clear report.</p>}
        {!visibleReports.length && <p className="rounded-xl border border-dashed p-5 text-sm">No generated reports are currently available for this section. No report output has been invented; choose All reports to restore the complete catalogue.</p>}
        {(section === "ALL" || section === "SERVICE_DESK") && <section className="rounded-xl border bg-white p-5"><h2 className="font-semibold">Service reporting views</h2><p className="my-2 text-sm">Existing service health / snapshot reporting is separate from the generated catalogue above. A new internal ticket / response-SLA report is not yet available.</p><Link href="/service-reporting" className="text-sm font-semibold underline">Open existing Service Reporting</Link></section>}
        {(section === "ALL" || section === "PLANNING") && <section className="rounded-xl border bg-white p-5"><h2 className="font-semibold">Budget report view</h2><p className="my-2 text-sm">Existing budget and investment view uses the currently selected account context.</p><Link href="/budget-report" className="text-sm font-semibold underline">Open existing budget report</Link></section>}
        {section === "ALL" && <section className="rounded-xl border bg-white p-5"><h2 className="font-semibold">Other existing reporting views</h2><div className="mt-3 flex flex-wrap gap-4"><Link href="/multi-site-reports" className="text-sm font-semibold underline">Multi-Client reports</Link><Link href="/reports/combined" className="text-sm font-semibold underline">Combined report view</Link></div></section>}
        {groupedReports.map(([group, groupReports]) => (
          <section key={group} className="overflow-hidden rounded-[28px] border border-slate-200 bg-white/80">
            <div className="border-b border-slate-200 bg-[linear-gradient(100deg,#effaff,#f6f0ff,#fff1f8)] px-5 py-4">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-violet-700">Report section</p>
              <h2 className="mt-1 font-heading text-2xl font-black text-[#071A3F]">{group}</h2>
            </div>
            <div className="grid gap-0 lg:grid-cols-2">
              {groupReports.map((report) => {
                const active = selectedReport === report.key;
                return (
                  <label
                    key={report.key}
                    className={`grid min-h-44 cursor-pointer gap-4 border-b border-slate-200 p-5 text-left transition lg:border-r ${
                      active ? "bg-[#071A3F] text-white" : "bg-white/70 hover:bg-cyan-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <h3 className={`font-heading text-xl font-black tracking-tight ${active ? "text-white" : "text-slate-950"}`}>
                        {report.title}
                      </h3>
                        <input
                          type="radio"
                          name="selected-report"
                        checked={active}
                          onChange={() => setSelectedReport(report.key)}
                          aria-label={`Select ${report.title}`}
                        className="size-5 shrink-0 cursor-pointer accent-cyan-400"
                      />
                    </div>
                    <p className={`text-sm font-medium leading-6 ${active ? "text-slate-200" : "text-slate-600"}`}>{report.coverage}</p>
                    <p className={`text-xs font-black uppercase tracking-[0.14em] ${active ? "text-cyan-300" : "text-violet-700"}`}>
                      {active ? "Selected report" : "Click to select"}
                    </p>
                  </label>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
