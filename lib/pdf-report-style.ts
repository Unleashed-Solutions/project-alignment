export const PDF_BRAND = {
  navy: [7, 26, 63] as [number, number, number],
  blue: [10, 92, 174] as [number, number, number],
  cyan: [0, 212, 255] as [number, number, number],
  purple: [126, 58, 237] as [number, number, number],
  magenta: [255, 40, 160] as [number, number, number],
  green: [0, 212, 255] as [number, number, number],
  amber: [248, 140, 34] as [number, number, number],
  red: [255, 40, 160] as [number, number, number],
  bg: [235, 248, 255] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  slate: [82, 97, 115] as [number, number, number],
  line: [217, 231, 245] as [number, number, number],
};

type PdfDoc = {
  setFillColor: (...args: number[]) => void;
  setTextColor: (...args: number[]) => void;
  setDrawColor: (...args: number[]) => void;
  setFont: (family: string, style?: string) => void;
  setFontSize: (size: number) => void;
  rect: (x: number, y: number, w: number, h: number, style?: string) => void;
  roundedRect: (x: number, y: number, w: number, h: number, rx: number, ry: number, style?: string) => void;
  ellipse: (x: number, y: number, rx: number, ry: number, style?: string) => void;
  text: (text: string | string[], x: number, y: number, options?: Record<string, unknown>) => void;
  splitTextToSize: (text: string, width: number) => string[];
};

export function drawCopilotIqHeader(
  doc: PdfDoc,
  options: {
    pageWidth: number;
    pageHeight: number;
    pageNumber?: number;
    title: string;
    subtitle?: string;
    rightLabel?: string;
  }
) {
  const { pageWidth, pageHeight, pageNumber = 1, title, subtitle = "", rightLabel = "Unleashed Copilot IQ" } = options;
  const x = 18;
  const y = 14;
  const w = pageWidth - 36;
  const h = 58;
  doc.setFillColor(...PDF_BRAND.bg);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  doc.setFillColor(...PDF_BRAND.navy);
  doc.roundedRect(x, y, w, h, 7, 7, "F");
  doc.setFillColor(...PDF_BRAND.cyan);
  doc.rect(x + 16, y + 15, 50, 28, "F");
  doc.setTextColor(...PDF_BRAND.navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(String(pageNumber).padStart(2, "0"), x + 41, y + 33, { align: "center" });
  doc.setTextColor(...PDF_BRAND.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(19);
  doc.text(doc.splitTextToSize(title, w - 300).slice(0, 1), x + 78, y + 31);
  doc.setFontSize(7.6);
  doc.text(subtitle || rightLabel, x + w - 34, y + 34, { align: "right", maxWidth: 215 });
  const stripeW = w / 3;
  doc.setFillColor(...PDF_BRAND.cyan);
  doc.rect(x, y + h, stripeW, 5, "F");
  doc.setFillColor(...PDF_BRAND.purple);
  doc.rect(x + stripeW, y + h, stripeW, 5, "F");
  doc.setFillColor(...PDF_BRAND.magenta);
  doc.rect(x + stripeW * 2, y + h, w - stripeW * 2, 5, "F");
}

export function drawCopilotIqCover(
  doc: PdfDoc,
  options: {
    pageWidth: number;
    pageHeight: number;
    eyebrow: string;
    title: string;
    subtitle: string;
    footer: string;
  }
) {
  const { pageWidth, pageHeight, eyebrow, title, subtitle, footer } = options;
  doc.setFillColor(...PDF_BRAND.navy);
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  doc.setFillColor(...PDF_BRAND.blue);
  doc.ellipse(pageWidth - 120, -18, 122, 122, "F");
  doc.setFillColor(...PDF_BRAND.magenta);
  doc.ellipse(102, pageHeight + 8, 102, 102, "F");
  doc.setTextColor(...PDF_BRAND.white);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(27);
  doc.text("UNLEASHED", pageWidth - 168, 84, { align: "center" });
  doc.setFontSize(10);
  doc.text("Cyber Security & Managed IT", pageWidth - 168, 106, { align: "center" });
  doc.setFillColor(...PDF_BRAND.cyan);
  doc.roundedRect(56, 104, 150, 30, 6, 6, "F");
  doc.setTextColor(...PDF_BRAND.navy);
  doc.setFontSize(8);
  doc.text(eyebrow.toUpperCase(), 131, 123, { align: "center" });
  doc.setTextColor(...PDF_BRAND.white);
  doc.setFontSize(34);
  doc.text(doc.splitTextToSize(title, pageWidth - 120), 56, 215);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(14);
  doc.setTextColor(216, 243, 255);
  doc.text(doc.splitTextToSize(subtitle, pageWidth - 120), 56, 350);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...PDF_BRAND.cyan);
  doc.text(footer, 56, pageHeight - 44);
}
