import { NextResponse } from "next/server";
import { countAuditRowsForScope, importWorkbook } from "@/lib/excel-import";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");
  const clientId = formData.get("clientId");
  const siteId = formData.get("siteId");
  const mode = formData.get("mode");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (!clientId || typeof clientId !== "string") {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }

  const effectiveSiteId = typeof siteId === "string" && siteId ? siteId : null;
  const freshAudit = mode === "fresh-audit";
  const existingAuditRows = await countAuditRowsForScope(clientId, effectiveSiteId);

  if (existingAuditRows > 0 && !freshAudit) {
    return NextResponse.json(
      {
        error: "This client/site already has audit data. Use Fresh Audit Import to replace the current audit.",
      },
      { status: 409 }
    );
  }

  if (freshAudit && existingAuditRows > 0) {
    await prisma.project.deleteMany({
      where: { clientId, siteId: effectiveSiteId },
    });
  }

  const buffer = await file.arrayBuffer();
  const summary = await importWorkbook(buffer, clientId, effectiveSiteId, { replaceAllCategories: freshAudit });
  return NextResponse.json({
    ...summary,
    freshAudit,
  });
}
