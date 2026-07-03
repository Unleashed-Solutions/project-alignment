import { NextResponse } from "next/server";
import { importWorkbook } from "@/lib/excel-import";

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file");
  const clientId = formData.get("clientId");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }
  if (!clientId || typeof clientId !== "string") {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }

  const buffer = await file.arrayBuffer();
  const summary = await importWorkbook(buffer, clientId);
  return NextResponse.json(summary);
}
