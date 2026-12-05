import PptxGenJS from "pptxgenjs";
import { loadReportLogoDataUrl } from "@/lib/report-logo";
import type { FoundationReportScope } from "@/lib/cto-foundations-report";

export interface CyberQuestionnairePresentationScore {
  percentage: number;
  answeredCount: number;
  questionCount: number;
}

export interface CyberQuestionnairePresentationAnswer {
  key: string;
  section: string;
  question: string;
  score: number | null;
  notes?: string | null;
  level: number;
  levelLabel: string;
  frameworkRefs: string[];
}

export interface CyberQuestionnairePresentationInput {
  reportTitle?: string;
  foundationScopes: FoundationReportScope[];
  clientName: string;
  siteName?: string | null;
  cyberScore: CyberQuestionnairePresentationScore;
  questionnaireAnswers: CyberQuestionnairePresentationAnswer[];
  coveredSchools?: string[];
  siteExceptions?: CyberQuestionnaireSiteException[];
}

export interface CyberQuestionnaireSiteException {
  schoolName: string;
  questionKey: string;
  question: string;
  score: number | null;
  baselineScore: number | null;
  notes?: string | null;
}

type Slide = ReturnType<PptxGenJS["addSlide"]>;

const W = 13.333;
const H = 7.5;
const NAVY = "0B1736";
const INK = "14213D";
const MUTED = "64748B";
const BG = "F4F7FB";
const WHITE = "FFFFFF";
const PINK = "FF2D7D";
const BLUE = "2F6FED";
const GREEN = "19A974";
const AMBER = "F4A62A";
const RED = "E5484D";
const BORDER = "D9E1EC";
const PALE_GREEN = "E6F7F1";
const PALE_AMBER = "FFF3DC";
const PALE_RED = "FDE8E9";

const SECTION_ORDER = [
  "General",
  "Devices",
  "Data Infrastructure",
  "Network & WiFi",
  "Cyber Security Controls",
];

const maturityLabel = (average: number) => {
  if (average < 1.5) return "VERY POOR";
  if (average < 2.5) return "POOR";
  if (average < 3.5) return "AVERAGE";
  if (average < 4.5) return "GOOD";
  return "EXCELLENT";
};

const statusForScore = (score: number | null) => {
  if (score !== null && score >= 4) return "pass" as const;
  if (score === 3) return "review" as const;
  return "fail" as const;
};

const statusStyle = (status: "pass" | "review" | "fail") => {
  if (status === "pass") return { color: GREEN, pale: PALE_GREEN, label: "PASS" };
  if (status === "review") return { color: AMBER, pale: PALE_AMBER, label: "REVIEW" };
  return { color: RED, pale: PALE_RED, label: "FAIL" };
};

const cleanNote = (note?: string | null) => {
  const value = (note ?? "").trim();
  if (!value) return "No workbook note supplied.";
  return (
    value
      .replace(
        /^(?:repl(?:i|ia|iaa|ica|ci|c)?(?:cate|ace|ciate)?|replicate|repliace|replciate)\s+(?:the\s+)?(?:answer|answ(?:er|rr|r|re)?|answwer|answrr)?\s*(?:across|for)?\s*(?:all\s+)?(?:schools|sites|site)?\s*[-,:]?\s*/i,
        "",
      )
      .trim() || value
  );
};

const questionNumber = (index: number) => `Q${String(index + 1).padStart(2, "0")}`;

function addFooter(slide: Slide, page: number, scopeName: string) {
  slide.addText("U N L E A S H E D", {
    x: 0.45,
    y: 7.08,
    w: 2,
    h: 0.16,
    fontFace: "Aptos",
    fontSize: 6.5,
    bold: true,
    color: NAVY,
    charSpacing: 2,
    margin: 0,
  });
  slide.addText(scopeName.toUpperCase(), {
    x: 10.2,
    y: 7.08,
    w: 2.65,
    h: 0.16,
    fontFace: "Aptos",
    fontSize: 5.5,
    color: MUTED,
    align: "right",
    margin: 0,
    breakLine: false,
    fit: "shrink",
  });
  slide.addText(String(page), {
    x: 12.95,
    y: 7.08,
    w: 0.18,
    h: 0.16,
    fontFace: "Aptos",
    fontSize: 6,
    color: MUTED,
    align: "right",
    margin: 0,
  });
}

function addTopRule(slide: Slide) {
  slide.addShape("rect", {
    x: 0,
    y: 0,
    w: W,
    h: 0.13,
    fill: { color: PINK },
    line: { color: PINK },
  });
}

function addHeader(
  slide: Slide,
  eyebrow: string,
  title: string,
  subtitle: string,
  page: number,
  scopeName: string,
) {
  slide.background = { color: BG };
  addTopRule(slide);
  slide.addText(eyebrow.toUpperCase(), {
    x: 0.55,
    y: 0.42,
    w: 6,
    h: 0.18,
    fontFace: "Aptos",
    fontSize: 6.5,
    bold: true,
    color: PINK,
    charSpacing: 2,
    margin: 0,
  });
  slide.addText(title, {
    x: 0.55,
    y: 0.72,
    w: 12.1,
    h: 0.45,
    fontFace: "Aptos Display",
    fontSize: 22,
    bold: true,
    color: NAVY,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(subtitle, {
    x: 0.55,
    y: 1.22,
    w: 12.1,
    h: 0.3,
    fontFace: "Aptos",
    fontSize: 8.5,
    color: MUTED,
    margin: 0,
    fit: "shrink",
  });
  addFooter(slide, page, scopeName);
}

function addCard(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  accent = BLUE,
  fill = WHITE,
) {
  slide.addShape("roundRect", {
    x: x + 0.04,
    y: y + 0.05,
    w,
    h,
    rectRadius: 0.06,
    fill: { color: "000000", transparency: 92 },
    line: { color: "000000", transparency: 100 },
  });
  slide.addShape("roundRect", {
    x,
    y,
    w,
    h,
    rectRadius: 0.06,
    fill: { color: fill },
    line: { color: BORDER, width: 0.5 },
  });
  slide.addShape("rect", {
    x,
    y,
    w: 0.1,
    h,
    fill: { color: accent },
    line: { color: accent },
  });
}

function addMetric(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  value: string,
  label: string,
  detail: string,
  accent: string,
) {
  addCard(slide, x, y, w, 1.38, accent);
  slide.addText(value, {
    x: x + 0.25,
    y: y + 0.25,
    w: w - 0.4,
    h: 0.34,
    fontFace: "Aptos Display",
    fontSize: 20,
    bold: true,
    color: NAVY,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(label, {
    x: x + 0.25,
    y: y + 0.7,
    w: w - 0.4,
    h: 0.2,
    fontFace: "Aptos",
    fontSize: 7.5,
    bold: true,
    color: INK,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(detail, {
    x: x + 0.25,
    y: y + 0.97,
    w: w - 0.4,
    h: 0.18,
    fontFace: "Aptos",
    fontSize: 6.2,
    color: MUTED,
    margin: 0,
    fit: "shrink",
  });
}

function addBulletPanel(
  slide: Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  bullets: string[],
  accent: string,
  pale: string,
) {
  addCard(slide, x, y, w, h, accent);
  slide.addShape("roundRect", {
    x: x + 0.25,
    y: y + 0.25,
    w: Math.min(w - 0.5, 1.55),
    h: 0.3,
    rectRadius: 0.05,
    fill: { color: pale },
    line: { color: pale },
  });
  slide.addText(label.toUpperCase(), {
    x: x + 0.45,
    y: y + 0.34,
    w: Math.min(w - 0.8, 1.2),
    h: 0.12,
    fontFace: "Aptos",
    fontSize: 5.5,
    bold: true,
    charSpacing: 1.3,
    color: accent,
    margin: 0,
  });
  slide.addText(bullets.map((item) => `•  ${item}`).join("\n"), {
    x: x + 0.28,
    y: y + 0.72,
    w: w - 0.55,
    h: h - 0.92,
    fontFace: "Aptos",
    fontSize: 8.5,
    color: INK,
    breakLine: false,
    margin: 0,
    valign: "top",
    fit: "shrink",
  });
}

function addDarkPanel(
  pptx: PptxGenJS,
  title: string,
  eyebrow: string,
  subtitle: string,
  counts: { pass: number; review: number; fail: number },
  page: number,
) {
  const logoDataUrl = (
    pptx as PptxGenJS & { reportLogoDataUrl?: string }
  ).reportLogoDataUrl;
  const slide = pptx.addSlide();
  slide.background = { color: NAVY };
  slide.addShape("rect", { x: 0, y: 0, w: 0.18, h: H, fill: { color: PINK }, line: { color: PINK } });
  slide.addShape("arc", {
    x: 11.4,
    y: 0.2,
    w: 2.5,
    h: 2.5,
    rotate: 18,
    fill: { color: PINK, transparency: 75 },
    line: { color: PINK, transparency: 100 },
  });
  slide.addText(eyebrow.toUpperCase(), {
    x: 0.85,
    y: 1.55,
    w: 7,
    h: 0.2,
    fontSize: 7.5,
    bold: true,
    charSpacing: 2,
    color: PINK,
    margin: 0,
  });
  slide.addText(title, {
    x: 0.85,
    y: 2.05,
    w: 8.8,
    h: 0.6,
    fontFace: "Aptos Display",
    fontSize: 31,
    bold: true,
    color: WHITE,
    margin: 0,
    fit: "shrink",
  });
  slide.addText(subtitle, {
    x: 0.85,
    y: 3.45,
    w: 9.5,
    h: 0.3,
    fontSize: 13,
    color: "C8D2E8",
    margin: 0,
    fit: "shrink",
  });
  const values = [
    { key: "pass" as const, label: "PASS", color: GREEN, pale: PALE_GREEN },
    { key: "review" as const, label: "REVIEW", color: AMBER, pale: PALE_AMBER },
    { key: "fail" as const, label: "FAIL", color: RED, pale: PALE_RED },
  ];
  values.forEach((item, index) => {
    const x = 0.85 + index * 2.5;
    slide.addShape("roundRect", {
      x,
      y: 5.15,
      w: 2.15,
      h: 0.85,
      rectRadius: 0.08,
      fill: { color: item.pale },
      line: { color: item.color, width: 1 },
    });
    slide.addText(String(counts[item.key]), {
      x: x + 0.18,
      y: 5.36,
      w: 0.45,
      h: 0.28,
      fontSize: 18,
      bold: true,
      color: item.color,
      margin: 0,
    });
    slide.addText(item.label, {
      x: x + 0.82,
      y: 5.43,
      w: 0.9,
      h: 0.16,
      fontSize: 6.5,
      bold: true,
      charSpacing: 1.3,
      color: item.color,
      margin: 0,
    });
  });
  if (logoDataUrl) {
    slide.addImage({
      data: logoDataUrl,
      x: 0.85,
      y: 0.68,
      w: 2.05,
      h: 0.45,
    });
  } else {
    slide.addText("U N L E A S H E D", {
      x: 0.85,
      y: 0.82,
      w: 2,
      h: 0.18,
      fontSize: 7.5,
      bold: true,
      charSpacing: 2,
      color: WHITE,
      margin: 0,
    });
  }
  slide.addText(String(page), {
    x: 12.72,
    y: 6.88,
    w: 0.25,
    h: 0.16,
    fontSize: 6,
    color: "AAB6CE",
    align: "right",
    margin: 0,
  });
}

function addQuestionListSlide(
  pptx: PptxGenJS,
  title: string,
  questions: CyberQuestionnairePresentationAnswer[],
  allQuestions: CyberQuestionnairePresentationAnswer[],
  page: number,
  scopeName: string,
) {
  const slide = pptx.addSlide();
  addHeader(
    slide,
    "Exact mapped-question list",
    title,
    `${questions.length} question${questions.length === 1 ? "" : "s"} on this page. Category thresholds: Pass 4–5, Review 3, Fail 1–2.`,
    page,
    scopeName,
  );
  const rows = questions.slice(0, 12);
  const rowHeight = Math.min(0.39, 4.95 / Math.max(rows.length, 1));
  rows.forEach((question, index) => {
    const y = 1.78 + index * (rowHeight + 0.02);
    const originalIndex = allQuestions.findIndex((item) => item.key === question.key);
    const style = statusStyle(statusForScore(question.score));
    slide.addShape("roundRect", {
      x: 0.55,
      y,
      w: 12.2,
      h: rowHeight,
      rectRadius: 0.03,
      fill: { color: WHITE },
      line: { color: BORDER, width: 0.4 },
    });
    slide.addShape("rect", {
      x: 0.55,
      y,
      w: 0.09,
      h: rowHeight,
      fill: { color: style.color },
      line: { color: style.color },
    });
    slide.addText(questionNumber(originalIndex), {
      x: 0.78,
      y: y + 0.1,
      w: 0.5,
      h: 0.15,
      fontSize: 7,
      bold: true,
      color: style.color,
      margin: 0,
    });
    slide.addText(question.question, {
      x: 1.42,
      y: y + 0.08,
      w: 10.2,
      h: rowHeight - 0.1,
      fontSize: 7.2,
      bold: true,
      color: INK,
      margin: 0,
      fit: "shrink",
      valign: "middle",
    });
    slide.addText(question.score === null ? "—" : String(question.score), {
      x: 11.9,
      y: y + 0.08,
      w: 0.45,
      h: rowHeight - 0.1,
      fontSize: 11,
      bold: true,
      color: style.color,
      align: "center",
      margin: 0,
      valign: "middle",
    });
  });
  if (rows.length === 0) {
    addBulletPanel(
      slide,
      0.55,
      2,
      12.2,
      1.5,
      "No questions",
      ["No questions currently fall into this status band."],
      GREEN,
      PALE_GREEN,
    );
  }
}

function countsFor(questions: CyberQuestionnairePresentationAnswer[]) {
  return questions.reduce(
    (counts, question) => {
      counts[statusForScore(question.score)] += 1;
      return counts;
    },
    { pass: 0, review: 0, fail: 0 },
  );
}

function averageFor(questions: CyberQuestionnairePresentationAnswer[]) {
  const values = questions.flatMap((question) => (question.score === null ? [] : [question.score]));
  return values.length ? values.reduce((sum, score) => sum + score, 0) / values.length : 0;
}

function frameworkQuestions(
  answers: CyberQuestionnairePresentationAnswer[],
  framework: "ce" | "ce-plus" | "cis",
) {
  return answers.filter((answer) =>
    answer.frameworkRefs.some((ref) => {
      const value = ref.toLowerCase();
      if (framework === "ce-plus") return value.includes("cyber essentials plus");
      if (framework === "ce") return value.includes("cyber essentials") && !value.includes("plus");
      return value.includes("cis");
    }),
  );
}

function topQuestions(
  answers: CyberQuestionnairePresentationAnswer[],
  direction: "strong" | "weak",
  limit: number,
) {
  return [...answers]
    .filter((answer) => answer.score !== null)
    .sort((a, b) =>
      direction === "strong"
        ? (b.score ?? 0) - (a.score ?? 0)
        : (a.score ?? 0) - (b.score ?? 0),
    )
    .slice(0, limit);
}

export async function createCyberQuestionnairePresentation({
  reportTitle = "CTO Questionnaire",
  clientName,
  siteName,
  questionnaireAnswers,
  coveredSchools = [],
  siteExceptions = [],
}: CyberQuestionnairePresentationInput) {
  const pptx = new PptxGenJS();
  const logoDataUrl = await loadReportLogoDataUrl();
  (
    pptx as PptxGenJS & { reportLogoDataUrl?: string }
  ).reportLogoDataUrl = logoDataUrl ?? undefined;
  pptx.layout = "LAYOUT_WIDE";
  pptx.author = "Unleashed";
  pptx.company = "Unleashed";
  pptx.subject = "Best Practice and Cyber Compliance";
  pptx.title = `${clientName} ${reportTitle}`;
  pptx.theme = {
    headFontFace: "Aptos Display",
    bodyFontFace: "Aptos",
  };
  pptx.defineSlideMaster({
    title: "REPORT",
    background: { color: BG },
    objects: [],
    slideNumber: { x: 12.75, y: 7.05, color: MUTED, fontFace: "Aptos", fontSize: 6 },
  });

  const scopeName = siteName ? `${clientName} — ${siteName}` : clientName;
  const answered = questionnaireAnswers.filter((answer) => answer.score !== null);
  const average = averageFor(questionnaireAnswers);
  const strongest = topQuestions(questionnaireAnswers, "strong", 12);
  const weakest = topQuestions(questionnaireAnswers, "weak", 12);
  const priorityNotes = questionnaireAnswers
    .filter((answer) => answer.notes?.trim() && statusForScore(answer.score) !== "pass")
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0));
  const isMultiSite = coveredSchools.length > 0;
  let page = 0;

  const nextSlide = () => {
    page += 1;
    return pptx.addSlide();
  };
  const addBlankEditingSlide = (title: string, prompt: string, color: string) => {
    const slide = nextSlide();
    addHeader(
      slide,
      title,
      title,
      `${scopeName} · editable PowerPoint narrative page`,
      page,
      scopeName,
    );
    slide.addShape("roundRect", {
      x: 0.62,
      y: 1.65,
      w: 12.08,
      h: 4.95,
      rectRadius: 0.08,
      fill: { color: WHITE },
      line: { color: BORDER, width: 1.5 },
    });
    slide.addText(prompt, {
      x: 0.92,
      y: 2,
      w: 11.45,
      h: 0.42,
      bold: true,
      fontSize: 19,
      color,
      margin: 0,
    });
    slide.addText("Click here to add the manually prepared narrative.", {
      x: 0.92,
      y: 2.55,
      w: 11.45,
      h: 0.3,
      fontSize: 11,
      italic: true,
      color: MUTED,
      margin: 0,
    });
    slide.addText(" ", {
      x: 0.92,
      y: 3.05,
      w: 11.45,
      h: 2.9,
      fontSize: 16,
      color: NAVY,
      margin: 0,
    });
  };
  const addDarkSlideLogo = (slide: Slide) => {
    if (logoDataUrl) {
      slide.addImage({
        data: logoDataUrl,
        x: 0.85,
        y: 0.68,
        w: 2.05,
        h: 0.45,
      });
    } else {
      slide.addText("U N L E A S H E D", {
        x: 0.85,
        y: 0.82,
        w: 2,
        h: 0.18,
        fontSize: 7.5,
        bold: true,
        charSpacing: 2,
        color: WHITE,
        margin: 0,
      });
    }
  };

  // 1. Cover
  {
    const slide = nextSlide();
    slide.background = { color: NAVY };
    slide.addShape("rect", { x: 0, y: 0, w: 0.18, h: H, fill: { color: PINK }, line: { color: PINK } });
    slide.addShape("rect", {
      x: 11.35,
      y: 0.38,
      w: 1.45,
      h: 1.45,
      rotate: 12,
      fill: { color: PINK, transparency: 58 },
      line: { color: PINK, transparency: 100 },
    });
    slide.addShape("rect", {
      x: 10.82,
      y: 1.35,
      w: 1.12,
      h: 1.12,
      rotate: -8,
      fill: { color: BLUE, transparency: 40 },
      line: { color: BLUE, transparency: 100 },
    });
    slide.addShape("rect", {
      x: 12.15,
      y: 1.65,
      w: 0.68,
      h: 0.68,
      rotate: 18,
      fill: { color: AMBER, transparency: 15 },
      line: { color: AMBER, transparency: 100 },
    });
    if (logoDataUrl) {
      slide.addImage({
        data: logoDataUrl,
        x: 0.85,
        y: 0.7,
        w: 2.1,
        h: 0.46,
      });
    } else {
      slide.addText("U N L E A S H E D", {
        x: 0.85,
        y: 0.82,
        w: 2,
        h: 0.18,
        fontSize: 7.5,
        bold: true,
        charSpacing: 2,
        color: WHITE,
        margin: 0,
      });
    }
    slide.addText(scopeName.toUpperCase(), {
      x: 0.85,
      y: 1.75,
      w: 8,
      h: 0.2,
      fontSize: 8,
      bold: true,
      charSpacing: 2,
      color: PINK,
      margin: 0,
      fit: "shrink",
    });
    slide.addText(reportTitle, {
      x: 0.85,
      y: 2.35,
      w: 8.8,
      h: 0.65,
      fontFace: "Aptos Display",
      fontSize: 34,
      bold: true,
      color: WHITE,
      margin: 0,
    });
    slide.addText("Technology, cyber security and resilience assessment", {
      x: 0.85,
      y: 3.5,
      w: 9.5,
      h: 0.35,
      fontSize: 15,
      color: "C8D2E8",
      margin: 0,
    });
    slide.addText(
      isMultiSite
        ? `${coveredSchools.length} schools  •  ${answered.length} consolidated answers  •  Best-practice and compliance evidence`
        : `${answered.length} answered  •  ${questionnaireAnswers.length} questions  •  Best-practice and compliance evidence`,
      {
        x: 0.85,
        y: 4.35,
        w: 10.4,
        h: 0.25,
        fontSize: 10,
        color: WHITE,
        margin: 0,
      },
    );
    slide.addText(
      `Generated ${new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}`,
      {
        x: 0.85,
        y: 6.55,
        w: 4,
        h: 0.18,
        fontSize: 7,
        color: "91A0BF",
        margin: 0,
      },
    );
  }

  addBlankEditingSlide("Executive Summary", "Executive Summary", NAVY);
  addBlankEditingSlide("CTO Overview", "CTO Overview", BLUE);
  addBlankEditingSlide("DfE Alignment", "DfE Alignment", AMBER);

  // 5. Method and evidence
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Method and evidence",
      "How to read this assessment",
      "The report distinguishes questionnaire evidence from independent technical assurance and retains the supplied question-level notes.",
      page,
      scopeName,
    );
    const items = [
      ["QUESTIONNAIRE", "Scores and notes are taken from the selected client or site questionnaire in the application."],
      ["SCORING", "Pass = 4–5, Review = 3, Fail = 1–2. Averages are arithmetic means of answered question scores."],
      ["FRAMEWORKS", "Mappings use the Framework Refs values in the authoritative VCTO question bank."],
      ["NOTES", "The Notes section for each app question is reproduced in the complete question analysis appendix."],
      ["EVIDENCE", "Questionnaire responses are not a substitute for configuration review, sampling, penetration testing or independent validation."],
      ["REVIEW", "Use the report as a prioritisation baseline and attach evidence before relying on a control for formal assurance."],
    ];
    items.forEach(([label, description], index) => {
      const x = 0.55 + (index % 2) * 6.18;
      const y = 1.75 + Math.floor(index / 2) * 1.55;
      addCard(slide, x, y, 5.95, 1.25, index % 2 === 0 ? BLUE : PINK);
      slide.addText(label, {
        x: x + 0.28,
        y: y + 0.22,
        w: 1.3,
        h: 0.18,
        fontSize: 6.3,
        bold: true,
        charSpacing: 1.4,
        color: index % 2 === 0 ? BLUE : PINK,
        margin: 0,
      });
      slide.addText(description, {
        x: x + 1.55,
        y: y + 0.2,
        w: 4.05,
        h: 0.7,
        fontSize: 8,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
    });
  }

  // 6. Scope
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Coverage",
      "Assessment scope",
      isMultiSite
        ? "The presentation consolidates the complete questionnaire response set for every school listed below."
        : "The presentation contains the complete 78-question response set for the selected reporting scope.",
      page,
      scopeName,
    );
    if (isMultiSite) {
      addCard(slide, 0.55, 1.75, 12.2, 4.95, PINK);
      slide.addText(`${coveredSchools.length} schools covered`, {
        x: 0.9,
        y: 2.05,
        w: 4,
        h: 0.38,
        fontSize: 22,
        bold: true,
        color: NAVY,
        margin: 0,
      });
      slide.addText("Consolidated response with school-level exceptions", {
        x: 7.5,
        y: 2.15,
        w: 4.7,
        h: 0.22,
        fontSize: 10,
        bold: true,
        color: PINK,
        align: "right",
        margin: 0,
      });
      coveredSchools.forEach((school, index) => {
        const column = index % 3;
        const row = Math.floor(index / 3);
        slide.addShape("ellipse", {
          x: 0.92 + column * 4,
          y: 2.85 + row * 0.43,
          w: 0.12,
          h: 0.12,
          fill: { color: [BLUE, GREEN, PINK][column] },
          line: { color: [BLUE, GREEN, PINK][column] },
        });
        slide.addText(school, {
          x: 1.15 + column * 4,
          y: 2.77 + row * 0.43,
          w: 3.45,
          h: 0.28,
          fontSize: 8,
          color: INK,
          margin: 0,
          fit: "shrink",
          valign: "middle",
        });
      });
    } else {
      addCard(slide, 0.55, 1.75, 12.2, 1.35, PINK);
      slide.addText(scopeName, {
        x: 0.9,
        y: 2.05,
        w: 7.5,
        h: 0.38,
        fontSize: 22,
        bold: true,
        color: NAVY,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(`${answered.length}/${questionnaireAnswers.length} questions answered`, {
        x: 9.2,
        y: 2.15,
        w: 2.9,
        h: 0.22,
        fontSize: 11,
        bold: true,
        color: PINK,
        align: "right",
        margin: 0,
      });
      const sectionCounts = SECTION_ORDER.map((section) => ({
        section,
        questions: questionnaireAnswers.filter((answer) => answer.section === section),
      }));
      sectionCounts.forEach((item, index) => {
        addMetric(
          slide,
          0.55 + (index % 3) * 4.12,
          3.45 + Math.floor(index / 3) * 1.65,
          3.9,
          averageFor(item.questions).toFixed(2),
          item.section,
          `${item.questions.filter((question) => question.score !== null).length}/${item.questions.length} answered`,
          [BLUE, GREEN, AMBER, PINK, RED][index],
        );
      });
    }
  }

  // 7. Overall maturity
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Maturity profile",
      "Overall VCTO maturity",
      `${average.toFixed(2)} / 5 overall. The distribution shows whether controls are absent, inconsistent, established or operating as repeatable assurance.`,
      page,
      scopeName,
    );
    addCard(slide, 0.55, 1.75, 5.1, 4.75, BLUE);
    slide.addText(average.toFixed(2), {
      x: 1.45,
      y: 2.6,
      w: 3.3,
      h: 0.8,
      fontSize: 44,
      bold: true,
      color: NAVY,
      align: "center",
      margin: 0,
    });
    slide.addText(maturityLabel(average), {
      x: 1.45,
      y: 3.55,
      w: 3.3,
      h: 0.25,
      fontSize: 8,
      bold: true,
      charSpacing: 2,
      color: MUTED,
      align: "center",
      margin: 0,
    });
    const distribution = [1, 2, 3, 4, 5].map((score) => ({
      score,
      count: questionnaireAnswers.filter((answer) => answer.score === score).length,
      color: [RED, "EF6A70", AMBER, GREEN, "0B7C58"][score - 1],
    }));
    distribution.forEach((item, index) => {
      const max = Math.max(...distribution.map((entry) => entry.count), 1);
      const height = 1.55 * (item.count / max);
      const x = 1.05 + index * 0.83;
      slide.addShape("rect", {
        x,
        y: 5.55 - height,
        w: 0.48,
        h: height,
        fill: { color: item.color },
        line: { color: item.color },
      });
      slide.addText(String(item.count), {
        x: x - 0.05,
        y: 5.16 - height,
        w: 0.58,
        h: 0.18,
        fontSize: 7,
        bold: true,
        color: item.color,
        align: "center",
        margin: 0,
      });
      slide.addText(String(item.score), {
        x,
        y: 5.7,
        w: 0.48,
        h: 0.18,
        fontSize: 7,
        color: MUTED,
        align: "center",
        margin: 0,
      });
    });
    addCard(slide, 5.85, 1.75, 6.9, 4.75, BLUE);
    slide.addText("Average score by section", {
      x: 6.15,
      y: 2.05,
      w: 4,
      h: 0.3,
      fontSize: 12,
      bold: true,
      color: NAVY,
      margin: 0,
    });
    SECTION_ORDER.forEach((section, index) => {
      const questions = questionnaireAnswers.filter((answer) => answer.section === section);
      const sectionAverage = averageFor(questions);
      const y = 2.65 + index * 0.69;
      slide.addText(section, {
        x: 6.15,
        y,
        w: 2.25,
        h: 0.2,
        fontSize: 7.2,
        color: INK,
        margin: 0,
      });
      slide.addShape("roundRect", {
        x: 8.45,
        y: y + 0.02,
        w: 3.45,
        h: 0.17,
        rectRadius: 0.06,
        fill: { color: "E6EBF3" },
        line: { color: "E6EBF3" },
      });
      slide.addShape("roundRect", {
        x: 8.45,
        y: y + 0.02,
        w: 3.45 * (sectionAverage / 5),
        h: 0.17,
        rectRadius: 0.06,
        fill: { color: BLUE },
        line: { color: BLUE },
      });
      slide.addText(sectionAverage.toFixed(2), {
        x: 12,
        y,
        w: 0.42,
        h: 0.2,
        fontSize: 7,
        bold: true,
        color: BLUE,
        align: "right",
        margin: 0,
      });
    });
  }

  // 8. Maturity levels
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Control progression",
      "Five maturity levels",
      "The profile shows where foundational controls must become repeatable, measurable and continuously monitored.",
      page,
      scopeName,
    );
    [1, 2, 3, 4, 5].forEach((level, index) => {
      const questions = questionnaireAnswers.filter((answer) => answer.level === level);
      const counts = countsFor(questions);
      const x = 0.55 + index * 2.48;
      addCard(slide, x, 1.8, 2.25, 4.65, [BLUE, GREEN, AMBER, PINK, RED][index]);
      slide.addText(`L${level}`, {
        x: x + 0.25,
        y: 2.1,
        w: 0.7,
        h: 0.35,
        fontSize: 21,
        bold: true,
        color: [BLUE, GREEN, AMBER, PINK, RED][index],
        margin: 0,
      });
      slide.addText(questions[0]?.levelLabel ?? `Level ${level}`, {
        x: x + 0.25,
        y: 2.65,
        w: 1.75,
        h: 0.55,
        fontSize: 10,
        bold: true,
        color: NAVY,
        margin: 0,
        fit: "shrink",
      });
      [
        ["Questions", questions.length, BLUE],
        ["Pass", counts.pass, GREEN],
        ["Review", counts.review, AMBER],
        ["Fail", counts.fail, RED],
      ].forEach(([label, value, color], row) => {
        slide.addText(String(value), {
          x: x + 0.25,
          y: 3.55 + row * 0.58,
          w: 0.45,
          h: 0.22,
          fontSize: 12,
          bold: true,
          color: String(color),
          margin: 0,
        });
        slide.addText(String(label), {
          x: x + 0.82,
          y: 3.61 + row * 0.58,
          w: 0.95,
          h: 0.16,
          fontSize: 7,
          color: MUTED,
          margin: 0,
        });
      });
    });
  }

  // 9. Brilliant Basics
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Operational fundamentals",
      "Questionnaire-supported Brilliant Basics",
      "These indicators are derived from questionnaire responses only and should be validated with technical evidence.",
      page,
      scopeName,
    );
    const groups = [
      ["Identity & MFA", ["cm-2-1", "cw-1-5", "cw-2-4", "cw-2-6"]],
      ["Patching & support", ["if-1-1", "if-1-2", "if-1-3", "if-2-1", "if-2-2", "cw-2-5", "cw-3-2"]],
      ["Endpoint protection", ["cm-1-1", "cm-2-3", "cw-1-4"]],
      ["Access & admin", ["cw-1-2", "cw-2-2", "cw-2-3", "cw-2-5", "cw-2-7", "cw-3-4"]],
      ["Backup & recovery", ["dr-1-1", "dr-3-1", "dr-3-2", "cw-4-4", "cw-4-5"]],
      ["Asset inventory", ["cw-2-1"]],
      ["Network safeguards", ["nw-1-1", "nw-1-3", "nw-3-1", "nw-4-1"]],
      ["Awareness & phishing", ["cw-1-3", "cw-2-3"]],
    ] as const;
    groups.forEach(([label, keys], index) => {
      const questions = questionnaireAnswers.filter((answer) => keys.includes(answer.key as never));
      const groupAverage = averageFor(questions);
      const status = groupAverage >= 4 ? "pass" : groupAverage >= 3 ? "review" : "fail";
      const style = statusStyle(status);
      const x = 0.55 + (index % 4) * 3.08;
      const y = 1.75 + Math.floor(index / 4) * 2.25;
      addCard(slide, x, y, 2.85, 1.9, style.color);
      slide.addText(label, {
        x: x + 0.25,
        y: y + 0.25,
        w: 2.2,
        h: 0.25,
        fontSize: 10,
        bold: true,
        color: NAVY,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(groupAverage.toFixed(2), {
        x: x + 0.25,
        y: y + 0.8,
        w: 0.9,
        h: 0.35,
        fontSize: 22,
        bold: true,
        color: style.color,
        margin: 0,
      });
      slide.addText(style.label, {
        x: x + 1.35,
        y: y + 0.92,
        w: 0.85,
        h: 0.16,
        fontSize: 6.5,
        bold: true,
        charSpacing: 1.3,
        color: style.color,
        margin: 0,
      });
      slide.addText(`${questions.length} mapped questions`, {
        x: x + 0.25,
        y: y + 1.42,
        w: 2,
        h: 0.17,
        fontSize: 6.5,
        color: MUTED,
        margin: 0,
      });
    });
  }

  const ce = frameworkQuestions(questionnaireAnswers, "ce");
  const cePlus = frameworkQuestions(questionnaireAnswers, "ce-plus");
  const cis = frameworkQuestions(questionnaireAnswers, "cis");

  // 10. Framework overview
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Cyber assurance",
      "Framework alignment overview",
      "Mapped-question totals and status counts use the selected scope's effective score and the exact question-bank framework references.",
      page,
      scopeName,
    );
    [
      ["Cyber Essentials", ce, BLUE],
      ["Cyber Essentials Plus", cePlus, PINK],
      ["CIS alignment", cis, GREEN],
    ].forEach(([label, rawQuestions, accent], index) => {
      const questions = rawQuestions as CyberQuestionnairePresentationAnswer[];
      const counts = countsFor(questions);
      const x = 0.55 + index * 4.12;
      addCard(slide, x, 1.8, 3.9, 4.55, String(accent));
      slide.addText(String(label), {
        x: x + 0.3,
        y: 2.18,
        w: 3.1,
        h: 0.35,
        fontSize: 16,
        bold: true,
        color: NAVY,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(String(questions.length), {
        x: x + 0.3,
        y: 2.85,
        w: 1.1,
        h: 0.55,
        fontSize: 34,
        bold: true,
        color: String(accent),
        margin: 0,
      });
      slide.addText("MAPPED QUESTIONS", {
        x: x + 1.55,
        y: 3.1,
        w: 1.65,
        h: 0.16,
        fontSize: 6,
        bold: true,
        charSpacing: 1.2,
        color: MUTED,
        margin: 0,
      });
      [
        ["Pass", counts.pass, GREEN],
        ["Review", counts.review, AMBER],
        ["Fail", counts.fail, RED],
      ].forEach(([status, value, color], row) => {
        slide.addText(String(status), {
          x: x + 0.3,
          y: 4 + row * 0.55,
          w: 1.2,
          h: 0.18,
          fontSize: 8,
          color: MUTED,
          margin: 0,
        });
        slide.addText(String(value), {
          x: x + 2.8,
          y: 3.96 + row * 0.55,
          w: 0.45,
          h: 0.25,
          fontSize: 13,
          bold: true,
          color: String(color),
          align: "right",
          margin: 0,
        });
      });
    });
  }

  const addFrameworkSet = (
    title: string,
    eyebrow: string,
    questions: CyberQuestionnairePresentationAnswer[],
    splitFail = false,
    includeReview = true,
  ) => {
    const counts = countsFor(questions);
    page += 1;
    addDarkPanel(
      pptx,
      title,
      eyebrow,
      `${questions.length} mapped questions · ${counts.pass} Pass · ${counts.review} Review · ${counts.fail} Fail`,
      counts,
      page,
    );
    const pass = questions.filter((question) => statusForScore(question.score) === "pass");
    const review = questions.filter((question) => statusForScore(question.score) === "review");
    const fail = questions.filter((question) => statusForScore(question.score) === "fail");
    page += 1;
    addQuestionListSlide(pptx, `${title} · Pass`, pass, questionnaireAnswers, page, scopeName);
    if (includeReview) {
      page += 1;
      addQuestionListSlide(pptx, `${title} · Review`, review, questionnaireAnswers, page, scopeName);
    }
    if (splitFail) {
      page += 1;
      addQuestionListSlide(pptx, `${title} · Fail · 1/2`, fail.slice(0, 12), questionnaireAnswers, page, scopeName);
      page += 1;
      addQuestionListSlide(pptx, `${title} · Fail · 2/2`, fail.slice(12), questionnaireAnswers, page, scopeName);
    } else {
      page += 1;
      addQuestionListSlide(pptx, `${title} · Fail`, fail, questionnaireAnswers, page, scopeName);
    }
  };

  addFrameworkSet("Cyber Essentials", "Premium framework panel", ce);
  addFrameworkSet("Cyber Essentials Plus", "Premium framework panel", cePlus, false, false);
  addFrameworkSet("CIS alignment", "Premium control alignment panel", cis, true);

  // Section analysis slides
  SECTION_ORDER.forEach((section) => {
    const questions = questionnaireAnswers.filter((answer) => answer.section === section);
    const counts = countsFor(questions);
    const sectionAverage = averageFor(questions);
    const strong = topQuestions(questions, "strong", 3);
    const gaps = topQuestions(questions, "weak", 3);
    const slide = nextSlide();
    addHeader(
      slide,
      "Section analysis",
      section,
      `${questions.length} questions · ${sectionAverage.toFixed(2)} average · ${counts.pass} Pass · ${counts.review} Review · ${counts.fail} Fail`,
      page,
      scopeName,
    );
    addMetric(slide, 0.55, 1.75, 2.35, sectionAverage.toFixed(2), "Section average", "Out of 5", BLUE);
    addMetric(slide, 3.08, 1.75, 2.1, String(counts.pass), "Pass", "Score 4–5", GREEN);
    addMetric(slide, 5.36, 1.75, 2.1, String(counts.review), "Review", "Score 3", AMBER);
    addMetric(slide, 7.64, 1.75, 2.1, String(counts.fail), "Fail", "Score 1–2", RED);
    addMetric(slide, 9.92, 1.75, 2.83, String(questions.length), "Questions", "Complete section scope", PINK);
    addBulletPanel(
      slide,
      0.55,
      3.45,
      6.05,
      2.85,
      "Strongest signals",
      strong.length
        ? strong.map((question) => `${question.question}  [${question.score}]`)
        : ["No questions in this section scored 4 or 5."],
      GREEN,
      PALE_GREEN,
    );
    addBulletPanel(
      slide,
      6.8,
      3.45,
      5.95,
      2.85,
      "Priority gaps",
      gaps.map((question) => `${question.question}  [${question.score ?? "—"}]`),
      RED,
      PALE_RED,
    );
  });

  // Backup / DR
  {
    const resilience = questionnaireAnswers.filter(
      (answer) =>
        /backup|disaster recovery|continuity|recovery time|recovery point|resilien|secondary backup internet/i.test(
          answer.question,
        ),
    );
    const slide = nextSlide();
    addHeader(
      slide,
      "Critical service continuity",
      "Backup, disaster recovery and resilience",
      "The question-level evidence below highlights whether recovery objectives, backup coverage and continuity testing are repeatable and evidenced.",
      page,
      scopeName,
    );
    resilience.slice(0, 8).forEach((question, index) => {
      const y = 1.72 + index * 0.62;
      const originalIndex = questionnaireAnswers.findIndex((item) => item.key === question.key);
      const style = statusStyle(statusForScore(question.score));
      slide.addShape("roundRect", {
        x: 0.55,
        y,
        w: 12.2,
        h: 0.53,
        rectRadius: 0.03,
        fill: { color: WHITE },
        line: { color: BORDER, width: 0.4 },
      });
      slide.addText(questionNumber(originalIndex), {
        x: 0.78,
        y: y + 0.16,
        w: 0.46,
        h: 0.15,
        fontSize: 7,
        bold: true,
        color: style.color,
        margin: 0,
      });
      slide.addText(question.question, {
        x: 1.3,
        y: y + 0.08,
        w: 5.1,
        h: 0.35,
        fontSize: 7.4,
        bold: true,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
      slide.addText(question.score === null ? "—" : String(question.score), {
        x: 6.55,
        y: y + 0.12,
        w: 0.35,
        h: 0.22,
        fontSize: 12,
        bold: true,
        color: style.color,
        align: "center",
        margin: 0,
      });
      slide.addText(cleanNote(question.notes), {
        x: 7.1,
        y: y + 0.08,
        w: 5.25,
        h: 0.35,
        fontSize: 6.4,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
    });
  }

  // Strengths and gaps
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Portfolio strengths",
      "Strengths to protect and standardise",
      "These questionnaire-supported strengths should be standardised, evidenced and monitored so they remain reliable.",
      page,
      scopeName,
    );
    strongest.forEach((question, index) => {
      const originalIndex = questionnaireAnswers.findIndex((item) => item.key === question.key);
      const x = 0.55 + (index % 2) * 6.18;
      const y = 1.75 + Math.floor(index / 2) * 0.77;
      addCard(slide, x, y, 5.95, 0.62, GREEN);
      slide.addText(questionNumber(originalIndex), {
        x: x + 0.24,
        y: y + 0.2,
        w: 0.45,
        h: 0.15,
        fontSize: 7,
        bold: true,
        color: GREEN,
        margin: 0,
      });
      slide.addText(question.question, {
        x: x + 0.83,
        y: y + 0.12,
        w: 4.4,
        h: 0.3,
        fontSize: 7.2,
        bold: true,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
      slide.addText(String(question.score), {
        x: x + 5.35,
        y: y + 0.17,
        w: 0.28,
        h: 0.2,
        fontSize: 11,
        bold: true,
        color: GREEN,
        align: "right",
        margin: 0,
      });
    });
  }
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Portfolio gaps",
      "Priority gaps and risk themes",
      "The highest-value remediation work is concentrated in controls that underpin identity, supported technology, recovery, vulnerability management and monitoring.",
      page,
      scopeName,
    );
    weakest.forEach((question, index) => {
      const originalIndex = questionnaireAnswers.findIndex((item) => item.key === question.key);
      const x = 0.55 + (index % 2) * 6.18;
      const y = 1.75 + Math.floor(index / 2) * 0.77;
      addCard(slide, x, y, 5.95, 0.62, RED);
      slide.addText(questionNumber(originalIndex), {
        x: x + 0.24,
        y: y + 0.2,
        w: 0.45,
        h: 0.15,
        fontSize: 7,
        bold: true,
        color: RED,
        margin: 0,
      });
      slide.addText(question.question, {
        x: x + 0.83,
        y: y + 0.12,
        w: 4.4,
        h: 0.3,
        fontSize: 7.2,
        bold: true,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
      slide.addText(question.score === null ? "—" : String(question.score), {
        x: x + 5.35,
        y: y + 0.17,
        w: 0.28,
        h: 0.2,
        fontSize: 11,
        bold: true,
        color: RED,
        align: "right",
        margin: 0,
      });
    });
  }

  // Roadmap
  {
    const slide = nextSlide();
    addHeader(
      slide,
      "Sequenced improvement",
      "3 / 12 / 24-month roadmap",
      "The roadmap prioritises exposure reduction first, then repeatable assurance, then continuous optimisation.",
      page,
      scopeName,
    );
    const roadmap = [
      {
        title: "0–3 MONTHS",
        subtitle: "Stabilise",
        color: RED,
        pale: PALE_RED,
        bullets: [
          "Confirm ownership and evidence for every failing control.",
          "Complete MFA and modern-auth coverage planning.",
          "Create unsupported OS/software retirement register.",
          "Document backup coverage, RTO/RPO and test schedule.",
          "Establish a single compliance remediation tracker.",
        ],
      },
      {
        title: "3–12 MONTHS",
        subtitle: "Standardise & assure",
        color: AMBER,
        pale: PALE_AMBER,
        bullets: [
          "Achieve and maintain Cyber Essentials.",
          "Formalise access, firewall and patch governance.",
          "Run documented restore, BCP and DR exercises.",
          "Introduce authenticated vulnerability scanning.",
          "Collect technical evidence for Brilliant Basics.",
        ],
      },
      {
        title: "12–24 MONTHS",
        subtitle: "Prove & optimise",
        color: GREEN,
        pale: PALE_GREEN,
        bullets: [
          "Complete Cyber Essentials Plus readiness.",
          "Mature logging, threat intelligence and SOC processes.",
          "Implement continuous control monitoring.",
          "Extend data-access and application assurance.",
          "Refresh the VCTO baseline and measure improvement.",
        ],
      },
    ];
    roadmap.forEach((item, index) =>
      addBulletPanel(
        slide,
        0.55 + index * 4.12,
        1.8,
        3.9,
        4.75,
        `${item.title} · ${item.subtitle}`,
        item.bullets,
        item.color,
        item.pale,
      ),
    );
  }

  // 3 local evidence slides, preserving the reference deck's section shape.
  {
    const slide = nextSlide();
    slide.background = { color: NAVY };
    slide.addShape("rect", { x: 0, y: 0, w: 0.18, h: H, fill: { color: PINK }, line: { color: PINK } });
    slide.addText("LOCAL EVIDENCE", {
      x: 0.85,
      y: 1.65,
      w: 5,
      h: 0.2,
      fontSize: 8,
      bold: true,
      charSpacing: 2,
      color: PINK,
      margin: 0,
    });
    slide.addText(isMultiSite ? "School-level variance and evidence" : "Question notes and evidence context", {
      x: 0.85,
      y: 2.2,
      w: 9.4,
      h: 0.6,
      fontSize: 30,
      bold: true,
      color: WHITE,
      margin: 0,
      fit: "shrink",
    });
    slide.addText(
      isMultiSite
        ? `${siteExceptions.length} school-level exceptions differ from the consolidated response. The next pages identify the most important local variance before the complete appendix.`
        : `${priorityNotes.length} priority notes are attached to Review or Fail questions. The next pages surface the most important context before the complete appendix.`,
      {
        x: 0.85,
        y: 3.45,
        w: 9.8,
        h: 0.5,
        fontSize: 13,
        color: "C8D2E8",
        margin: 0,
        fit: "shrink",
      },
    );
    addDarkSlideLogo(slide);
    slide.addText(String(page), {
      x: 12.72,
      y: 6.88,
      w: 0.25,
      h: 0.16,
      fontSize: 6,
      color: "AAB6CE",
      align: "right",
      margin: 0,
    });
  }

  const localEvidencePages = isMultiSite
    ? [siteExceptions.slice(0, 8), siteExceptions.slice(8, 16)]
    : [priorityNotes.slice(0, 8), priorityNotes.slice(8, 16)];
  localEvidencePages.forEach((notes, notesPage) => {
    const slide = nextSlide();
    addHeader(
      slide,
      isMultiSite ? "School-level exceptions" : "Explicit question notes",
      `${isMultiSite ? "Local variance" : "Priority evidence context"} · ${notesPage + 1}/2`,
      isMultiSite
        ? "Each row identifies a school response that differs from the portfolio's consolidated answer."
        : "These notes are stored in the Notes section of the app question and are reproduced here without changing their meaning.",
      page,
      scopeName,
    );
    notes.forEach((question, index) => {
      const questionKey = "questionKey" in question ? question.questionKey : question.key;
      const originalIndex = questionnaireAnswers.findIndex((item) => item.key === questionKey);
      const style = statusStyle(statusForScore(question.score));
      const y = 1.7 + index * 0.63;
      addCard(slide, 0.55, y, 12.2, 0.54, style.color);
      slide.addText(questionNumber(originalIndex), {
        x: 0.78,
        y: y + 0.17,
        w: 0.45,
        h: 0.15,
        fontSize: 7,
        bold: true,
        color: style.color,
        margin: 0,
      });
      slide.addText(question.question, {
        x: 1.35,
        y: y + 0.08,
        w: isMultiSite ? 3.75 : 5,
        h: 0.35,
        fontSize: 7,
        bold: true,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
      if ("schoolName" in question) {
        slide.addText(question.schoolName, {
          x: 5.2,
          y: y + 0.08,
          w: 1.65,
          h: 0.35,
          fontSize: 6.5,
          bold: true,
          color: NAVY,
          margin: 0,
          fit: "shrink",
          valign: "middle",
        });
      }
      slide.addText(
        "schoolName" in question
          ? `Score ${question.score ?? "—"} vs ${question.baselineScore ?? "—"} · ${cleanNote(question.notes)}`
          : cleanNote(question.notes),
        {
        x: isMultiSite ? 6.95 : 6.55,
        y: y + 0.08,
        w: isMultiSite ? 5.25 : 5.65,
        h: 0.35,
        fontSize: 6.5,
        color: INK,
        margin: 0,
        fit: "shrink",
        valign: "middle",
      });
    });
  });

  // Appendix intro
  {
    const slide = nextSlide();
    slide.background = { color: NAVY };
    slide.addShape("rect", { x: 0, y: 0, w: 0.18, h: H, fill: { color: PINK }, line: { color: PINK } });
    slide.addText("COMPLETE EVIDENCE RECORD", {
      x: 0.85,
      y: 1.65,
      w: 6,
      h: 0.2,
      fontSize: 8,
      bold: true,
      charSpacing: 2,
      color: PINK,
      margin: 0,
    });
    slide.addText("Question analysis appendix", {
      x: 0.85,
      y: 2.2,
      w: 9,
      h: 0.6,
      fontSize: 31,
      bold: true,
      color: WHITE,
      margin: 0,
    });
    slide.addText(
      `${questionnaireAnswers.length} questions with score, section, maturity level, framework references and app Notes field.`,
      {
        x: 0.85,
        y: 3.45,
        w: 9.5,
        h: 0.4,
        fontSize: 13,
        color: "C8D2E8",
        margin: 0,
      },
    );
    addDarkSlideLogo(slide);
    slide.addText(String(page), {
      x: 12.72,
      y: 6.88,
      w: 0.25,
      h: 0.16,
      fontSize: 6,
      color: "AAB6CE",
      align: "right",
      margin: 0,
    });
  }

  // Exactly 20 appendix pages, matching the reference deck.
  for (let appendixPage = 0; appendixPage < 20; appendixPage += 1) {
    const slide = nextSlide();
    const questions = questionnaireAnswers.slice(appendixPage * 4, appendixPage * 4 + 4);
    addHeader(
      slide,
      "Selected scope response",
      `Question analysis · ${appendixPage + 1}/20`,
      "Scores and notes below are from the selected app scope. Framework references are reproduced from the authoritative question bank.",
      page,
      scopeName,
    );
    questions.forEach((question, index) => {
      const originalIndex = appendixPage * 4 + index;
      const style = statusStyle(statusForScore(question.score));
      const y = 1.65 + index * 1.27;
      addCard(slide, 0.55, y, 12.2, 1.05, style.color);
      slide.addText(questionNumber(originalIndex), {
        x: 0.82,
        y: y + 0.24,
        w: 0.5,
        h: 0.18,
        fontSize: 8,
        bold: true,
        color: style.color,
        margin: 0,
      });
      slide.addText(question.score === null ? "—" : String(question.score), {
        x: 0.97,
        y: y + 0.62,
        w: 0.28,
        h: 0.22,
        fontSize: 14,
        bold: true,
        color: style.color,
        align: "center",
        margin: 0,
      });
      slide.addText(question.question, {
        x: 1.55,
        y: y + 0.15,
        w: 5.25,
        h: 0.34,
        fontSize: 8.3,
        bold: true,
        color: INK,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(`${question.section} · ${question.levelLabel}`, {
        x: 1.55,
        y: y + 0.63,
        w: 4.8,
        h: 0.17,
        fontSize: 6.2,
        color: MUTED,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(question.frameworkRefs.join(" · ") || "No framework reference", {
        x: 7.05,
        y: y + 0.15,
        w: 2.1,
        h: 0.27,
        fontSize: 6.2,
        bold: true,
        color: BLUE,
        margin: 0,
        fit: "shrink",
      });
      slide.addText(cleanNote(question.notes), {
        x: 9.3,
        y: y + 0.13,
        w: 3.05,
        h: 0.65,
        fontSize: 6.3,
        color: INK,
        margin: 0,
        fit: "shrink",
      });
    });
  }

  // Final decision page
  {
    const slide = nextSlide();
    slide.background = { color: NAVY };
    slide.addShape("rect", { x: 0, y: 0, w: 0.18, h: H, fill: { color: PINK }, line: { color: PINK } });
    slide.addText("DECISION FOCUS", {
      x: 0.85,
      y: 1.55,
      w: 5,
      h: 0.2,
      fontSize: 8,
      bold: true,
      charSpacing: 2,
      color: PINK,
      margin: 0,
    });
    slide.addText("Move from reported controls to evidenced assurance.", {
      x: 0.85,
      y: 2.15,
      w: 10.5,
      h: 0.9,
      fontSize: 31,
      bold: true,
      color: WHITE,
      margin: 0,
      fit: "shrink",
    });
    slide.addText(
      "Fund the first 90 days around identity, unsupported technology, recovery testing and Cyber Essentials scope—then make technical evidence the normal currency of governance.",
      {
        x: 0.85,
        y: 3.65,
        w: 9.8,
        h: 0.85,
        fontSize: 15,
        color: "C8D2E8",
        margin: 0,
        fit: "shrink",
      },
    );
    addDarkSlideLogo(slide);
  }

  return pptx;
}
