"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EditableCell } from "@/components/assets/editable-cell";
import { AddRowDialog } from "@/components/assets/add-row-dialog";
import { ImportDialog } from "@/components/assets/import-dialog";
import { AddToProjectDialog, type ProjectOption } from "@/components/assets/add-to-project-dialog";
import type { AssetCategoryConfig } from "@/lib/asset-config";

export interface AssetRow {
  id: string;
  flagged: boolean;
  flagReasons: string | null;
  [key: string]: unknown;
}

export function AssetTable({
  config,
  clientId,
  initialRows,
  projects,
}: {
  config: AssetCategoryConfig;
  clientId: string;
  initialRows: AssetRow[];
  projects: ProjectOption[];
}) {
  const router = useRouter();
  const [rows, setRows] = React.useState<AssetRow[]>(initialRows);
  const [prevInitialRows, setPrevInitialRows] = React.useState(initialRows);

  if (initialRows !== prevInitialRows) {
    setPrevInitialRows(initialRows);
    setRows(initialRows);
  }

  async function handleCellSave(rowId: string, fieldKey: string, value: unknown) {
    // Optimistic update
    setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, [fieldKey]: value } : r)));
    try {
      const res = await fetch(`/api/assets/${config.slug}/${rowId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [fieldKey]: value }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setRows((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...updated } : r)));
      router.refresh();
    } catch {
      toast.error("Failed to save change");
      router.refresh();
    }
  }

  async function handleCreate(values: Record<string, unknown>) {
    try {
      const res = await fetch(`/api/assets/${config.slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, ...values }),
      });
      if (!res.ok) throw new Error();
      const created = await res.json();
      setRows((prev) => [...prev, created]);
      toast.success("Item added");
      router.refresh();
    } catch {
      toast.error("Failed to add item");
    }
  }

  async function handleDelete(rowId: string) {
    if (!confirm("Delete this item?")) return;
    setRows((prev) => prev.filter((r) => r.id !== rowId));
    const res = await fetch(`/api/assets/${config.slug}/${rowId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Failed to delete item");
      router.refresh();
    } else {
      toast.success("Item deleted");
      router.refresh();
    }
  }

  const flaggedCount = rows.filter((r) => r.flagged).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{config.label}</h1>
          <p className="text-sm text-muted-foreground">
            {rows.length} item(s) &middot; {flaggedCount} flagged for attention
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ImportDialog clientId={clientId} />
          <AddRowDialog
            fields={config.fields}
            categoryLabel={config.label}
            onCreate={handleCreate}
          />
        </div>
      </div>

      <div className="rounded-lg border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              {config.fields.map((field) => (
                <TableHead key={field.key} className="whitespace-nowrap">
                  {field.label}
                </TableHead>
              ))}
              <TableHead className="w-20"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={config.fields.length + 2} className="text-center text-muted-foreground py-8">
                  No items yet. Add one manually or import an audit spreadsheet.
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => (
              <TableRow key={row.id} className={row.flagged ? "bg-destructive/5" : undefined}>
                <TableCell>
                  {row.flagged && (
                    <Tooltip>
                      <TooltipTrigger render={<span />}>
                        <AlertTriangle className="size-4 text-amber-500" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p className="max-w-xs text-xs">{row.flagReasons}</p>
                      </TooltipContent>
                    </Tooltip>
                  )}
                </TableCell>
                {config.fields.map((field) => (
                  <TableCell key={field.key} className="p-1">
                    <EditableCell
                      field={field}
                      value={row[field.key]}
                      onSave={(value) => handleCellSave(row.id, field.key, value)}
                    />
                  </TableCell>
                ))}
                <TableCell>
                  <div className="flex items-center">
                    <AddToProjectDialog
                      itemTitle={String(row[config.titleField] ?? "Untitled item")}
                      itemId={row.id}
                      sourceCategory={config.assessCategory}
                      clientId={clientId}
                      projects={projects}
                    />
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(row.id)}>
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {flaggedCount > 0 && (
        <div className="flex items-center gap-2">
          <Badge variant="destructive">{flaggedCount} flagged</Badge>
          <span className="text-xs text-muted-foreground">
            Flagged items need attention — use the project icon on a row to add it to a project.
          </span>
        </div>
      )}
    </div>
  );
}
