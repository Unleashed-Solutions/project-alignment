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
import { RefreshCcw, Upload } from "lucide-react";
import { toast } from "sonner";
import type { SheetImportSummary } from "@/lib/excel-import";
import { ASSET_CATEGORIES, type AssetCategorySlug } from "@/lib/asset-config";

export function ImportDialog({
  clientId,
  siteId,
  availableSites = [],
  existingAssetCount = 0,
}: {
  clientId: string;
  siteId?: string | null;
  availableSites?: { id: string; name: string; assetCount?: number }[];
  existingAssetCount?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [file, setFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [summary, setSummary] = React.useState<SheetImportSummary[] | null>(null);
  const [mode, setMode] = React.useState<"initial" | "fresh-audit">("initial");
  // When in aggregate view (no siteId, but sites exist) let the user pick one
  const [selectedSiteId, setSelectedSiteId] = React.useState<string>(siteId ?? availableSites[0]?.id ?? "");

  const effectiveSiteId = siteId ?? (availableSites.length > 0 ? selectedSiteId || null : null);
  const effectiveExistingAssetCount =
    availableSites.length > 0 && !siteId
      ? availableSites.find((site) => site.id === selectedSiteId)?.assetCount ?? 0
      : existingAssetCount;

  async function handleUpload() {
    if (!file) return;
    setUploading(true);
    setSummary(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("clientId", clientId);
      if (effectiveSiteId) formData.append("siteId", effectiveSiteId);
      formData.append("mode", mode);
      const res = await fetch("/api/import", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Import failed");
      setSummary(data.sheets);
      toast.success(
        data.freshAudit
          ? `Cleared the old scoped projects and imported ${data.totalImported} fresh row(s)`
          : `Imported ${data.totalImported} row(s)`
      );
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to import file");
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
          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => setMode("initial")}
              disabled={effectiveExistingAssetCount > 0}
              className={`rounded-lg border p-3 text-left text-sm transition ${mode === "initial" ? "border-primary bg-primary/5" : "bg-background"} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              <span className="font-medium">Initial audit import</span>
              <span className="block text-xs text-muted-foreground">
                Use this when the selected client/site has no existing audit rows.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode("fresh-audit")}
              className={`rounded-lg border p-3 text-left text-sm transition ${mode === "fresh-audit" ? "border-primary bg-primary/5" : "bg-background"}`}
            >
              <span className="font-medium">Input a fresh audit document</span>
              <span className="block text-xs text-muted-foreground">
                Replaces the old audit rows, clears old scoped projects, then lets you generate a new project set.
              </span>
            </button>
          </div>
          {effectiveExistingAssetCount > 0 && mode === "initial" && (
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              This client/site already has audit data. Select <strong>Input a fresh audit document</strong> before uploading a replacement Excel file.
            </p>
          )}
          {/* Site picker — shown when no specific site is active but sites exist */}
          {!siteId && availableSites.length > 0 && (
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Import data into site</label>
              <select
                className="w-full rounded-md border bg-background px-3 py-1.5 text-sm"
                value={selectedSiteId}
                onChange={(e) => setSelectedSiteId(e.target.value)}
              >
                <option value="">— select a site —</option>
                {availableSites.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          )}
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
          <Button
            onClick={handleUpload}
            disabled={!file || uploading || (effectiveExistingAssetCount > 0 && mode !== "fresh-audit") || (!siteId && availableSites.length > 0 && !selectedSiteId)}
          >
            {uploading ? "Importing..." : mode === "fresh-audit" ? (
              <>
                <RefreshCcw className="size-4" /> Import fresh audit
              </>
            ) : (
              "Import"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
