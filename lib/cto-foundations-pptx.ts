import type PptxGenJS from "pptxgenjs";
import { foundationCapture, type FoundationReportScope } from "@/lib/cto-foundations-report";

export function appendFoundationComponents(pptx: PptxGenJS, scopes: FoundationReportScope[]) {
  for (const scope of scopes) {
    for (const component of scope.components) {
      const capture = foundationCapture(component);
      const rows = component.rows.flatMap(row => {
        const pieces = row.evidence.match(/[\s\S]{1,700}/g) ?? [""];
        return pieces.map((evidence, index) => ({ ...row, evidence, continuation: index > 0 }));
      });
      for (let offset = 0; offset < Math.max(rows.length, 1); offset += 2) {
        const slide = pptx.addSlide();
        slide.background = { color: "F4F7FB" };
        slide.addText("CTO Foundations Report", { x: 0.5, y: 0.3, w: 12.3, h: 0.35, fontFace: "Aptos", fontSize: 12, color: "2F6FED", bold: true, margin: 0 });
        slide.addText(component.title, { x: 0.5, y: 0.85, w: 12.3, h: 0.5, fontFace: "Aptos", fontSize: 23, color: "14213D", bold: true, margin: 0 });
        slide.addText(`${scope.name} | Capture coverage ${capture.recorded}/${capture.total}. Recorded does not mean passed or independently assured.`, { x: 0.5, y: 1.45, w: 12.3, h: 0.45, fontSize: 10, color: "64748B", margin: 0, fit: "shrink" });
        rows.slice(offset, offset + 2).forEach((row, index) => {
          const y = 2.05 + index * 2.3;
          slide.addText(`${row.label}${row.continuation ? " (continued)" : ""} - ${row.state}`, { x: 0.65, y, w: 12, h: 0.55, fontSize: 12, bold: true, color: "14213D", margin: 0, fit: "shrink" });
          slide.addText(row.evidence, { x: 0.65, y: y + 0.65, w: 12, h: 1.5, fontSize: 10, color: "14213D", margin: 0, fit: "shrink", valign: "top" });
        });
        if (!rows.length) slide.addText("No component evidence recorded.", { x: 0.65, y: 2.2, w: 12, h: 0.4, fontSize: 14 });
        slide.addText("UNLEASHED | CTO Foundations component evidence", { x: 0.5, y: 7.05, w: 12.3, h: 0.2, fontSize: 8, color: "64748B", margin: 0 });
      }
    }
  }
}
