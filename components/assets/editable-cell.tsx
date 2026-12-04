"use client";

import * as React from "react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AssetFieldConfig } from "@/lib/asset-config";
import { formatLifecycleDate, isLifecycleExpiredMarker, isLifecycleNotAnnounced } from "@/lib/parse-date";
import { cn } from "@/lib/utils";

interface Props {
  field: AssetFieldConfig;
  value: unknown;
  onSave: (value: unknown) => void | Promise<void>;
}

function formatDisplayValue(field: AssetFieldConfig, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "date") {
    const d = new Date(String(value));
    if (Number.isNaN(d.getTime())) return "—";
    if (isLifecycleNotAnnounced(d) || isLifecycleExpiredMarker(d)) return formatLifecycleDate(d, "—");
    return format(d, "dd MMM yyyy");
  }
  if (field.type === "boolean") return value === true ? "Yes" : value === false ? "No" : "Partial / Unknown";
  if (field.type === "select") {
    const opt = field.options?.find((o) => o.value === value);
    return opt?.label ?? String(value);
  }
  return String(value);
}

export function EditableCell({ field, value, onSave }: Props) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(value);

  // Booleans and selects commit immediately without an explicit "editing" step.
  if (field.type === "boolean") {
    const selectValue = value === true ? "true" : value === false ? "false" : "partial";
    return (
      <Select
        items={{ true: "Yes", false: "No", partial: "Partial / Unknown" }}
        value={selectValue}
        onValueChange={(v) => onSave(v === "true" ? true : v === "false" ? false : null)}
      >
        <SelectTrigger size="sm" className="w-full min-w-[130px]">
          <SelectValue placeholder="—" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="true">Yes</SelectItem>
          <SelectItem value="false">No</SelectItem>
          <SelectItem value="partial">Partial / Unknown</SelectItem>
        </SelectContent>
      </Select>
    );
  }

  if (field.type === "select") {
    const items = Object.fromEntries((field.options ?? []).map((o) => [o.value, o.label]));
    return (
      <Select
        items={items}
        value={value ? String(value) : undefined}
        onValueChange={(v) => onSave(v)}
      >
        <SelectTrigger size="sm" className="w-full min-w-[130px]">
          <SelectValue placeholder="—" />
        </SelectTrigger>
        <SelectContent>
          {field.options?.map((opt) => (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={cn(
          "w-full text-left rounded px-1.5 py-1 hover:bg-muted transition-colors truncate",
          (value === null || value === undefined || value === "") && "text-muted-foreground"
        )}
        title={formatDisplayValue(field, value)}
      >
        {formatDisplayValue(field, value)}
      </button>
    );
  }

  function commit() {
    setEditing(false);
    if (draft !== value) onSave(draft);
  }

  if (field.type === "textarea") {
    return (
      <Textarea
        autoFocus
        value={(draft as string) ?? ""}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        rows={2}
        className="min-w-[180px]"
      />
    );
  }

  return (
    <Input
      autoFocus
      type={field.type === "date" ? "date" : field.type === "number" ? "number" : "text"}
      value={
        field.type === "date" && draft
          ? String(draft).slice(0, 10)
          : ((draft as string | number) ?? "")
      }
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") {
          setDraft(value);
          setEditing(false);
        }
      }}
      className="min-w-[130px]"
    />
  );
}
