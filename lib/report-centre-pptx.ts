import PptxGenJS from "pptxgenjs";
import { appendFoundationComponents } from "@/lib/cto-foundations-pptx";
import type { FoundationReportScope } from "@/lib/cto-foundations-report";
import { getServiceAssessment } from "@/lib/service-assessments";
import {
  createServiceAssessmentPresentation,
  type ServiceAssessmentReportAnswer,
} from "@/lib/service-assessment-pptx";
import { createBcdrPresentation } from "@/lib/bcdr-pptx";
import {
  calculateBcdr,
  createBcdrBenchmarks,
  formatGbp,
  type BcdrApplication,
  type BcdrBenchmarks,
} from "@/lib/bcdr-catalogue";

export interface ReportExportMetric {
  label: string;
  value: string;
}

export interface ReportExportModule {
  foundationScopes?: FoundationReportScope[];
  key: string;
  title: string;
  group: string;
  coverage: string;
  metrics: ReportExportMetric[];
  highlights: string[];
  projects?: ReportExportProject[];
  assessment?: {
    key: string;
    answers: ServiceAssessmentReportAnswer[];
    summary: {
      excellent: number;
      pass: number;
      review: number;
      fail: number;
      unanswered: number;
    };
  };
}

export interface ReportExportProject {
  id: string;
  name: string;
  scopeName: string;
  priority: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  taskCount: number;
  completedTaskCount: number;
  capExCost: number;
  monthlyCost: number;
}

export interface ReportExportClient {
  id: string;
  name: string;
  reports: ReportExportModule[];
}

export interface ReportExportData {
  parentName: string;
  associatedClientCount?: number;
  generatedAt: string;
  clients: ReportExportClient[];
}

const COLOURS = {
  navy: "071A3F",
  cyan: "00D4FF",
  purple: "7E3AED",
  pink: "FF2AA0",
  white: "FFFFFF",
  pale: "EBF8FF",
  slate: "64748B",
  line: "D9E7F5",
  green: "059669",
  amber: "F59E0B",
  red: "B91C1C",
};

function bcdrData(report: ReportExportModule): {
  applications: BcdrApplication[];
  benchmarks: BcdrBenchmarks;
} {
  const raw = report.assessment?.answers.find((answer) => answer.questionKey === "__catalogue__")?.answer;
  const fallback = { applications: [], benchmarks: createBcdrBenchmarks() };
  if (!raw) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return {
        ...fallback,
        applications: parsed.filter(
          (item): item is BcdrApplication =>
            Boolean(item) && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
        ),
      };
    }
    if (!parsed || typeof parsed !== "object") return fallback;
    const payload = parsed as { applications?: unknown; benchmarks?: unknown };
    return {
      applications: Array.isArray(payload.applications)
        ? payload.applications.filter(
            (item): item is BcdrApplication =>
              Boolean(item) && typeof item === "object" && typeof (item as { id?: unknown }).id === "string",
          )
        : [],
      benchmarks: payload.benchmarks && typeof payload.benchmarks === "object"
        ? { ...createBcdrBenchmarks(), ...(payload.benchmarks as Partial<BcdrBenchmarks>) }
        : createBcdrBenchmarks(),
    };
  } catch {
    return fallback;
  }
}

function addHeader(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  title: string,
  subtitle: string,
  sectionNumber: number,
) {
  slide.background = { color: COLOURS.pale };
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.3, y: 0.2, w: 12.73, h: 0.78,
    fill: { color: COLOURS.navy }, line: { color: COLOURS.navy }, rectRadius: 0.05,
  });
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.52, y: 0.37, w: 0.7, h: 0.42,
    fill: { color: COLOURS.cyan }, line: { color: COLOURS.cyan }, rectRadius: 0.04,
  });
  slide.addText(String(sectionNumber).padStart(2, "0"), {
    x: 0.52, y: 0.49, w: 0.7, h: 0.12, fontSize: 9, bold: true,
    color: COLOURS.navy, align: "center", margin: 0,
  });
  slide.addText(title, {
    x: 1.42, y: 0.37, w: 8.6, h: 0.28, fontSize: 20, bold: true,
    color: COLOURS.white, margin: 0,
  });
  slide.addText(subtitle, {
    x: 1.42, y: 0.69, w: 10.8, h: 0.12, fontSize: 8.5,
    color: "D8F3FF", margin: 0,
  });
}

function addReportDivider(
  pptx: PptxGenJS,
  data: ReportExportData,
  client: ReportExportClient,
  report: ReportExportModule,
  reportNumber: number,
  reportCount: number,
) {
  const slide = pptx.addSlide();
  slide.background = { color: COLOURS.navy };
  slide.addShape(pptx.ShapeType.ellipse, {
    x: 10.75, y: -0.9, w: 3.5, h: 3.5,
    fill: { color: COLOURS.purple }, line: { color: COLOURS.purple },
  });
  slide.addShape(pptx.ShapeType.ellipse, {
    x: -0.75, y: 6.15, w: 2.25, h: 2.25,
    fill: { color: COLOURS.pink }, line: { color: COLOURS.pink },
  });
  slide.addShape(pptx.ShapeType.roundRect, {
    x: 0.65, y: 0.85, w: 3.2, h: 0.46,
    fill: { color: COLOURS.cyan }, line: { color: COLOURS.cyan }, rectRadius: 0.05,
  });
  slide.addText(`REPORT ${reportNumber} OF ${reportCount}`, {
    x: 0.65, y: 0.98, w: 3.2, h: 0.16, fontSize: 10, bold: true,
    color: COLOURS.navy, align: "center", margin: 0,
  });
  slide.addText(report.group.toUpperCase(), {
    x: 0.65, y: 1.75, w: 10.8, h: 0.25, fontSize: 12, bold: true,
    color: COLOURS.cyan, margin: 0,
  });
  slide.addText(report.title, {
    x: 0.65, y: 2.18, w: 11.2, h: 1.1, fontSize: 30, bold: true,
    color: COLOURS.white, margin: 0,
  });
  slide.addText(client.name, {
    x: 0.65, y: 3.62, w: 10.8, h: 0.42, fontSize: 21, bold: true,
    color: COLOURS.white, margin: 0,
  });
  slide.addText(`${data.parentName} · Combined report section`, {
    x: 0.65, y: 4.2, w: 10.8, h: 0.28, fontSize: 12,
    color: "D8F3FF", margin: 0,
  });
  slide.addText(report.coverage, {
    x: 0.65, y: 5.2, w: 10.8, h: 0.75, fontSize: 13,
    color: COLOURS.white, margin: 0,
  });
}

function addStandardNarrativePages(
  pptx: PptxGenJS,
  client: ReportExportClient,
  report: ReportExportModule,
) {
  const addEditablePage = (title: string, colour: string) => {
    const slide = pptx.addSlide();
    addHeader(pptx, slide, title, `${client.name} · editable PowerPoint narrative page`, 0);
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.62, y: 1.35, w: 12.08, h: 5.45,
      fill: { color: COLOURS.white }, line: { color: COLOURS.line, width: 1.5 },
      rectRadius: 0.08,
    });
    slide.addText(title, {
      x: 0.92, y: 1.72, w: 11.45, h: 0.42, fontSize: 19, bold: true,
      color: colour, margin: 0,
    });
    slide.addText("Click here to add the manually prepared narrative.", {
      x: 0.92, y: 2.25, w: 11.45, h: 0.3, fontSize: 11,
      italic: true, color: COLOURS.slate, margin: 0,
    });
    slide.addText(" ", {
      x: 0.92, y: 2.85, w: 11.45, h: 3.35, fontSize: 16,
      color: COLOURS.navy, margin: 0, breakLine: false,
    });
  };
  addEditablePage("Executive Overview", COLOURS.navy);
  addEditablePage("CTO Summary", COLOURS.purple);

  const slide = pptx.addSlide();
  addHeader(
    pptx,
    slide,
    "What this means and the improvement roadmap",
    `${client.name} · ${report.title} · all narrative text is editable in PowerPoint`,
    0,
  );
  const meaning = report.highlights.length
    ? report.highlights.slice(0, 3).join(" ")
    : `The ${report.title} provides a current baseline for leadership review, prioritisation and accountable improvement.`;
  [
    ["What does this mean?", meaning, COLOURS.purple],
    [
      "What if we do nothing?",
      "If the identified findings are not addressed, risk, cost and delivery constraints may become embedded in normal operations. Future remediation can become more urgent, disruptive and expensive.",
      COLOURS.pink,
    ],
  ].forEach(([title, text, colour], index) => {
    const x = 0.55 + index * 6.35;
    slide.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.2, w: 6.08, h: 2.12, fill: { color: COLOURS.white },
      line: { color: String(colour), width: 1.5 }, rectRadius: 0.06,
    });
    slide.addText(String(title), {
      x: x + 0.25, y: 1.43, w: 5.55, h: 0.28, fontSize: 15,
      bold: true, color: String(colour), margin: 0,
    });
    slide.addText(String(text), {
      x: x + 0.25, y: 1.88, w: 5.55, h: 1.02, fontSize: 10.5,
      color: COLOURS.navy, margin: 0.02, fit: "shrink",
    });
  });
  [
    ["0-3 MONTHS", "Stabilise", "Confirm accountable owners, validate priority findings and begin immediate remediation.", COLOURS.red],
    ["3-12 MONTHS", "Standardise", "Complete priority actions, establish repeatable governance and measure improvement.", COLOURS.amber],
    ["12-24 MONTHS", "Optimise", "Embed continuous assurance and align investment to the next maturity target.", COLOURS.green],
  ].forEach(([period, title, text, colour], index) => {
    const x = 0.55 + index * 4.22;
    slide.addShape(pptx.ShapeType.roundRect, {
      x, y: 3.68, w: 3.98, h: 2.75, fill: { color: COLOURS.white },
      line: { color: String(colour), width: 1.5 }, rectRadius: 0.06,
    });
    slide.addText(String(period), {
      x: x + 0.22, y: 3.94, w: 3.5, h: 0.22, fontSize: 9,
      bold: true, color: String(colour), margin: 0,
    });
    slide.addText(String(title), {
      x: x + 0.22, y: 4.3, w: 3.5, h: 0.3, fontSize: 16,
      bold: true, color: COLOURS.navy, margin: 0,
    });
    slide.addText(String(text), {
      x: x + 0.22, y: 4.82, w: 3.5, h: 1.12, fontSize: 10.5,
      color: COLOURS.slate, margin: 0.02, fit: "shrink",
    });
  });
}

function addProjectRoadmapSlides(
  pptx: PptxGenJS,
  client: ReportExportClient,
  report: ReportExportModule,
) {
  const projects = report.projects ?? [];
  const chunks = projects.length > 0
    ? Array.from({ length: Math.ceil(projects.length / 8) }, (_, index) => projects.slice(index * 8, index * 8 + 8))
    : [[]];
  chunks.forEach((chunk, pageIndex) => {
    const slide = pptx.addSlide();
    addHeader(
      pptx,
      slide,
      "Project and roadmap detail",
      `${client.name} · ${pageIndex + 1} of ${chunks.length}`,
      0,
    );
    if (chunk.length === 0) {
      slide.addText("No Parent or Client-specific projects are currently recorded for this scope.", {
        x: 0.75, y: 2.2, w: 11.8, h: 0.7, fontSize: 18, bold: true,
        color: COLOURS.slate, align: "center", margin: 0,
      });
      return;
    }
    slide.addTable(
      [
        [
          { text: "Project", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Aligned to", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
          { text: "Priority", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.pink } } },
          { text: "Status", options: { bold: true, color: COLOURS.navy, fill: { color: COLOURS.cyan } } },
          { text: "Roadmap dates", options: { bold: true, color: COLOURS.white, fill: { color: "0A5CAE" } } },
          { text: "Tasks", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.green } } },
          { text: "Budget", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.amber } } },
        ],
        ...chunk.map((project) => [
          { text: project.name },
          { text: project.scopeName },
          { text: project.priority.replace(/_/g, " ") },
          { text: project.status.replace(/_/g, " ") },
          {
            text: `${project.startDate ? new Date(project.startDate).toLocaleDateString("en-GB") : "Not set"}\n→ ${project.endDate ? new Date(project.endDate).toLocaleDateString("en-GB") : "Not set"}`,
          },
          { text: `${project.completedTaskCount}/${project.taskCount}` },
          { text: `${formatGbp(project.capExCost)}\n${formatGbp(project.monthlyCost)}/mo` },
        ]),
      ],
      {
        x: 0.42, y: 1.28, w: 12.5,
        colW: [2.4, 2.15, 1.15, 1.25, 2.05, 0.85, 1.75],
        rowH: [0.45, ...chunk.map(() => 0.64)],
        fontSize: 8.5, margin: 0.05,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
  });
}

export async function createReportCentrePresentation(data: ReportExportData) {
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Unleashed";
  pptx.company = "Unleashed";
  pptx.subject = "Fractional C-Suite Report";
  pptx.title = `Fractional C-Suite Report - ${data.parentName}`;
  pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos" };

  const reportCount = data.clients.reduce((sum, client) => sum + client.reports.length, 0);
  const distinctReports = [...new Set(data.clients.flatMap((client) => client.reports.map((report) => report.title)))];
  const selectedReport = data.clients.flatMap((client) => client.reports)[0];
  const coverClientName = data.clients.length === 1 ? data.clients[0].name : data.parentName;
  const coverReportName = distinctReports[0] ?? "Selected report";

  const cover = pptx.addSlide();
  cover.background = { color: COLOURS.navy };
  cover.addShape(pptx.ShapeType.ellipse, {
    x: 10.9, y: -0.85, w: 3.2, h: 3.2,
    fill: { color: COLOURS.purple }, line: { color: COLOURS.purple },
  });
  cover.addShape(pptx.ShapeType.ellipse, {
    x: -0.75, y: 6.15, w: 2.2, h: 2.2,
    fill: { color: COLOURS.pink }, line: { color: COLOURS.pink },
  });
  cover.addShape(pptx.ShapeType.roundRect, {
    x: 0.65, y: 0.95, w: 3.05, h: 0.42,
    fill: { color: COLOURS.cyan }, line: { color: COLOURS.cyan }, rectRadius: 0.05,
  });
  cover.addText("UNLEASHED FRACTIONAL C-SUITE", {
    x: 0.65, y: 1.07, w: 3.05, h: 0.16, fontSize: 10, bold: true,
    color: COLOURS.navy, align: "center", margin: 0,
  });
  cover.addText("Fractional C-Suite Report", {
    x: 0.65, y: 2, w: 10.8, h: 1.1, fontSize: 30, bold: true,
    color: COLOURS.white, margin: 0,
  });
  cover.addText(coverClientName, {
    x: 0.65, y: 3.42, w: 10.6, h: 0.42, fontSize: 20, bold: true,
    color: COLOURS.white, margin: 0,
  });
  cover.addText(coverReportName, {
    x: 0.65, y: 4.02, w: 10.6, h: 0.42, fontSize: 17, bold: true,
    color: COLOURS.cyan, margin: 0,
  });
  const associatedClientCount = data.associatedClientCount ?? data.clients.length;
  const parentScopeText = associatedClientCount === 0
    ? "Parent account with no other associated Clients/sites"
    : `Parent account with ${associatedClientCount} associated Client${associatedClientCount === 1 ? "" : "s"}/site${associatedClientCount === 1 ? "" : "s"}`;
  cover.addText(
    `${parentScopeText}\nGenerated ${new Date(data.generatedAt).toLocaleDateString("en-GB")}`,
    { x: 0.65, y: 4.68, w: 10.6, h: 0.65, fontSize: 12, color: "D8F3FF", margin: 0 },
  );

  const scope = pptx.addSlide();
  addHeader(pptx, scope, "Reporting scope", `${data.parentName} · executive contents`, 1);
  scope.addText("This export is built from the selected customer scope and includes the complete detailed report for every Client listed below.", {
    x: 0.65, y: 1.25, w: 12, h: 0.42, fontSize: 12.5, color: COLOURS.slate, margin: 0,
  });

  const scopeMetrics = [
    { label: "PARENT", value: data.parentName, colour: COLOURS.navy },
    { label: "CLIENTS INCLUDED", value: String(data.clients.length), colour: COLOURS.purple },
    { label: "REPORT SECTIONS", value: String(reportCount), colour: COLOURS.pink },
  ];
  scopeMetrics.forEach((metric, index) => {
    const x = 0.65 + index * 4.08;
    scope.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.82, w: 3.82, h: 1.02,
      fill: { color: metric.colour }, line: { color: metric.colour }, rectRadius: 0.05,
    });
    scope.addText(metric.label, {
      x: x + 0.2, y: 2.02, w: 3.42, h: 0.14, fontSize: 7.5, bold: true,
      color: metric.colour === COLOURS.navy ? COLOURS.cyan : COLOURS.white,
      charSpacing: 1.4, margin: 0,
    });
    scope.addText(metric.value, {
      x: x + 0.2, y: 2.28, w: 3.42, h: 0.28,
      fontSize: index === 0 ? 15 : 22, bold: true, color: COLOURS.white,
      fit: "shrink", margin: 0,
    });
  });

  scope.addShape(pptx.ShapeType.roundRect, {
    x: 0.65, y: 3.18, w: 4.7, h: 3.55,
    fill: { color: COLOURS.white }, line: { color: COLOURS.line, pt: 1 }, rectRadius: 0.05,
  });
  scope.addText("Clients in scope", {
    x: 0.92, y: 3.48, w: 3.8, h: 0.28, fontSize: 17, bold: true, color: COLOURS.navy, margin: 0,
  });
  scope.addText(`${data.clients.length} customer record${data.clients.length === 1 ? "" : "s"} included`, {
    x: 0.92, y: 3.83, w: 3.8, h: 0.2, fontSize: 9, color: COLOURS.slate, margin: 0,
  });
  const visibleClients = data.clients.slice(0, 7);
  visibleClients.forEach((client, index) => {
    const y = 4.22 + index * 0.34;
    scope.addShape(pptx.ShapeType.ellipse, {
      x: 0.94, y: y + 0.02, w: 0.22, h: 0.22,
      fill: { color: index % 2 === 0 ? COLOURS.cyan : COLOURS.purple },
      line: { color: index % 2 === 0 ? COLOURS.cyan : COLOURS.purple },
    });
    scope.addText(String(index + 1), {
      x: 0.94, y: y + 0.08, w: 0.22, h: 0.08, fontSize: 5.5, bold: true,
      color: index % 2 === 0 ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
    });
    scope.addText(client.name, {
      x: 1.28, y, w: 3.7, h: 0.24, fontSize: 10.5, bold: true,
      color: COLOURS.navy, fit: "shrink", margin: 0,
    });
  });
  if (data.clients.length > visibleClients.length) {
    scope.addText(`+ ${data.clients.length - visibleClients.length} additional Clients included`, {
      x: 0.94, y: 6.5, w: 3.9, h: 0.18, fontSize: 8.5, bold: true,
      color: COLOURS.purple, margin: 0,
    });
  }

  scope.addShape(pptx.ShapeType.roundRect, {
    x: 5.62, y: 3.18, w: 7.05, h: 3.55,
    fill: { color: COLOURS.white }, line: { color: COLOURS.line, pt: 1 }, rectRadius: 0.05,
  });
  scope.addShape(pptx.ShapeType.roundRect, {
    x: 5.92, y: 3.48, w: 2.15, h: 0.34,
    fill: { color: COLOURS.cyan }, line: { color: COLOURS.cyan }, rectRadius: 0.04,
  });
  scope.addText((selectedReport?.group ?? "Selected report").toUpperCase(), {
    x: 5.92, y: 3.59, w: 2.15, h: 0.1, fontSize: 6.5, bold: true,
    color: COLOURS.navy, align: "center", charSpacing: 1, margin: 0,
  });
  scope.addText(selectedReport?.title ?? coverReportName, {
    x: 5.92, y: 4.02, w: 6.35, h: 0.58, fontSize: 21, bold: true,
    color: COLOURS.navy, fit: "shrink", margin: 0,
  });
  scope.addText(selectedReport?.coverage ?? "The selected detailed report is included for every Client in scope.", {
    x: 5.92, y: 4.83, w: 6.25, h: 0.82, fontSize: 11, color: COLOURS.slate,
    breakLine: false, valign: "top", margin: 0,
  });
  scope.addShape(pptx.ShapeType.line, {
    x: 5.92, y: 5.92, w: 6.15, h: 0,
    line: { color: COLOURS.line, pt: 1 },
  });
  scope.addText("OUTPUT STRUCTURE", {
    x: 5.92, y: 6.12, w: 1.7, h: 0.12, fontSize: 6.5, bold: true,
    color: COLOURS.purple, charSpacing: 1.2, margin: 0,
  });
  scope.addText(
    data.clients.length === 1
      ? "One complete Client report with full supporting detail."
      : `One complete report section for each of the ${data.clients.length} selected Clients.`,
    {
      x: 7.55, y: 6.08, w: 4.65, h: 0.22, fontSize: 9.5, bold: true,
      color: COLOURS.navy, margin: 0,
    },
  );

  const assessmentKeys = [
    ...new Set(
      data.clients.flatMap((client) =>
        client.reports.flatMap((report) =>
          report.assessment?.key && report.assessment.key !== "backup-business-continuity"
            ? [report.assessment.key]
            : [],
        ),
      ),
    ),
  ];
  for (const assessmentKey of assessmentKeys) {
    const definition = getServiceAssessment(assessmentKey);
    if (!definition) continue;
    const rows = data.clients.flatMap((client) => {
      const report = client.reports.find((item) => item.assessment?.key === assessmentKey);
      if (!report?.assessment) return [];
      const summary = report.assessment.summary;
      const passing = summary.excellent + summary.pass;
      const total = passing + summary.review + summary.fail + summary.unanswered;
      return [[
        { text: client.name },
        { text: String(summary.excellent) },
        { text: String(summary.pass) },
        { text: String(summary.review) },
        { text: String(summary.fail) },
        { text: String(summary.unanswered) },
        { text: `${Math.round((passing / Math.max(1, total)) * 100)}%` },
      ]];
    });
    const slide = pptx.addSlide();
    addHeader(pptx, slide, definition.title, `${data.parentName} · multi-site comparison`, 2);
    slide.addText("Portfolio pass, fail and review position", {
      x: 0.65, y: 1.25, w: 8.5, h: 0.38, fontSize: 20, bold: true, color: COLOURS.navy, margin: 0,
    });
    slide.addText(
      "Each selected client is followed by its full detailed assessment, questions for review, manual comments and evidence.",
      { x: 0.65, y: 1.75, w: 11.8, h: 0.35, fontSize: 11, color: COLOURS.slate, margin: 0 },
    );
    slide.addTable(
      [
        [
          { text: "Client", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Excellent", options: { bold: true, color: COLOURS.white, fill: { color: "047857" } } },
          { text: "Pass", options: { bold: true, color: COLOURS.white, fill: { color: "059669" } } },
          { text: "Review", options: { bold: true, color: COLOURS.white, fill: { color: "F59E0B" } } },
          { text: "Fail", options: { bold: true, color: COLOURS.white, fill: { color: "B91C1C" } } },
          { text: "Evidence gap", options: { bold: true, color: COLOURS.white, fill: { color: "94A3B8" } } },
          { text: "Passing", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
        ],
        ...rows,
      ],
      {
        x: 0.65, y: 2.35, w: 12, h: 3.9, colW: [4.2, 1.2, 1, 1.1, 0.9, 1.4, 1.5],
        rowH: [0.42, ...rows.map(() => 0.55)], fontSize: 10, margin: 0.07,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
  }

  const bcdrReports = data.clients.flatMap((client) => {
    const report = client.reports.find((item) => item.assessment?.key === "backup-business-continuity");
    if (!report) return [];
    const data = bcdrData(report);
    return [{ client, report, ...data }];
  });
  if (bcdrReports.length > 0) {
    const slide = pptx.addSlide();
    addHeader(pptx, slide, "Backup, DR & Business Continuity", `${data.parentName} · multi-site application resilience`, 2);
    slide.addText("Portfolio recovery and continuity position", {
      x: 0.65, y: 1.25, w: 8.5, h: 0.38, fontSize: 20, bold: true, color: COLOURS.navy, margin: 0,
    });
    const rows = bcdrReports.map(({ client, applications, benchmarks }) => {
      const calculations = applications.map((application) => calculateBcdr(application, benchmarks));
      const highRisk = applications.filter((application, index) =>
        ["Critical", "High"].includes(application.risk) || calculations[index].gapRisk === "High",
      ).length;
      return [
        { text: client.name },
        { text: String(applications.length) },
        { text: String(highRisk) },
        { text: String(applications.filter((application) => application.cldAvail === "Yes").length) },
        { text: String(applications.filter((application) => application.drAvail === "Yes").length) },
        { text: formatGbp(calculations.reduce((sum, calculation) => sum + calculation.annualProtection, 0)) },
      ];
    });
    slide.addTable(
      [
        [
          { text: "Client", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Applications", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
          { text: "High risk", options: { bold: true, color: COLOURS.white, fill: { color: "B91C1C" } } },
          { text: "Offsite copy", options: { bold: true, color: COLOURS.white, fill: { color: "059669" } } },
          { text: "DR available", options: { bold: true, color: COLOURS.white, fill: { color: "0A5CAE" } } },
          { text: "Annual cost", options: { bold: true, color: COLOURS.navy, fill: { color: COLOURS.cyan } } },
        ],
        ...rows,
      ],
      {
        x: 0.65, y: 2.15, w: 12, h: 3.8, colW: [4.6, 1.35, 1.35, 1.45, 1.45, 1.8],
        rowH: [0.42, ...rows.map(() => 0.55)], fontSize: 10, margin: 0.07,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
  }

  let reportNumber = 0;
  for (const client of data.clients) {
    for (const report of client.reports) {
      reportNumber += 1;
      addReportDivider(pptx, data, client, report, reportNumber, reportCount);
      if (report.assessment) {
        if (report.assessment.key === "backup-business-continuity") {
          await createBcdrPresentation({
            ...bcdrData(report),
            clientName: client.name,
            siteName: data.clients.length > 1 ? data.parentName : null,
            options: { presentation: pptx, includeCover: false, includeNarrativePages: true },
          });
          continue;
        }
        const definition = getServiceAssessment(report.assessment.key);
        if (definition) {
          await createServiceAssessmentPresentation({
            definition,
            clientName: client.name,
            siteName: data.clients.length > 1 ? data.parentName : null,
            answers: report.assessment.answers,
            options: { presentation: pptx, includeCover: false, includeNarrativePages: true },
          });
          continue;
        }
      }
      addStandardNarrativePages(pptx, client, report);
      if (report.foundationScopes) appendFoundationComponents(pptx, report.foundationScopes);
      if (report.projects) addProjectRoadmapSlides(pptx, client, report);
      const slide = pptx.addSlide();
      addHeader(pptx, slide, report.title, `${client.name} · ${report.group}`, reportNumber);
      slide.addText(report.coverage, {
        x: 0.65, y: 1.25, w: 12, h: 0.55, fontSize: 12.5, bold: true,
        color: COLOURS.navy, margin: 0.03,
      });

      const metricGap = 0.18;
      const metricWidth = (12 - metricGap * 3) / 4;
      report.metrics.slice(0, 4).forEach((metric, index) => {
        const x = 0.65 + index * (metricWidth + metricGap);
        const colour = [COLOURS.navy, COLOURS.purple, COLOURS.cyan, COLOURS.pink][index];
        slide.addShape(pptx.ShapeType.roundRect, {
          x, y: 2.05, w: metricWidth, h: 1.08,
          fill: { color: colour }, line: { color: colour }, rectRadius: 0.06,
        });
        slide.addText(metric.value, {
          x: x + 0.12, y: 2.27, w: metricWidth - 0.24, h: 0.3,
          fontSize: 22, bold: true, color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white,
          align: "center", margin: 0,
        });
        slide.addText(metric.label.toUpperCase(), {
          x: x + 0.12, y: 2.72, w: metricWidth - 0.24, h: 0.16,
          fontSize: 8, bold: true, color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white,
          align: "center", margin: 0,
        });
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.65, y: 3.55, w: 12, h: 3.25,
        fill: { color: COLOURS.white }, line: { color: COLOURS.line, width: 1.2 }, rectRadius: 0.06,
      });
      slide.addText("Current position and priority observations", {
        x: 0.95, y: 3.85, w: 11.4, h: 0.3, fontSize: 16, bold: true,
        color: COLOURS.navy, margin: 0,
      });
      slide.addText(
        (report.highlights.length ? report.highlights : ["No recorded findings are currently available for this report."])
          .slice(0, 7)
          .map((highlight) => `• ${highlight}`)
          .join("\n"),
        {
          x: 0.95, y: 4.35, w: 11.25, h: 2.05, fontSize: 12,
          color: COLOURS.slate, breakLine: false, margin: 0.03,
        },
      );
    }
  }

  return pptx;
}
