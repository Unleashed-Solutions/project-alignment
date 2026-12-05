import PptxGenJS from "pptxgenjs";
import {
  assessmentQuestionReference,
  assessmentSourceLinks,
  assessmentSourceUrl,
  type ServiceAssessmentDefinition,
} from "@/lib/service-assessments";
import {
  M365_PILLARS,
  M365_TENANT_FIELDS,
  MSP_ORGANISATION_FIELDS,
  MSP_SCORE_GUIDANCE,
  SPECIALIST_META_KEY,
  calculateM365Scenario,
  formatGbp,
  parseM365SpecialistData,
  parseMspExtras,
  parseMspSpecialistData,
  summariseMspServices,
} from "@/lib/specialist-assessments";

export interface ServiceAssessmentReportAnswer {
  questionKey: string;
  answer: string | null;
  score: number | null;
  status: string | null;
  evidence: string | null;
  notes: string | null;
}

export interface ServiceAssessmentPresentationOptions {
  presentation?: PptxGenJS;
  includeCover?: boolean;
  includeNarrativePages?: boolean;
}

type AssessmentState = "pass" | "review" | "fail" | "unanswered";

const COLOURS = {
  navy: "071A3F",
  cyan: "00D4FF",
  purple: "7E3AED",
  pink: "FF2AA0",
  white: "FFFFFF",
  slate: "64748B",
  pale: "EBF8FF",
  line: "D9E7F5",
  green: "059669",
  amber: "F59E0B",
  red: "B91C1C",
  grey: "94A3B8",
};
const COMPLIANCE_ASSESSMENTS = new Set([
  "cyber-essentials-pre-assessment",
  "cyber-essentials-plus",
  "iso-27001",
  "cis-controls",
]);

function resultLabel(
  definition: ServiceAssessmentDefinition,
  answer: ServiceAssessmentReportAnswer | undefined,
) {
  if (definition.scoring === "maturity") {
    return answer?.score == null ? "Not assessed" : `${answer.score}/5`;
  }
  if (definition.scoring === "status") {
    const status = answer?.status;
    return status && status !== "not-assessed"
      ? status.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ")
      : "Not assessed";
  }
  return answer?.answer || "Not answered";
}

function resultColour(label: string) {
  const value = label.toLowerCase();
  if (value.includes("excellent") || value.includes("pass") || value === "yes" || /^[45]\/5$/.test(value)) return COLOURS.green;
  if (value.includes("review") || value.includes("partial") || /^[23]\/5$/.test(value)) return COLOURS.amber;
  if (value.includes("fail") || value === "no" || /^[01]\/5$/.test(value)) return COLOURS.red;
  return COLOURS.grey;
}

function assessmentState(
  definition: ServiceAssessmentDefinition,
  answer: ServiceAssessmentReportAnswer | undefined,
): AssessmentState {
  if (!answer || (!answer.answer && !answer.status && !answer.evidence && !answer.notes && answer.score == null)) {
    return "unanswered";
  }
  if (definition.scoring === "maturity") {
    if (answer.score == null) return "unanswered";
    if (answer.score >= 4) return "pass";
    if (answer.score >= 2) return "review";
    return "fail";
  }
  if (definition.scoring === "status") {
    const value = answer.status?.toLowerCase();
    if (value === "excellent" || value === "pass") return "pass";
    if (value === "partial" || value === "review") return "review";
    if (value === "fail") return "fail";
    return "unanswered";
  }
  const value = answer.answer?.trim().toLowerCase();
  if (["yes", "pass", "compliant", "complete"].includes(value ?? "")) return "pass";
  if (["partially", "partial", "review", "in progress"].includes(value ?? "")) return "review";
  if (["no", "fail", "non-compliant", "not compliant"].includes(value ?? "")) return "fail";
  return value ? "pass" : "unanswered";
}

function stateLabel(state: AssessmentState, responseMode = false) {
  if (state === "pass") return responseMode ? "Answered" : "Pass";
  if (state === "review") return "Review";
  if (state === "fail") return responseMode ? "No / negative" : "Fail";
  return "Evidence gap";
}

function stateColour(state: AssessmentState) {
  if (state === "pass") return COLOURS.green;
  if (state === "review") return COLOURS.amber;
  if (state === "fail") return COLOURS.red;
  return COLOURS.grey;
}

function answerDetail(
  definition: ServiceAssessmentDefinition,
  answer: ServiceAssessmentReportAnswer | undefined,
) {
  if (definition.id === "msp-supplier-review") {
    const extras = parseMspExtras(answer?.answer);
    return [
      extras.importance ? `Importance: ${extras.importance}` : "",
      extras.position ? `Current position: ${extras.position}` : "",
      answer?.evidence ? `Evidence reviewed: ${answer.evidence}` : "",
      answer?.notes ? `Assessor notes: ${answer.notes}` : "",
      extras.risk ? `Risk / issue: ${extras.risk}` : "",
      extras.recommendation ? `Recommendation: ${extras.recommendation}` : "",
      extras.futureRequirement ? `Future requirement: ${extras.futureRequirement}` : "",
      extras.customerComments ? `Customer comments: ${extras.customerComments}` : "",
    ].filter(Boolean).join("\n\n") || "No evidence, specialist assessment or recommendation has been recorded.";
  }
  return [
    answer?.answer ? `Manual answer: ${answer.answer}` : "",
    answer?.evidence ? `Justification / evidence: ${answer.evidence}` : "",
    answer?.notes ? `Assessor notes / actions: ${answer.notes}` : "",
  ].filter(Boolean).join("\n\n") || "No manual answer, justification or action has been recorded.";
}

export async function createServiceAssessmentPresentation({
  definition,
  clientName,
  siteName,
  answers,
  options = {},
}: {
  definition: ServiceAssessmentDefinition;
  clientName: string;
  siteName?: string | null;
  answers: ServiceAssessmentReportAnswer[];
  options?: ServiceAssessmentPresentationOptions;
}) {
  const pptx = options.presentation ?? new PptxGenJS();
  if (!options.presentation) {
    pptx.layout = "LAYOUT_WIDE";
    pptx.author = "Unleashed";
    pptx.company = "Unleashed";
    pptx.subject = definition.title;
    pptx.title = `${definition.title} - ${clientName}`;
    pptx.theme = { headFontFace: "Aptos Display", bodyFontFace: "Aptos" };
  }

  const answerLookup = new Map(answers.map((answer) => [answer.questionKey, answer]));
  const questionResults = definition.questions.map((question) => ({
    question,
    answer: answerLookup.get(question.id),
    state: assessmentState(definition, answerLookup.get(question.id)),
  }));
  const counts = {
    pass: questionResults.filter((item) => item.state === "pass").length,
    review: questionResults.filter((item) => item.state === "review").length,
    fail: questionResults.filter((item) => item.state === "fail").length,
    unanswered: questionResults.filter((item) => item.state === "unanswered").length,
  };
  const responseMode = definition.scoring === "response";
  const complianceMode = COMPLIANCE_ASSESSMENTS.has(definition.id);
  const answered = questionResults.filter(({ answer }) =>
    Boolean(
      answer?.answer?.trim() ||
      (answer?.status && answer.status !== "not-assessed") ||
      answer?.evidence?.trim() ||
      answer?.notes?.trim() ||
      answer?.score != null,
    ),
  ).length;
  const sectionNames = [...new Set(definition.questions.map((question) => question.section))];
  const includeCover = options.includeCover ?? true;
  const includeNarrativePages = options.includeNarrativePages ?? includeCover;
  const scopeName = siteName ? `${clientName} - ${siteName}` : clientName;

  const addEditableNarrativeSlide = (title: string, colour: string) => {
    const slide = pptx.addSlide();
    slide.background = { color: COLOURS.pale };
    slide.addText(title, {
      x: 0.55, y: 0.35, w: 8.5, h: 0.38, fontSize: 24, bold: true,
      color: COLOURS.navy, margin: 0,
    });
    slide.addText(`${scopeName} · editable PowerPoint narrative page`, {
      x: 0.55, y: 0.82, w: 9, h: 0.22, fontSize: 10, color: COLOURS.slate, margin: 0,
    });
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
      x: 0.92, y: 2.25, w: 11.45, h: 0.3, fontSize: 11, italic: true,
      color: COLOURS.slate, margin: 0,
    });
    slide.addText(" ", {
      x: 0.92, y: 2.85, w: 11.45, h: 3.35, fontSize: 16,
      color: COLOURS.navy, margin: 0, breakLine: false,
    });
    slide.addText(`${title} is intentionally blank and editable in PowerPoint.`, {
      x: 0.62, y: 7.1, w: 12.08, h: 0.16, fontSize: 7,
      color: COLOURS.slate, align: "right", margin: 0,
    });
  };

  const addInterpretationAndRoadmapSlide = () => {
    const slide = pptx.addSlide();
    slide.background = { color: COLOURS.pale };
    slide.addText("What this means and the improvement roadmap", {
      x: 0.55, y: 0.3, w: 10.5, h: 0.4, fontSize: 23, bold: true,
      color: COLOURS.navy, margin: 0,
    });
    slide.addText(`${scopeName} · ${definition.shortTitle} · all narrative text is editable in PowerPoint`, {
      x: 0.55, y: 0.78, w: 11.8, h: 0.22, fontSize: 9.5,
      color: COLOURS.slate, margin: 0,
    });

    const meaning = counts.fail > 0
      ? `The assessment identifies ${counts.fail} failed item${counts.fail === 1 ? "" : "s"} and ${counts.review} item${counts.review === 1 ? "" : "s"} requiring review. Leadership should confirm ownership, evidence and prioritised remediation before relying on the affected controls or services.`
      : counts.review > 0
        ? `No failed items are recorded, but ${counts.review} item${counts.review === 1 ? "" : "s"} still require review, stronger evidence or completion. The current position should be treated as partially assured until those actions are closed.`
        : `The recorded assessment position is positive. Continue evidence sampling, accountable ownership and periodic reassessment so that the current level of assurance is maintained as technology and risk change.`;
    const inaction = counts.fail + counts.review + counts.unanswered > 0
      ? "If the identified gaps are not addressed, unresolved risk and weak evidence may become embedded in normal operations. This can increase disruption, security, compliance, cost and supplier-management exposure while making future remediation more urgent and expensive."
      : "If assurance activity stops, evidence will age and previously effective controls may no longer match the organisation's technology, threats or obligations. A positive assessment should therefore be maintained through scheduled review and continuous improvement.";
    const topTiles = [
      ["What does this mean?", meaning, COLOURS.purple],
      ["What if we do nothing?", inaction, COLOURS.pink],
    ];
    topTiles.forEach(([title, text, colour], index) => {
      const x = 0.55 + index * 6.35;
      slide.addShape(pptx.ShapeType.roundRect, {
        x, y: 1.18, w: 6.08, h: 2.15, fill: { color: COLOURS.white },
        line: { color: String(colour), width: 1.5 }, rectRadius: 0.06,
      });
      slide.addText(String(title), {
        x: x + 0.25, y: 1.42, w: 5.55, h: 0.28, fontSize: 15,
        bold: true, color: String(colour), margin: 0,
      });
      slide.addText(String(text), {
        x: x + 0.25, y: 1.87, w: 5.55, h: 1.08, fontSize: 10.5,
        color: COLOURS.navy, margin: 0.02, valign: "top", fit: "shrink",
      });
    });

    const roadmap = [
      ["0-3 months", "Stabilise", "Confirm accountable owners, validate the highest-risk evidence gaps and begin immediate remediation.", COLOURS.red],
      ["3-12 months", "Standardise", "Complete priority actions, establish repeatable governance and evidence routines, and measure improvement.", COLOURS.amber],
      ["12-24 months", "Optimise", "Embed continuous assurance, refresh the assessment baseline and align investment to the next maturity target.", COLOURS.green],
    ];
    roadmap.forEach(([period, heading, text, colour], index) => {
      const x = 0.55 + index * 4.22;
      slide.addShape(pptx.ShapeType.roundRect, {
        x, y: 3.68, w: 3.98, h: 2.75, fill: { color: COLOURS.white },
        line: { color: String(colour), width: 1.5 }, rectRadius: 0.06,
      });
      slide.addText(String(period).toUpperCase(), {
        x: x + 0.22, y: 3.94, w: 3.5, h: 0.22, fontSize: 9,
        bold: true, color: String(colour), margin: 0,
      });
      slide.addText(String(heading), {
        x: x + 0.22, y: 4.3, w: 3.5, h: 0.3, fontSize: 16,
        bold: true, color: COLOURS.navy, margin: 0,
      });
      slide.addText(String(text), {
        x: x + 0.22, y: 4.82, w: 3.5, h: 1.12, fontSize: 10.5,
        color: COLOURS.slate, margin: 0.02, valign: "top", fit: "shrink",
      });
    });
  };

  if (includeCover) {
    const cover = pptx.addSlide();
    cover.background = { color: COLOURS.navy };
    cover.addShape(pptx.ShapeType.ellipse, {
      x: 11.25, y: -0.75, w: 2.8, h: 2.8,
      fill: { color: COLOURS.purple }, line: { color: COLOURS.purple },
    });
    cover.addShape(pptx.ShapeType.ellipse, {
      x: -0.7, y: 6.2, w: 2.1, h: 2.1,
      fill: { color: COLOURS.pink }, line: { color: COLOURS.pink },
    });
    cover.addShape(pptx.ShapeType.roundRect, {
      x: 0.65, y: 1.05, w: 2.7, h: 0.42,
      fill: { color: COLOURS.cyan }, line: { color: COLOURS.cyan }, rectRadius: 0.05,
    });
    cover.addText("FRACTIONAL CTO / CISO", {
      x: 0.65, y: 1.17, w: 2.7, h: 0.16, fontSize: 10, bold: true,
      color: COLOURS.navy, align: "center", margin: 0,
    });
    cover.addText(definition.title, {
      x: 0.65, y: 2.05, w: 11.2, h: 1.05, fontSize: 28, bold: true,
      color: COLOURS.white, margin: 0,
    });
    cover.addText(siteName ? `${clientName} - ${siteName}` : clientName, {
      x: 0.65, y: 3.35, w: 10.8, h: 0.42, fontSize: 20, bold: true,
      color: COLOURS.white, margin: 0,
    });
    cover.addText(`${definition.sourceLabel}\nGenerated ${new Date().toLocaleDateString("en-GB")}`, {
      x: 0.65, y: 4.05, w: 10.8, h: 0.55, fontSize: 11,
      color: "D8F3FF", margin: 0,
    });
  }
  if (includeNarrativePages) {
    addEditableNarrativeSlide("Executive Overview", COLOURS.navy);
    addEditableNarrativeSlide("CTO Summary", COLOURS.purple);
    addInterpretationAndRoadmapSlide();
  }

  if (complianceMode) {
    const grading = pptx.addSlide();
    grading.background = { color: COLOURS.pale };
    grading.addText("Assessor grading guide", {
      x: 0.55, y: 0.35, w: 8.5, h: 0.38, fontSize: 24, bold: true,
      color: COLOURS.navy, margin: 0,
    });
    grading.addText(
      definition.id === "cyber-essentials-pre-assessment"
        ? "Use the exact supplied Danzell / IASME guidance against each question. Excellent and Pass are passing grades."
        : `Use current objective evidence against ${definition.sourceLabel}. Excellent and Pass are passing grades.`,
      { x: 0.55, y: 0.85, w: 12, h: 0.38, fontSize: 10.5, color: COLOURS.slate, margin: 0 },
    );
    const guideRows = definition.id === "cyber-essentials-pre-assessment"
      ? [
          ["Excellent", "Fully meets every applicable NCSC v3.3 requirement and the supplied Danzell guidance across the complete scope, with current evidence and proactive assurance beyond the minimum.", COLOURS.green],
          ["Pass", "Meets every applicable mandatory NCSC v3.3 requirement, scope condition, technical threshold and timeframe, with a complete Danzell answer and sufficient evidence.", "16A34A"],
          ["Review", "May align with NCSC v3.3, but wording, scope, consistency or evidence is incomplete or uncertain and requires validation before it can be treated as passed.", COLOURS.amber],
          ["Fail", "An applicable mandatory NCSC v3.3 requirement, scope condition, technical threshold, timeframe or automatic-failure condition is not met.", COLOURS.red],
        ] as const
      : [
          ["Excellent", "Fully meets the requirement across the complete scope, with current objective evidence, consistent enforcement, testing or monitoring, managed exceptions and proactive improvement.", COLOURS.green],
          ["Pass", "Meets the requirement across the stated scope, is documented and consistently operating, and has sufficient current evidence for an assessor to validate the conclusion.", "16A34A"],
          ["Review", "A relevant control exists but scope, consistency, wording or evidence is incomplete or uncertain. Clarification, validation or improvement is required before treating it as passed.", COLOURS.amber],
          ["Fail", "The requirement is absent, materially ineffective, outside the required scope or unsupported by reliable evidence. Remediation is required.", COLOURS.red],
        ] as const;
    guideRows.forEach(([grade, description, colour], index) => {
      const y = 1.55 + index * 1.28;
      grading.addShape(pptx.ShapeType.roundRect, {
        x: 0.65, y, w: 2.15, h: 0.9, fill: { color: colour },
        line: { color: colour }, rectRadius: 0.05,
      });
      grading.addText(grade, {
        x: 0.85, y: y + 0.29, w: 1.75, h: 0.24, fontSize: 17,
        bold: true, color: COLOURS.white, align: "center", margin: 0,
      });
      grading.addShape(pptx.ShapeType.roundRect, {
        x: 3.05, y, w: 9.65, h: 0.9, fill: { color: COLOURS.white },
        line: { color: COLOURS.line }, rectRadius: 0.05,
      });
      grading.addText(description, {
        x: 3.32, y: y + 0.16, w: 9.1, h: 0.52, fontSize: 10,
        color: "1E293B", margin: 0.02, valign: "middle",
      });
    });
    const sourceLines = assessmentSourceLinks(definition)
      .map((source) => `${source.label}: ${source.url}`)
      .join("\n");
    grading.addText(`Framework sources:\n${sourceLines || definition.sourceLabel}`, {
      x: 0.65, y: 6.66, w: 12, h: 0.42, fontSize: 6.8,
      italic: true, color: COLOURS.slate, margin: 0,
    });
  }

  if (definition.id === "cis-controls") {
    const levelSlide = pptx.addSlide();
    levelSlide.background = { color: COLOURS.pale };
    levelSlide.addText("CIS Controls implementation levels", {
      x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true,
      color: COLOURS.navy, margin: 0,
    });
    levelSlide.addText(
      "The full Audit Builder assessment contains one Level 1, Level 2 and Level 3 question for each of the 18 CIS Controls. The levels are cumulative and CIS does not define a Level 4.",
      { x: 0.55, y: 0.85, w: 12, h: 0.42, fontSize: 10.5, color: COLOURS.slate, margin: 0 },
    );
    const levelDefinitions = [
      { level: 1, title: "CIS Level 1 · IG1", description: "Foundational cyber hygiene and essential safeguards.", colour: COLOURS.cyan },
      { level: 2, title: "CIS Level 2 · IG2", description: "Managed, measured and consistently governed controls.", colour: COLOURS.purple },
      { level: 3, title: "CIS Level 3 · IG3", description: "Advanced, threat-led testing and continuous improvement.", colour: COLOURS.pink },
    ] as const;
    const levelRows = levelDefinitions.map((item) => {
      const rows = questionResults.filter(({ question }) => question.tier === item.level);
      const statusCount = (status: string) =>
        rows.filter(({ answer }) => answer?.status?.toLowerCase() === status).length;
      return [
        { text: item.title, options: { bold: true, color: COLOURS.white, fill: { color: item.colour } } },
        { text: String(rows.length) },
        { text: String(statusCount("excellent")) },
        { text: String(statusCount("pass")) },
        { text: String(statusCount("review") + statusCount("partial")) },
        { text: String(statusCount("fail")) },
        { text: String(rows.filter(({ answer }) => !answer?.status || answer.status === "not-assessed").length) },
      ];
    });
    levelSlide.addTable(
      [
        [
          { text: "CIS level", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Questions", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Excellent", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.green } } },
          { text: "Pass", options: { bold: true, color: COLOURS.white, fill: { color: "16A34A" } } },
          { text: "Review", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.amber } } },
          { text: "Fail", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.red } } },
          { text: "Not assessed", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.grey } } },
        ],
        ...levelRows,
      ],
      {
        x: 0.55, y: 1.55, w: 12.2, h: 1.9,
        colW: [3.1, 1.25, 1.45, 1.25, 1.25, 1.2, 1.7],
        rowH: [0.42, 0.48, 0.48, 0.48], fontSize: 9.5, margin: 0.055,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
    levelDefinitions.forEach((item, index) => {
      const x = 0.55 + index * 4.22;
      levelSlide.addShape(pptx.ShapeType.roundRect, {
        x, y: 4.05, w: 3.98, h: 2.1,
        fill: { color: COLOURS.white }, line: { color: item.colour, width: 1.5 }, rectRadius: 0.05,
      });
      levelSlide.addText(item.title, {
        x: x + 0.22, y: 4.34, w: 3.5, h: 0.28, fontSize: 15, bold: true,
        color: item.colour, margin: 0,
      });
      levelSlide.addText(item.description, {
        x: x + 0.22, y: 4.9, w: 3.5, h: 0.62, fontSize: 10.5,
        color: COLOURS.navy, margin: 0.02, valign: "top",
      });
      levelSlide.addText("18 questions · one for every CIS Control", {
        x: x + 0.22, y: 5.72, w: 3.5, h: 0.2, fontSize: 8.5, bold: true,
        color: COLOURS.slate, margin: 0,
      });
    });
  }

  if (definition.id === "msp-supplier-review") {
    const specialist = parseMspSpecialistData(answerLookup.get(SPECIALIST_META_KEY)?.answer);
    const commercial = summariseMspServices(specialist.services);

    const grading = pptx.addSlide();
    grading.background = { color: COLOURS.pale };
    grading.addText("MSP / IT services scoring guide", {
      x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    grading.addText("Use the weighted 0-5 scale against objective service, contract, performance and commercial evidence.", {
      x: 0.55, y: 0.85, w: 12, h: 0.3, fontSize: 10.5, color: COLOURS.slate, margin: 0,
    });
    grading.addTable(
      [
        [
          { text: "Score", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Assessment", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Assessor interpretation", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...MSP_SCORE_GUIDANCE.map((item) => [
          { text: `${item.score}/5`, options: { bold: true, color: COLOURS.white, fill: { color: resultColour(`${item.score}/5`) } } },
          { text: item.label },
          { text: item.description },
        ]),
      ],
      {
        x: 0.55, y: 1.35, w: 12.2, h: 5.5, colW: [1.2, 3.1, 7.9],
        rowH: [0.42, ...MSP_SCORE_GUIDANCE.map(() => 0.75)], fontSize: 10, margin: 0.06,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );

    const organisation = pptx.addSlide();
    organisation.background = { color: COLOURS.pale };
    organisation.addText("Organisation and assessment context", {
      x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    organisation.addTable(
      [
        [
          { text: "Context", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Recorded detail", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...MSP_ORGANISATION_FIELDS.map(([key, label]) => [
          { text: label },
          { text: specialist.organisation[key] || "Not recorded" },
        ]),
      ],
      {
        x: 0.55, y: 1.15, w: 12.2, h: 5.9, colW: [3.2, 9],
        rowH: [0.38, ...MSP_ORGANISATION_FIELDS.map(() => 0.52)], fontSize: 9.5, margin: 0.055,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );

    const weighted = pptx.addSlide();
    weighted.background = { color: COLOURS.pale };
    weighted.addText("Weighted supplier performance", {
      x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    const weightedRows = sectionNames.map((section) => {
      const rows = questionResults.filter((item) => item.question.section === section);
      const scores = rows.flatMap((item) => item.answer?.score == null ? [] : [item.answer.score]);
      const average = scores.length ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;
      const weight = rows[0]?.question.weight ?? 0;
      return [
        { text: section },
        { text: `${weight}%` },
        { text: scores.length ? average.toFixed(1) : "—" },
        { text: scores.length ? `${Math.round((average / 5) * 100)}%` : "Not assessed" },
        { text: specialist.sectionNotes[section] || "No supporting section data recorded." },
      ];
    });
    weighted.addTable(
      [
        [
          { text: "Section", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Weight", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
          { text: "Score /5", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
          { text: "Assurance", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
          { text: "Supporting data", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...weightedRows,
      ],
      {
        x: 0.4, y: 1.15, w: 12.5, h: 5.95, colW: [3.1, 0.8, 0.9, 1.2, 6.5],
        rowH: [0.38, ...weightedRows.map(() => 0.53)], fontSize: 8.3, margin: 0.045,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );

    const commercials = pptx.addSlide();
    commercials.background = { color: COLOURS.pale };
    commercials.addText("Commercial and contract summary", {
      x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    [
      ["Monthly recurring", formatGbp(commercial.monthly)],
      ["Annual recurring", formatGbp(commercial.annualRecurring)],
      ["First-year cost", formatGbp(commercial.firstYear)],
      ["Three-year cost", formatGbp(commercial.threeYear)],
      ["Unused licences", formatGbp(commercial.unusedLicenceCost)],
    ].forEach(([label, value], index) => {
      const x = 0.55 + index * 2.47;
      commercials.addShape(pptx.ShapeType.roundRect, {
        x, y: 1.15, w: 2.22, h: 1.05, fill: { color: index === 4 ? COLOURS.pink : COLOURS.navy },
        line: { color: index === 4 ? COLOURS.pink : COLOURS.navy }, rectRadius: 0.05,
      });
      commercials.addText(value, { x: x + 0.1, y: 1.37, w: 2.02, h: 0.28, fontSize: 17, bold: true, color: COLOURS.white, align: "center", margin: 0 });
      commercials.addText(label, { x: x + 0.1, y: 1.78, w: 2.02, h: 0.15, fontSize: 7.5, bold: true, color: COLOURS.white, align: "center", margin: 0 });
    });
    commercials.addTable(
      [
        [
          { text: "Category", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Services", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Annual recurring", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...commercial.byCategory.map((item) => [
          { text: item.category },
          { text: String(item.count) },
          { text: formatGbp(item.annual) },
        ]),
      ],
      {
        x: 0.55, y: 2.55, w: 6.2, h: 4.1, colW: [3.5, 1.1, 1.6],
        rowH: 0.35, fontSize: 8.5, margin: 0.05, border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
    commercials.addTable(
      [
        [
          { text: "Optimisation flag", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Detail", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        [{ text: "Possible duplicates" }, { text: commercial.duplicates.join(", ") || "None" }],
        [{ text: "Unknown costs" }, { text: String(commercial.unknownCosts.length) }],
        [{ text: "Unknown renewals" }, { text: String(commercial.unknownRenewals.length) }],
        [{ text: "Renewing within 6 months" }, { text: commercial.renewingSoon.map((item) => item.name || item.product).join(", ") || "None" }],
        [{ text: "End of support within 12 months" }, { text: commercial.endOfSupport.map((item) => item.name || item.product).join(", ") || "None" }],
      ],
      {
        x: 7, y: 2.55, w: 5.75, h: 4.1, colW: [2.25, 3.5],
        rowH: [0.38, 0.55, 0.45, 0.45, 0.75, 0.75], fontSize: 8.5, margin: 0.05,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );

    for (let offset = 0; offset < commercial.rows.length; offset += 8) {
      const page = commercial.rows.slice(offset, offset + 8);
      const services = pptx.addSlide();
      services.background = { color: COLOURS.pale };
      services.addText("Service, product and cost register", {
        x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
      });
      services.addTable(
        [
          [
            { text: "Service / product", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Supplier", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Criticality", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Annual cost", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Renewal / support", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Outcome / notes", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          ],
          ...page.map((item) => [
            { text: `${item.name || item.product}\n${item.category}` },
            { text: item.supplier || "Not recorded" },
            { text: item.criticality || "Not recorded" },
            { text: formatGbp(Number(item.monthlyCost || 0) * 12 + Number(item.annualCost || 0)) },
            { text: `Renewal: ${item.renewalDate || "unknown"}\nEnd of support: ${item.endOfSupport || "unknown"}` },
            { text: `${item.outcome || "Further review required"}\n${item.notes}` },
          ]),
        ],
        {
          x: 0.35, y: 1.15, w: 12.65, h: 5.95, colW: [2.3, 1.6, 1.2, 1.3, 2.35, 3.9],
          rowH: [0.38, ...page.map(() => 0.66)], fontSize: 7.8, margin: 0.04,
          border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
        },
      );
    }
  }

  if (definition.id === "m365-hardening") {
    const specialist = parseM365SpecialistData(answerLookup.get(SPECIALIST_META_KEY)?.answer);
    const scenario = calculateM365Scenario(specialist);

    const tenant = pptx.addSlide();
    tenant.background = { color: COLOURS.pale };
    tenant.addText("Microsoft 365 tenant overview", {
      x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    tenant.addTable(
      [
        [
          { text: "Tenant context", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Recorded detail", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...M365_TENANT_FIELDS.map(([key, label]) => [
          { text: label },
          { text: specialist.tenant[key] || "Not recorded" },
        ]),
      ],
      {
        x: 0.55, y: 1.15, w: 12.2, h: 5.95, colW: [3.25, 8.95],
        rowH: [0.38, ...M365_TENANT_FIELDS.map(() => 0.48)], fontSize: 9.2, margin: 0.05,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );

    const score = pptx.addSlide();
    score.background = { color: COLOURS.pale };
    score.addText("Microsoft Secure Score and predicted improvement", {
      x: 0.55, y: 0.35, w: 11.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    [
      ["Current", scenario.currentPercent],
      ["After priorities", scenario.priorityPercent],
      ["After all improvements", scenario.allPercent],
    ].forEach(([label, value], index) => {
      const x = 0.65 + index * 4.15;
      const colour = Number(value) >= 75 ? COLOURS.green : Number(value) >= 50 ? COLOURS.amber : COLOURS.red;
      score.addShape(pptx.ShapeType.roundRect, {
        x, y: 1.2, w: 3.75, h: 1.25, fill: { color: COLOURS.white },
        line: { color: COLOURS.line }, rectRadius: 0.05,
      });
      score.addText(`${Number(value).toFixed(1)}%`, {
        x: x + 0.2, y: 1.48, w: 1.35, h: 0.35, fontSize: 23, bold: true, color: colour, margin: 0,
      });
      score.addText(String(label), {
        x: x + 1.65, y: 1.48, w: 1.85, h: 0.35, fontSize: 12, bold: true, color: COLOURS.navy, margin: 0,
      });
    });
    score.addTable(
      [
        [
          { text: "Pillar", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Current points", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Available points", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Current %", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Comments", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...M365_PILLARS.map((pillar) => {
          const current = Number(specialist.secureScore[`${pillar}Current`] || 0);
          const available = Number(specialist.secureScore[`${pillar}Available`] || 0);
          return [
            { text: pillar },
            { text: String(current) },
            { text: String(available) },
            { text: available > 0 ? `${((current / available) * 100).toFixed(1)}%` : "—" },
            { text: specialist.secureScore[`${pillar}Comments`] || "No comments recorded." },
          ];
        }),
      ],
      {
        x: 0.55, y: 2.85, w: 12.2, h: 3.45, colW: [2.2, 1.5, 1.6, 1.3, 5.6],
        rowH: [0.4, ...M365_PILLARS.map(() => 0.55)], fontSize: 9.2, margin: 0.05,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
    score.addText("Predicted Secure Score improvement is an estimate, not a guaranteed Microsoft result.", {
      x: 0.55, y: 6.75, w: 12.2, h: 0.2, fontSize: 8, italic: true, color: COLOURS.slate, margin: 0,
    });

    const orderedImprovements = [...specialist.improvements].sort((a, b) =>
      ["Critical", "High", "Medium", "Low"].indexOf(a.risk) - ["Critical", "High", "Medium", "Low"].indexOf(b.risk),
    );
    for (const [index, item] of orderedImprovements.slice(0, 10).entries()) {
      const improvement = pptx.addSlide();
      improvement.background = { color: COLOURS.pale };
      improvement.addText(`Priority ${String(index + 1).padStart(2, "0")}: ${item.action || "Untitled improvement"}`, {
        x: 0.55, y: 0.35, w: 11.7, h: 0.55, fontSize: 22, bold: true, color: COLOURS.navy, margin: 0,
      });
      improvement.addTable(
        [
          [
            { text: "Risk", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Tier", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Effort", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "User impact", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Expected gain", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Owner / target", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          ],
          [
            { text: item.risk || "Not recorded" },
            { text: item.tier || "Not recorded" },
            { text: item.effort || "Not recorded" },
            { text: item.userImpact || "Not recorded" },
            { text: `+${scenario.gain(item)} points` },
            { text: `${item.owner || "Unassigned"}\n${item.targetDate || "No date"}` },
          ],
        ],
        {
          x: 0.55, y: 1.2, w: 12.2, h: 1.05, colW: [1.6, 1.6, 1.6, 1.6, 2, 3.8],
          rowH: [0.35, 0.6], fontSize: 9, margin: 0.05, border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
        },
      );
      improvement.addTable(
        [
          [
            { text: "Assessment topic", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Specialist detail", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          ],
          [{ text: "Current configuration" }, { text: item.currentConfiguration || "Not recorded" }],
          [{ text: "Finding" }, { text: item.finding || "Not recorded" }],
          [{ text: "Risk / why this matters" }, { text: item.riskDetail || "Not recorded" }],
          [{ text: "Recommendation" }, { text: item.recommendation || "Not recorded" }],
          [{ text: "Implementation notes" }, { text: item.implementationNotes || "Not recorded" }],
          [{ text: "Evidence / customer comments" }, { text: [item.evidence, item.customerComments].filter(Boolean).join("\n") || "Not recorded" }],
        ],
        {
          x: 0.55, y: 2.55, w: 12.2, h: 4.25, colW: [2.8, 9.4],
          rowH: [0.35, 0.62, 0.62, 0.62, 0.72, 0.62, 0.62], fontSize: 9, margin: 0.05,
          border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
        },
      );
    }

    if (orderedImprovements.length > 0) {
      for (let offset = 0; offset < orderedImprovements.length; offset += 10) {
        const page = orderedImprovements.slice(offset, offset + 10);
        const delivery = pptx.addSlide();
        delivery.background = { color: COLOURS.pale };
        delivery.addText("Microsoft 365 hardening delivery tracker", {
          x: 0.55, y: 0.35, w: 10.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
        });
        delivery.addTable(
          [
            [
              { text: "Improvement", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
              { text: "Risk", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
              { text: "Owner", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
              { text: "Status", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
              { text: "Target", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
              { text: "Est. gain", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            ],
            ...page.map((item) => [
              { text: item.action || "Untitled" },
              { text: item.risk || "—" },
              { text: item.owner || "Unassigned" },
              { text: item.status || "Not started" },
              { text: item.targetDate || "—" },
              { text: `+${scenario.gain(item)}` },
            ]),
          ],
          {
            x: 0.45, y: 1.15, w: 12.45, h: 5.9, colW: [4.6, 1.15, 1.8, 1.7, 1.55, 1.65],
            rowH: [0.4, ...page.map(() => 0.52)], fontSize: 9, margin: 0.05,
            border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
          },
        );
      }
    }
  }

  const summary = pptx.addSlide();
  summary.background = { color: COLOURS.pale };
  summary.addText("Executive assessment summary", {
    x: 0.55, y: 0.35, w: 8.5, h: 0.38, fontSize: 24, bold: true,
    color: COLOURS.navy, margin: 0,
  });
  [
    [responseMode ? "Answered / positive" : complianceMode ? "Passing (Excellent + Pass)" : "Pass", counts.pass, COLOURS.green],
    ["Review", counts.review, COLOURS.amber],
    [responseMode ? "No / negative" : "Fail", counts.fail, COLOURS.red],
    ["Evidence gaps", counts.unanswered, COLOURS.grey],
  ].forEach(([label, value, colour], index) => {
    const x = 0.55 + index * 3.12;
    summary.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.15, w: 2.82, h: 1.05, fill: { color: String(colour) },
      line: { color: String(colour) }, rectRadius: 0.06,
    });
    summary.addText(String(value), {
      x: x + 0.15, y: 1.34, w: 2.5, h: 0.3, fontSize: 24, bold: true,
      color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
    });
    summary.addText(String(label), {
      x: x + 0.15, y: 1.77, w: 2.5, h: 0.18, fontSize: 9, bold: true,
      color: colour === COLOURS.cyan ? COLOURS.navy : COLOURS.white, align: "center", margin: 0,
    });
  });
  summary.addText(definition.description, {
    x: 0.65, y: 2.7, w: 12, h: 0.7, fontSize: 15, bold: true,
    color: COLOURS.navy, margin: 0.04, breakLine: false,
  });
  summary.addText(
    `${answered}/${definition.questions.length} questions assessed (${Math.round((answered / Math.max(1, definition.questions.length)) * 100)}% complete) across ${sectionNames.length} sections. Green is passed, amber requires review, red is failed and grey is an evidence gap. Manual CTO comments and recorded evidence are retained against each question.`,
    { x: 0.65, y: 3.6, w: 12, h: 0.55, fontSize: 11, color: COLOURS.slate, margin: 0.04 },
  );
  summary.addShape(pptx.ShapeType.roundRect, {
    x: 0.65, y: 4.55, w: 12, h: 1.7,
    fill: { color: COLOURS.white }, line: { color: COLOURS.line }, rectRadius: 0.05,
  });
  summary.addText("CTO interpretation", {
    x: 0.95, y: 4.84, w: 3, h: 0.25, fontSize: 15, bold: true, color: COLOURS.navy, margin: 0,
  });
  summary.addText(
    responseMode
      ? `${answered}/${definition.questions.length} supplied questions have a recorded response. ${counts.fail} negative answer${counts.fail === 1 ? "" : "s"}, ${counts.review} partial or review answer${counts.review === 1 ? "" : "s"} and ${counts.unanswered} unanswered item${counts.unanswered === 1 ? "" : "s"} require validation before submission. This is a readiness review, not a certification decision.`
      : counts.fail > 0
      ? `${counts.fail} failed control${counts.fail === 1 ? "" : "s"} require accountable remediation. ${counts.review} additional question${counts.review === 1 ? "" : "s"} need evidence, coverage improvement or management review before they can be treated as passed.`
      : counts.review > 0
        ? `No failed controls are recorded, but ${counts.review} question${counts.review === 1 ? "" : "s"} remain under review and should not be represented as fully assured until the evidence and actions are closed.`
        : "All assessed controls are recorded as passed. Continue periodic evidence sampling, owner review and independent assurance to maintain confidence.",
    { x: 0.95, y: 5.25, w: 11.35, h: 0.65, fontSize: 12, color: COLOURS.slate, margin: 0.02 },
  );

  const charts = pptx.addSlide();
  charts.background = { color: COLOURS.pale };
  charts.addText(responseMode ? "Assessment completion and response profile" : "Results at a glance", {
    x: 0.55, y: 0.35, w: 9.5, h: 0.38, fontSize: 24, bold: true,
    color: COLOURS.navy, margin: 0,
  });
  charts.addText(`${clientName} · ${definition.shortTitle}`, {
    x: 0.55, y: 0.82, w: 9, h: 0.22, fontSize: 10, color: COLOURS.slate, margin: 0,
  });
  const completion = Math.round((answered / Math.max(1, definition.questions.length)) * 100);
  const assessed = counts.pass + counts.review + counts.fail;
  const positive = Math.round((counts.pass / Math.max(1, assessed)) * 100);
  const evidenceCoverage = Math.round((
    questionResults.filter(({ answer }) => answer?.evidence?.trim()).length /
    Math.max(1, definition.questions.length)
  ) * 100);
  [
    ["Completion", completion, `${answered}/${definition.questions.length} responses recorded`],
    [responseMode ? "Answered / positive" : complianceMode ? "Passing rate" : "Pass rate", positive, `${counts.pass}/${Math.max(1, assessed)} assessed responses`],
    ["Evidence coverage", evidenceCoverage, "Questions with supporting evidence"],
  ].forEach(([label, rawValue, caption], index) => {
    const value = Number(rawValue);
    const colour = value >= 75 ? COLOURS.green : value >= 50 ? COLOURS.amber : COLOURS.red;
    const x = 0.55 + index * 4.12;
    charts.addShape(pptx.ShapeType.roundRect, {
      x, y: 1.25, w: 3.85, h: 1.35, fill: { color: COLOURS.white },
      line: { color: COLOURS.line }, rectRadius: 0.05,
    });
    charts.addText(`${value}%`, {
      x: x + 0.18, y: 1.52, w: 1.25, h: 0.38, fontSize: 24,
      bold: true, color: colour, margin: 0,
    });
    charts.addText(String(label), {
      x: x + 1.45, y: 1.48, w: 2.1, h: 0.24, fontSize: 12,
      bold: true, color: COLOURS.navy, margin: 0,
    });
    charts.addText(String(caption), {
      x: x + 1.45, y: 1.83, w: 2.1, h: 0.42, fontSize: 8.5,
      color: COLOURS.slate, margin: 0,
    });
  });
  charts.addShape(pptx.ShapeType.roundRect, {
    x: 0.55, y: 2.95, w: 4.1, h: 3.9, fill: { color: COLOURS.white },
    line: { color: COLOURS.line }, rectRadius: 0.05,
  });
  charts.addChart(pptx.ChartType.doughnut, [{
    name: "Responses",
    labels: [responseMode ? "Answered / positive" : complianceMode ? "Excellent + Pass" : "Pass", "Review", responseMode ? "No / negative" : "Fail", "Unanswered"],
    values: [counts.pass, counts.review, counts.fail, counts.unanswered],
  }], {
    x: 0.7, y: 3.2, w: 3.8, h: 3.25, holeSize: 55,
    chartColors: [COLOURS.green, COLOURS.amber, COLOURS.red, COLOURS.grey],
    showLegend: true, legendPos: "b", legendFontSize: 8, showValue: true,
    dataLabelColor: COLOURS.white, dataLabelFontSize: 10,
  });
  const chartSections = sectionNames.slice(0, 14).reverse();
  const stateValues = (state: AssessmentState) => chartSections.map((section) =>
    questionResults.filter((item) => item.question.section === section && item.state === state).length,
  );
  charts.addShape(pptx.ShapeType.roundRect, {
    x: 4.9, y: 2.95, w: 7.85, h: 3.9, fill: { color: COLOURS.white },
    line: { color: COLOURS.line }, rectRadius: 0.05,
  });
  charts.addChart(pptx.ChartType.bar, [
    { name: responseMode ? "Answered / positive" : complianceMode ? "Excellent + Pass" : "Pass", labels: chartSections, values: stateValues("pass") },
    { name: "Review", labels: chartSections, values: stateValues("review") },
    { name: responseMode ? "No / negative" : "Fail", labels: chartSections, values: stateValues("fail") },
    { name: "Unanswered", labels: chartSections, values: stateValues("unanswered") },
  ], {
    x: 5.05, y: 3.12, w: 7.5, h: 3.5, barDir: "bar", barGrouping: "stacked",
    chartColors: [COLOURS.green, COLOURS.amber, COLOURS.red, COLOURS.grey],
    showLegend: true, legendPos: "b", legendFontSize: 8, catAxisLabelFontSize: 7.5,
    valAxisLabelFontSize: 8, valGridLine: { color: "E2E8F0", size: 0.5 },
  });

  for (let offset = 0; offset < sectionNames.length; offset += 10) {
    const sectionPage = sectionNames.slice(offset, offset + 10);
    const slide = pptx.addSlide();
    slide.background = { color: COLOURS.pale };
    slide.addText(complianceMode ? "Excellent, pass, review and fail breakdown" : "Pass, fail and review breakdown", {
      x: 0.55, y: 0.35, w: 9, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    slide.addText(`${clientName} · section-level assurance position`, {
      x: 0.55, y: 0.82, w: 9, h: 0.22, fontSize: 10, color: COLOURS.slate, margin: 0,
    });
    slide.addTable(
      [
        [
          { text: "Assessment section", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          ...(complianceMode ? [
            { text: "Excellent", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.green } } },
          ] : []),
          { text: "Pass", options: { bold: true, color: COLOURS.white, fill: { color: complianceMode ? "16A34A" : COLOURS.green } } },
          { text: "Review", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.amber } } },
          { text: "Fail", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.red } } },
          { text: "Evidence gap", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.grey } } },
          { text: "Assured", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.purple } } },
        ],
        ...sectionPage.map((section) => {
          const rows = questionResults.filter((item) => item.question.section === section);
          const excellent = rows.filter((item) => item.answer?.status?.toLowerCase() === "excellent").length;
          const pass = complianceMode
            ? rows.filter((item) => item.answer?.status?.toLowerCase() === "pass").length
            : rows.filter((item) => item.state === "pass").length;
          const review = rows.filter((item) => item.state === "review").length;
          const fail = rows.filter((item) => item.state === "fail").length;
          const unanswered = rows.filter((item) => item.state === "unanswered").length;
          return [
            { text: section },
            ...(complianceMode ? [{ text: String(excellent) }] : []),
            { text: String(pass) },
            { text: String(review) },
            { text: String(fail) },
            { text: String(unanswered) },
            { text: `${Math.round(((pass + excellent) / Math.max(1, rows.length)) * 100)}%` },
          ];
        }),
      ],
      {
        x: 0.55, y: 1.3, w: 12.2, h: 5.65,
        colW: complianceMode ? [4.85, 1.05, 1, 1, 1, 1.2, 1.1] : [6.15, 1, 1, 1, 1.25, 1.3],
        rowH: [0.42, ...sectionPage.map(() => 0.5)], fontSize: 9.2, margin: 0.06,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
  }

  if (complianceMode) {
    const gradeGroups = [
      { key: "excellent", label: "Excellent", colour: COLOURS.green },
      { key: "pass", label: "Pass", colour: "16A34A" },
      { key: "review", label: "Review", colour: COLOURS.amber },
      { key: "fail", label: "Fail", colour: COLOURS.red },
    ] as const;
    for (const group of gradeGroups) {
      const groupedQuestions = questionResults.filter(
        (item) => item.answer?.status?.toLowerCase() === group.key,
      );
      const pages = Math.max(1, Math.ceil(groupedQuestions.length / 5));
      for (let pageIndex = 0; pageIndex < pages; pageIndex += 1) {
        const page = groupedQuestions.slice(pageIndex * 5, pageIndex * 5 + 5);
        const slide = pptx.addSlide();
        slide.background = { color: COLOURS.pale };
        slide.addText(`${group.label} questions`, {
          x: 0.55, y: 0.35, w: 8.5, h: 0.38, fontSize: 24,
          bold: true, color: group.colour, margin: 0,
        });
        slide.addText(
          `${clientName} · ${groupedQuestions.length} question${groupedQuestions.length === 1 ? "" : "s"} graded ${group.label}${pages > 1 ? ` · page ${pageIndex + 1} of ${pages}` : ""}`,
          { x: 0.55, y: 0.82, w: 11.8, h: 0.22, fontSize: 10, color: COLOURS.slate, margin: 0 },
        );
        if (page.length === 0) {
          slide.addShape(pptx.ShapeType.roundRect, {
            x: 0.55, y: 1.35, w: 12.2, h: 1.2,
            fill: { color: COLOURS.white }, line: { color: COLOURS.line }, rectRadius: 0.05,
          });
          slide.addText(`No questions are currently graded ${group.label}.`, {
            x: 0.85, y: 1.78, w: 11.6, h: 0.28, fontSize: 15,
            bold: true, color: COLOURS.slate, margin: 0,
          });
          continue;
        }
        slide.addTable(
          [
            [
              { text: "Question", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
              { text: "Grade", options: { bold: true, color: COLOURS.white, fill: { color: group.colour } } },
              { text: "Manual answer / Justification / Actions", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            ],
            ...page.map(({ question, answer }) => [
              { text: `${assessmentQuestionReference(definition, question)}\n${question.prompt}` },
              {
                text: group.label,
                options: { bold: true, color: COLOURS.white, fill: { color: group.colour }, valign: "middle" as const },
              },
              { text: answerDetail(definition, answer) },
            ]),
          ],
          {
            x: 0.55, y: 1.25, w: 12.2, h: 5.8, colW: [5.55, 1.25, 5.4],
            rowH: [0.38, ...page.map(() => 1.05)], fontSize: 8.1, margin: 0.05,
            border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
          },
        );
      }
    }
  }

  const reviewItems = complianceMode ? [] : questionResults.filter((item) => item.state !== "pass");
  for (let offset = 0; offset < reviewItems.length; offset += 5) {
    const page = reviewItems.slice(offset, offset + 5);
    const slide = pptx.addSlide();
    slide.background = { color: COLOURS.pale };
    slide.addText("Questions requiring review", {
      x: 0.55, y: 0.35, w: 8.5, h: 0.38, fontSize: 24, bold: true, color: COLOURS.navy, margin: 0,
    });
    slide.addText("Failed, partial and unanswered questions with the recorded manual CTO comment.", {
      x: 0.55, y: 0.82, w: 11.8, h: 0.22, fontSize: 10, color: COLOURS.slate, margin: 0,
    });
    slide.addTable(
      [
        [
          { text: "Question", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Status", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          { text: "Manual comment / action", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
        ],
        ...page.map(({ question, answer, state }) => [
          { text: `${complianceMode ? `${assessmentQuestionReference(definition, question)}\n` : question.reference ? `${question.reference} · ` : ""}${question.prompt}` },
          {
            text: stateLabel(state, responseMode),
            options: { bold: true, color: COLOURS.white, fill: { color: stateColour(state) }, valign: "middle" as const },
          },
          {
            text: answerDetail(definition, answer),
          },
        ]),
      ],
      {
        x: 0.55, y: 1.25, w: 12.2, h: 5.8, colW: [5.55, 1.25, 5.4],
        rowH: [0.38, ...page.map(() => 1.05)], fontSize: 8.1, margin: 0.05,
        border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
      },
    );
  }

  for (const section of sectionNames) {
    const questions = definition.questions.filter((question) => question.section === section);
    for (let offset = 0; offset < questions.length; offset += 5) {
      const page = questions.slice(offset, offset + 5);
      const slide = pptx.addSlide();
      slide.background = { color: COLOURS.pale };
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.3, y: 0.2, w: 12.7, h: 0.75, fill: { color: COLOURS.navy },
        line: { color: COLOURS.navy }, rectRadius: 0.05,
      });
      slide.addText(section, {
        x: 0.65, y: 0.4, w: 11.7, h: 0.28, fontSize: 19, bold: true,
        color: COLOURS.white, margin: 0,
      });

      const rows = page.map((question) => {
        const answer = answerLookup.get(question.id);
        const result = resultLabel(definition, answer);
        return [
          `${complianceMode ? `${assessmentQuestionReference(definition, question)}\n` : question.reference ? `${question.reference}\n` : ""}${question.prompt}`,
          result,
          answerDetail(definition, answer),
        ];
      });
      slide.addTable(
        [
          [
            { text: "Question", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: "Result", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
            { text: complianceMode ? "Manual answer / Justification / Actions" : "Evidence / Manual CTO comment", options: { bold: true, color: COLOURS.white, fill: { color: COLOURS.navy } } },
          ],
          ...rows.map((row) => row.map((text, column) => ({
            text,
            options: {
              color: column === 1 ? COLOURS.white : "1E293B",
              fill: { color: column === 1 ? resultColour(text) : COLOURS.white },
              bold: column === 1,
              valign: "top" as const,
            },
          }))),
        ],
        {
          x: 0.55, y: 1.25, w: 12.2, h: 5.75, colW: [6.1, 1.4, 4.7],
          rowH: [0.35, ...page.map(() => 1.02)], fontSize: 8.2, margin: 0.055,
          border: { color: COLOURS.line, pt: 0.8 }, autoPage: false,
        },
      );
      if (complianceMode) {
        const sourceUrl = assessmentSourceUrl(definition);
        slide.addText(`Framework source: ${sourceUrl ?? definition.sourceLabel}`, {
          x: 0.55, y: 7.12, w: 12.2, h: 0.16, fontSize: 7,
          italic: true, color: COLOURS.slate, margin: 0,
        });
      }
    }
  }

  return pptx;
}
