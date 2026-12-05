"use client";

import * as React from "react";
import { Boxes, CheckCircle2, Loader2, Presentation, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { FullAuditReportProps } from "@/lib/full-audit-report-types";
import type {
  CyberQuestionnairePresentationInput,
} from "@/lib/cyber-questionnaire-pptx";
import type { CoreAssetInventoryPresentationOptions } from "@/lib/core-asset-inventory-pptx";

type ReportType = "compliance" | "core";

interface SchoolOption {
  id: string;
  name: string;
}

type MultiSiteReportResponse =
  | ({ reportType: "compliance" } & CyberQuestionnairePresentationInput)
  | {
      reportType: "core";
      data: FullAuditReportProps;
      options: CoreAssetInventoryPresentationOptions;
    };

function safeFilePart(value: string) {
  return value.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
}

export function MultiSiteReportWorkspace({ schools }: { schools: SchoolOption[] }) {
  const [reportType, setReportType] = React.useState<ReportType>("compliance");
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [search, setSearch] = React.useState("");
  const [generating, setGenerating] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const filteredSchools = schools.filter((school) =>
    school.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const selectedNames = schools.filter((school) => selectedIds.includes(school.id)).map((school) => school.name);

  function toggleSchool(id: string, checked: boolean) {
    setSelectedIds((current) =>
      checked ? [...new Set([...current, id])] : current.filter((value) => value !== id),
    );
  }

  async function generateReport() {
    if (selectedIds.length < 2) {
      setError("Select at least two schools.");
      return;
    }
    setGenerating(true);
    setError(null);
    try {
      const response = await fetch("/api/multi-site-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportType, clientIds: selectedIds }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The report data could not be prepared.");
      const report = payload as MultiSiteReportResponse;
      const portfolioName = `${selectedIds.length}-School-Portfolio`;
      const date = new Date().toISOString().slice(0, 10);

      if (report.reportType === "compliance") {
        const { createCyberQuestionnairePresentation } = await import("@/lib/cyber-questionnaire-pptx");
        const pptx = await createCyberQuestionnairePresentation(report);
        const { appendFoundationComponents } = await import("@/lib/cto-foundations-pptx");
        appendFoundationComponents(pptx, report.foundationScopes);
        await pptx.writeFile({
          fileName: `Best-Practice-Cyber-Compliance-${safeFilePart(portfolioName)}-${date}.pptx`,
          compression: true,
        });
      } else {
        const { createCoreAssetInventoryPresentation } = await import("@/lib/core-asset-inventory-pptx");
        const pptx = await createCoreAssetInventoryPresentation(report.data, report.options);
        await pptx.writeFile({
          fileName: `Core-Asset-Inventory-${safeFilePart(portfolioName)}-${date}.pptx`,
          compression: true,
        });
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The PowerPoint could not be generated.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <button type="button" className="text-left" onClick={() => setReportType("compliance")}>
          <Card className={reportType === "compliance" ? "border-pink-400 ring-2 ring-pink-400/30" : ""}>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-pink-500 text-white">
                  <ShieldCheck className="size-6" />
                </div>
                {reportType === "compliance" && <CheckCircle2 className="size-6 text-pink-500" />}
              </div>
              <CardTitle className="mt-3">CTO Foundations</CardTitle>
              <CardDescription>
                Consolidated 78-question response, portfolio maturity, framework analysis and school-level exceptions.
              </CardDescription>
            </CardHeader>
          </Card>
        </button>
        <button type="button" className="text-left" onClick={() => setReportType("core")}>
          <Card className={reportType === "core" ? "border-cyan-400 ring-2 ring-cyan-400/30" : ""}>
            <CardHeader>
              <div className="flex items-center justify-between gap-4">
                <div className="flex size-12 items-center justify-center rounded-full bg-[#071A3F] text-cyan-300">
                  <Boxes className="size-6" />
                </div>
                {reportType === "core" && <CheckCircle2 className="size-6 text-cyan-500" />}
              </div>
              <CardTitle className="mt-3">Core IT Asset and Cyber Audit</CardTitle>
              <CardDescription>
                Consolidated asset totals, school-level coverage, category highlights, flagged examples and strategy.
              </CardDescription>
            </CardHeader>
          </Card>
        </button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Select schools</CardTitle>
          <CardDescription>
            Only selected schools are included. Choose at least two; the report opens with a full coverage list.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search schools"
                className="pl-9"
              />
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setSelectedIds(schools.map((school) => school.id))}>
                Select all
              </Button>
              <Button type="button" variant="ghost" onClick={() => setSelectedIds([])}>
                Clear
              </Button>
            </div>
          </div>

          <div className="grid max-h-[28rem] gap-2 overflow-y-auto rounded-2xl border bg-white/45 p-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSchools.map((school) => {
              const checked = selectedIds.includes(school.id);
              return (
                <label
                  key={school.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                    checked ? "border-cyan-400 bg-cyan-50" : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <Checkbox
                    checked={checked}
                    onCheckedChange={(value) => toggleSchool(school.id, value)}
                    aria-label={`Include ${school.name}`}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{school.name}</span>
                </label>
              );
            })}
          </div>

          <div className="flex flex-col gap-3 rounded-2xl bg-[#071A3F] p-4 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-heading text-lg font-black">{selectedIds.length} schools selected</p>
              <p className="max-w-3xl text-sm text-slate-300">
                {selectedNames.length > 0 ? selectedNames.join(", ") : "Select the schools to include in the PowerPoint."}
              </p>
            </div>
            <Button
              type="button"
              onClick={generateReport}
              disabled={generating || selectedIds.length < 2}
              className="shrink-0 gap-2 bg-pink-500 text-white hover:bg-pink-400"
            >
              {generating ? <Loader2 className="size-4 animate-spin" /> : <Presentation className="size-4" />}
              {generating ? "Generating PowerPoint…" : "Generate PowerPoint"}
            </Button>
          </div>
          {error && <p className="text-sm font-semibold text-red-600">{error}</p>}
        </CardContent>
      </Card>
    </div>
  );
}
