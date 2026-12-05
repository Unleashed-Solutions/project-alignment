import PptxGenJS from "pptxgenjs";
import {
  calculateBcdr,
  benchmarkFor,
  formatGbp,
  formatSize,
  gapText,
  hoursLabel,
  rtoRpo,
  type BcdrApplication,
  type BcdrBenchmarks,
} from "@/lib/bcdr-catalogue";
import { loadReportLogoDataUrl } from "@/lib/report-logo";

const COLOURS = {
  navy: "071A3F",
  cyan: "00D4FF",
  purple: "7E3AED",
  pink: "FF2AA0",
  slate: "64748B",
  pale: "EBF8FF",
  white: "FFFFFF",
  line: "D9E7F5",
  green: "059669",
  amber: "F59E0B",
  red: "B91C1C",
  grey: "94A3B8",
};

function tableRows(headers: string[], body: string[][]): PptxGenJS.TableRow[] {
  return [
    headers.map((header) => ({
      text: header,
      options: {
        bold: true,
        color: COLOURS.white,
        fill: { color: COLOURS.navy },
        valign: "middle" as const,
      },
    })),
    ...body.map((row) =>
      row.map((cell) => ({
        text: cell,
        options: {
          color: "1E293B",
          fill: { color: COLOURS.white },
          valign: "top" as const,
        },
      })),
    ),
  ];
}

export async function createBcdrPresentation({
  applications,
  benchmarks,
  clientName,
  siteName,
  options = {},
}: {
  applications: BcdrApplication[];
  benchmarks: BcdrBenchmarks;
  clientName: string;
  siteName?: string | null;
  options?: {
    presentation?: PptxGenJS;
    includeCover?: boolean;
    includeNarrativePages?: boolean;
  };
}) {
  const pptx = options.presentation ?? new PptxGenJS();
  const scopeName = siteName ? `${clientName} - ${siteName}` : clientName;
  if (!options.presentation) {
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "Unleashed";
    pptx.company = "Unleashed";
    pptx.subject = "Backup, DR & Business Continuity Assessment";
    pptx.title = `Backup, DR & Business Continuity Assessment - ${scopeName}`;
    pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos" };
  }
  const logo = await loadReportLogoDataUrl();
  let page = 0;
  const calculations = applications.map((application) => calculateBcdr(application, benchmarks));
  const highRisk = applications.filter((application, index) =>
    ["Critical", "High"].includes(application.risk) || calculations[index].gapRisk === "High",
  );

  const addLogo = (slide: PptxGenJS.Slide, dark = true) => {
    if (logo) {
      slide.addImage({ data: logo, x: 10.65, y: 0.27, w: 2.15, h: 0.47 });
    } else {
      slide.addText("UNLEASHED", {
        x: 10.65, y: 0.27, w: 2.15, h: 0.32,
        color: dark ? COLOURS.white : COLOURS.navy, bold: true, fontSize: 17, align: "right",
      });
    }
  };
  const addHeader = (slide: PptxGenJS.Slide, title: string, subtitle: string, colour = COLOURS.purple) => {
    page += 1;
    slide.background = { color: COLOURS.pale };
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.28, y: 0.18, w: 12.77, h: 0.78,
      rectRadius: 0.08, fill: { color: COLOURS.navy }, line: { color: COLOURS.navy },
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.52, y: 0.38, w: 0.68, h: 0.37, fill: { color: colour }, line: { color: colour },
    });
    slide.addText(String(page).padStart(2, "0"), {
      x: 0.52, y: 0.42, w: 0.68, h: 0.2, bold: true, fontSize: 10,
      color: COLOURS.navy, align: "center", margin: 0,
    });
    slide.addText(title, {
      x: 1.42, y: 0.31, w: 8.9, h: 0.3, bold: true, fontSize: 20,
      color: COLOURS.white, margin: 0,
    });
    slide.addText(subtitle, {
      x: 1.42, y: 0.65, w: 8.9, h: 0.16, fontSize: 8,
      color: "D8F3FF", margin: 0,
    });
    addLogo(slide);
  };
  const addTable = (
    slide: PptxGenJS.Slide,
    rows: PptxGenJS.TableRow[],
    props: Partial<PptxGenJS.TableProps>,
  ) => slide.addTable(rows, {
    margin: 0.05,
    border: { color: COLOURS.line, pt: 0.8 },
    autoPage: false,
    ...props,
  } as PptxGenJS.TableProps);
  const addEditableNarrativeSlide = (title: string, colour: string) => {
    const slide = pptx.addSlide();
    addHeader(slide, title, `${scopeName} · editable PowerPoint narrative page`, colour);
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
  const addInterpretationAndRoadmapSlide = () => {
    const slide = pptx.addSlide();
    addHeader(
      slide,
      "What this means and the improvement roadmap",
      `${scopeName} · all narrative text is editable in PowerPoint`,
      COLOURS.pink,
    );
    const meaning = highRisk.length
      ? `${highRisk.length} application${highRisk.length === 1 ? "" : "s"} currently have high or critical recovery exposure. Recovery ownership, evidence, testing and investment should be prioritised according to business criticality.`
      : "No high or critical recovery exposure is currently recorded. Maintain confidence through scheduled restore testing, current recovery objectives and evidence that continuity arrangements remain effective.";
    const inaction = highRisk.length
      ? "If the identified gaps remain unresolved, a service interruption could exceed acceptable recovery times, increase data loss and create avoidable operational, financial and reputational impact."
      : "If assurance activity stops, recovery evidence and plans will age. Changes to applications, suppliers or data volumes may create gaps that are not discovered until a disruption occurs.";
    [
      ["What does this mean?", meaning, COLOURS.purple],
      ["What if we do nothing?", inaction, COLOURS.pink],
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
      ["0-3 MONTHS", "Stabilise", "Confirm owners, recovery objectives and the highest-risk gaps. Complete urgent restore tests and remedial actions.", COLOURS.red],
      ["3-12 MONTHS", "Standardise", "Complete priority improvements, formalise test schedules and maintain current recovery and continuity evidence.", COLOURS.amber],
      ["12-24 MONTHS", "Optimise", "Embed continuous assurance, exercise end-to-end continuity and refresh the resilience investment roadmap.", COLOURS.green],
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
  };

  if (options.includeCover ?? true) {
    const cover = pptx.addSlide();
    page += 1;
    cover.background = { color: COLOURS.navy };
    cover.addShape(pptx.ShapeType.ellipse, {
      x: 11.35, y: -0.65, w: 2.5, h: 2.5,
      fill: { color: "0A5CAE" }, line: { color: "0A5CAE" },
    });
    cover.addShape(pptx.ShapeType.ellipse, {
      x: -0.62, y: 6.28, w: 2.1, h: 2.1,
      fill: { color: COLOURS.pink }, line: { color: COLOURS.pink },
    });
    addLogo(cover);
    cover.addShape(pptx.ShapeType.roundRect, {
      x: 0.65, y: 1.1, w: 3.2, h: 0.42,
      rectRadius: 0.05, fill: { color: COLOURS.cyan }, line: { color: COLOURS.cyan },
    });
    cover.addText("BACKUP, DR & CONTINUITY", {
      x: 0.65, y: 1.22, w: 3.2, h: 0.16, bold: true,
      fontSize: 10, color: COLOURS.navy, align: "center", margin: 0,
    });
    cover.addText("Backup, DR & Business Continuity Assessment", {
      x: 0.65, y: 2.05, w: 10.8, h: 0.75, bold: true,
      fontSize: 30, color: COLOURS.white, margin: 0,
    });
    cover.addText(scopeName, {
      x: 0.65, y: 3.08, w: 10.7, h: 0.4,
      fontSize: 20, bold: true, color: COLOURS.white, margin: 0,
    });
    cover.addText(
      `Service catalogue · ${applications.length} application(s) · Generated ${new Date().toLocaleDateString("en-GB")}`,
      { x: 0.65, y: 3.65, w: 10.5, h: 0.25, fontSize: 11, color: "D8F3FF", margin: 0 },
    );
  }
  if (options.includeNarrativePages ?? (options.includeCover ?? true)) {
    addEditableNarrativeSlide("Executive Overview", COLOURS.navy);
    addEditableNarrativeSlide("CTO Summary", COLOURS.purple);
    addInterpretationAndRoadmapSlide();
  }

  const summary = pptx.addSlide();
  addHeader(summary, "Executive summary", `${scopeName} · backup, recovery and continuity position`);
  const metrics = [
    ["Applications", applications.length, COLOURS.navy],
    ["High / critical risk", highRisk.length, COLOURS.red],
    ["Annual protection cost", formatGbp(calculations.reduce((sum, item) => sum + item.annualProtection, 0)), COLOURS.purple],
    ["First-year cost", formatGbp(calculations.reduce((sum, item) => sum + item.firstYear, 0)), COLOURS.cyan],
  ] as const;
  metrics.forEach(([label, value, colour], index) => {
    const x = 0.55 + index * 3.15;
    summary.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.3, w: 2.82, h: 1.02,
      fill: { color: colour }, line: { color: colour }, rectRadius: 0.06,
    });
    summary.addText(String(value), {
      x: x + 0.15, y: 1.5, w: 2.52, h: 0.3, fontSize: 22, bold: true,
      color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
    });
    summary.addText(label.toUpperCase(), {
      x: x + 0.15, y: 1.94, w: 2.52, h: 0.16, fontSize: 8, bold: true,
      color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
    });
  });
  addTable(summary, tableRows(["CTO priority", "Current position"], [
    ["Recovery gaps", highRisk.length
      ? `${highRisk.length} application(s) have high-risk recovery gaps: ${highRisk.map((application) => application.name || "Unnamed application").join(", ")}.`
      : "No high-risk recovery gap is currently recorded."],
    ["Testing assurance", `${applications.filter((application) =>
      [application.locTested, application.cldTested, application.drTested].includes("Yes"),
    ).length}/${applications.length} application(s) have at least one recovery route tested.`],
    ["Offsite resilience", `${applications.filter((application) => application.cldAvail === "Yes").length}/${applications.length} application(s) have a cloud or offsite backup copy.`],
    ["Disaster recovery", `${applications.filter((application) => application.drAvail === "Yes").length}/${applications.length} application(s) have an offsite DR capability.`],
    ["Business continuity", `${applications.filter((application) => application.bcIncluded === "Yes").length}/${applications.length} application(s) are included in a business continuity plan.`],
  ]), {
    x: 0.55, y: 2.8, w: 12.2, colW: [2.4, 9.8],
    rowH: [0.38, 0.62, 0.62, 0.62, 0.62, 0.62], fontSize: 10,
  });

  const dashboard = pptx.addSlide();
  addHeader(dashboard, "Resilience dashboard", `${scopeName} · coverage and recovery assurance`, COLOURS.cyan);
  const dial = (x: number, value: number, title: string, caption: string) => {
    const rounded = Math.max(0, Math.min(100, Math.round(value)));
    const colour = rounded >= 75 ? COLOURS.green : rounded >= 50 ? COLOURS.amber : COLOURS.red;
    dashboard.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.3, w: 3.95, h: 1.75,
      fill: { color: COLOURS.white }, line: { color: COLOURS.line }, rectRadius: 0.06,
    });
    dashboard.addChart(pptx.ChartType.doughnut, [{
      name: title,
      labels: [title, "Remaining"],
      values: [rounded, 100 - rounded],
    }], {
      x: x + 0.12, y: 1.38, w: 1.6, h: 1.6, holeSize: 72,
      chartColors: [colour, "E2E8F0"], showLegend: false, showLabel: false,
      showValue: false, showPercent: false, dataBorder: { pt: 0, color: COLOURS.white },
    });
    dashboard.addText(`${rounded}%`, {
      x: x + 0.12, y: 1.9, w: 1.6, h: 0.5,
      align: "center", bold: true, fontSize: 20, color: colour, margin: 0,
    });
    dashboard.addText(title, {
      x: x + 1.85, y: 1.75, w: 1.95, h: 0.3,
      bold: true, fontSize: 13, color: COLOURS.navy, margin: 0,
    });
    dashboard.addText(caption, {
      x: x + 1.85, y: 2.1, w: 1.95, h: 0.6,
      fontSize: 9, color: COLOURS.slate, margin: 0,
    });
  };
  const share = (count: number) => applications.length ? count / applications.length * 100 : 0;
  dial(0.55, share(calculations.filter((item) => item.gapRisk === "Within requirement").length), "Meets RTO / RPO", "Current recovery meets the business requirement");
  dial(4.675, share(applications.filter((item) => item.bkProtected === "Yes").length), "Backed up", "Applications with backup confirmed");
  dial(8.8, share(applications.filter((item) => item.drAvail === "Yes").length), "DR available", "Applications with a DR option");
  const chartRows = applications.slice(0, 10).map((application, index) => ({
    name: (application.name || `Application ${index + 1}`).slice(0, 26),
    required: Number(benchmarkFor(application, benchmarks).drRto) || 0,
    achievable: Number(application.drAchievedRto) || 0,
  })).reverse();
  dashboard.addShape(pptx.ShapeType.roundRect, {
    x: 0.55, y: 3.25, w: 7.4, h: 3.7,
    fill: { color: COLOURS.white }, line: { color: COLOURS.line }, rectRadius: 0.06,
  });
  dashboard.addText("Recovery time: required vs achievable", {
    x: 0.82, y: 3.42, w: 5.2, h: 0.25,
    fontSize: 14, bold: true, color: COLOURS.navy, margin: 0,
  });
  dashboard.addChart(pptx.ChartType.bar, [
    { name: "Achievable RTO", labels: chartRows.map((item) => item.name), values: chartRows.map((item) => item.achievable) },
    { name: "Required RTO", labels: chartRows.map((item) => item.name), values: chartRows.map((item) => item.required) },
  ], {
    x: 0.7, y: 3.75, w: 7.1, h: 3.05, barDir: "bar", barGrouping: "clustered",
    chartColors: [COLOURS.pink, COLOURS.purple], showValue: true, dataLabelFontSize: 8,
    showLegend: true, legendPos: "b", legendFontSize: 9, catAxisLabelFontSize: 9,
    valAxisLabelFontSize: 8, valGridLine: { color: "E2E8F0", size: 0.5 },
  });
  dashboard.addShape(pptx.ShapeType.roundRect, {
    x: 8.2, y: 3.25, w: 4.55, h: 3.7,
    fill: { color: COLOURS.white }, line: { color: COLOURS.line }, rectRadius: 0.06,
  });
  dashboard.addText("Recovery gap risk", {
    x: 8.47, y: 3.42, w: 3, h: 0.25,
    fontSize: 14, bold: true, color: COLOURS.navy, margin: 0,
  });
  dashboard.addChart(pptx.ChartType.doughnut, [{
    name: "Applications",
    labels: ["Within requirement", "Medium gap", "High gap", "Not assessed"],
    values: ["Within requirement", "Medium", "High", "Not assessed"].map(
      (label) => calculations.filter((item) => item.gapRisk === label).length,
    ),
  }], {
    x: 8.35, y: 3.75, w: 4.2, h: 3,
    holeSize: 55, chartColors: [COLOURS.green, COLOURS.amber, COLOURS.red, COLOURS.grey],
    showLegend: true, legendPos: "b", legendFontSize: 8, showValue: true,
    dataLabelColor: COLOURS.white, dataLabelFontSize: 10,
  });

  for (let offset = 0; offset < Math.max(applications.length, 1); offset += 8) {
    const slide = pptx.addSlide();
    addHeader(slide, "Master service catalogue", `${scopeName} · application-level resilience`, COLOURS.cyan);
    const rows = applications.slice(offset, offset + 8).map((application) => {
      const calculation = calculateBcdr(application, benchmarks);
      const target = benchmarkFor(application, benchmarks);
      return [
        application.name || "(unnamed)",
        application.category || "—",
        application.critical || "—",
        calculation.costPerHour ? `${formatGbp(calculation.costPerHour)}/hr` : "—",
        application.locAvail || "—",
        `${rtoRpo(target.locRto, target.locRpo)} / ${rtoRpo(application.locAchievedRto, application.locAchievedRpo)}`,
        application.cldAvail || "—",
        `${rtoRpo(target.cldRto, target.cldRpo)} / ${rtoRpo(application.cldAchievedRto, application.cldAchievedRpo)}`,
        application.drAvail || "—",
        `${rtoRpo(target.drRto, target.drRpo)} / ${rtoRpo(application.drAchievedRto, application.drAchievedRpo)}`,
        calculation.annualProtection ? formatGbp(calculation.annualProtection) : "—",
        application.risk || calculation.gapRisk,
      ];
    });
    addTable(slide, tableRows([
      "Application", "Category", "Critical?", "Downtime", "Local", "Local target / achieved",
      "Offsite", "Offsite target / achieved", "DR", "DR target / achieved", "Annual cost", "Risk",
    ], rows), {
      x: 0.35, y: 1.3, w: 12.6,
      colW: [1.65, 0.8, 0.65, 0.8, 0.55, 1.45, 0.55, 1.45, 0.5, 1.45, 0.85, 0.75],
      rowH: 0.55, fontSize: 7.5,
    });
  }

  for (const [index, application] of applications.entries()) {
    const calculation = calculations[index];
    const target = benchmarkFor(application, benchmarks);
    const name = application.name || `Application ${index + 1}`;
    const text = (key: string) => application[key]?.trim() || "—";

    const applicationSlide = pptx.addSlide();
    addHeader(
      applicationSlide,
      name,
      `${scopeName} · one-page backup, recovery and continuity assessment`,
      COLOURS.pink,
    );
    const applicationMetrics = [
      ["Business critical", text("critical"), COLOURS.navy],
      ["Recovery gap", calculation.gapRisk, calculation.gapRisk === "High" ? COLOURS.red : calculation.gapRisk === "Medium" ? COLOURS.amber : COLOURS.green],
      ["Outage cost", calculation.outageCost ? formatGbp(calculation.outageCost) : "—", COLOURS.purple],
      ["Annual protection", calculation.annualProtection ? formatGbp(calculation.annualProtection) : "—", COLOURS.cyan],
    ] as const;
    applicationMetrics.forEach(([label, value, colour], metricIndex) => {
      const x = 0.55 + metricIndex * 3.08;
      applicationSlide.addShape(pptx.ShapeType.roundRect, {
        x, y: 1.12, w: 2.82, h: 0.68,
        fill: { color: colour }, line: { color: colour }, rectRadius: 0.04,
      });
      applicationSlide.addText(String(value), {
        x: x + 0.1, y: 1.25, w: 2.62, h: 0.22, fontSize: 14, bold: true,
        color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
      });
      applicationSlide.addText(label.toUpperCase(), {
        x: x + 0.1, y: 1.55, w: 2.62, h: 0.12, fontSize: 7, bold: true,
        color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
      });
    });
    addTable(applicationSlide, tableRows(["Business & service profile", "Current position"], [
      ["Service", `${text("description")} Owner: ${text("bizOwner")} · Supplier: ${text("vendor")}`],
      ["Downtime effect", `${text("unavailable")} Maximum tolerable downtime: ${hoursLabel(application.mtd)} · Cost: ${formatGbp(calculation.costPerHour)}/hour.`],
      ["Hosting, data & protection", `${text("hostModel")} · Primary: ${text("hostPrimary")} · Data: ${formatSize(calculation.dataGb)} · Sensitive: ${text("dataSensitive")} · Backup: ${text("bkProtected")} · ${text("bkProduct")} · Retention: ${text("bkRetention")} · Immutable: ${text("cldImmutable")}`],
      ["Continuity & assurance", `DR: ${text("drAvail")} · Runbook: ${text("drRunbook")} · BCP: ${text("bcIncluded")} · Evidence: ${text("tsEvidence")}`],
    ]), {
      x: 0.55, y: 1.98, w: 12.2, colW: [2.05, 10.15],
      rowH: [0.3, 0.44, 0.54, 0.5, 0.46], fontSize: 7.8,
    });
    addTable(applicationSlide, tableRows([
      "Recovery route", "Available", "Desired RTO", "Desired RPO", "Tested", "Achieved RTO", "Achieved RPO",
    ], [
      ["Local backup", text("locAvail"), hoursLabel(target.locRto), hoursLabel(target.locRpo), text("locTested"), hoursLabel(application.locAchievedRto), hoursLabel(application.locAchievedRpo)],
      ["Cloud / offsite", text("cldAvail"), hoursLabel(target.cldRto), hoursLabel(target.cldRpo), text("cldTested"), hoursLabel(application.cldAchievedRto), hoursLabel(application.cldAchievedRpo)],
      ["Disaster recovery", text("drAvail"), hoursLabel(target.drRto), hoursLabel(target.drRpo), text("drTested"), hoursLabel(application.drAchievedRto), hoursLabel(application.drAchievedRpo)],
      ["Overall assessed gap", calculation.gapRisk, "—", "—", "—", gapText(calculation.rtoGap), gapText(calculation.rpoGap)],
    ]), {
      x: 0.55, y: 4.18, w: 12.2,
      colW: [2.1, 1.1, 1.55, 1.55, 1.05, 2.45, 2.4],
      rowH: 0.34, fontSize: 7.3,
    });
    addTable(applicationSlide, tableRows(["CTO assessment", "Detail"], [
      ["Key finding", text("findings")],
      ["Required action", `${text("action")}: ${text("recommendations")}`],
      ["Comments", text("assessorComments")],
    ]), {
      x: 0.55, y: 6.02, w: 12.2, colW: [1.8, 10.4],
      rowH: [0.28, 0.32, 0.4, 0.34], fontSize: 7.3,
    });
  }

  return pptx;
}
