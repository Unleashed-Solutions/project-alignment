"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import type { SheetImportSummary } from "@/lib/excel-import";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";

export function ImportDialog({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [summary, setSummary] = React.useState<SheetImportSummary[] | null>(null);

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setSummary(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("clientId", clientId);
      const res = await fetch("/api/import", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Import failed");
      const data = await res.json();
      setSummary(data.sheets);
      toast.success(`Imported ${data.totalImported} row(s)`);
      router.refresh();
    } catch {
      toast.error("Failed to import file");
    } finally {
      setUploading(false);
    }
  }

  function categoryLabel(slug: AssetCategorySlug | null) {
    return slug ? ASSET_CATEGORIES[slug].label : "Unrecognized";
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setFile(null);
          setSummary(null);
        }
      }}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <Upload className="size-4" /> Import Excel
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Import Audit Spreadsheet</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Upload an .xlsx workbook. Each sheet is automatically matched to a category
            (Data Infrastructure, Network &amp; WiFi, Client Compute, Software, Cyber Security,
            or Migration Readiness) based on its column headers.
          </p>
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-sm"
          />
          {summary && (
            <div className="space-y-2">
              <div className="rounded-md border divide-y text-sm max-h-64 overflow-y-auto">
                {summary
                  .filter((s) => s.matchedCategory !== null)
                  .map((s, i) => (
                    <div key={`${s.sheetName}-${s.sectionTitle ?? ""}-${i}`} className="p-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium truncate">
                          {s.sheetName}
                          {s.sectionTitle && (
                            <span className="text-muted-foreground"> — {s.sectionTitle}</span>
                          )}
                        </span>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {categoryLabel(s.matchedCategory)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {s.rowsImported} imported{s.rowsSkipped > 0 ? `, ${s.rowsSkipped} skipped` : ""}
                      </p>
                      {s.errors.length > 0 && (
                        <p className="text-xs text-destructive">{s.errors[0]}</p>
                      )}
                    </div>
                  ))}
              </div>
              {summary.some((s) => s.matchedCategory === null) && (
                <p className="text-xs text-muted-foreground">
                  {summary.filter((s) => s.matchedCategory === null).length} sheet(s) didn&apos;t
                  match a known asset category and were skipped (e.g. dashboard/summary tabs).
                </p>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Close
          </Button>
          <Button onClick={handleUpload} disabled={!file || uploading}>
            {uploading ? "Importing..." : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
