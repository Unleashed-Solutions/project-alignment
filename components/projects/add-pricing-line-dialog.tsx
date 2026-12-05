"use client";

import * as React from "react";
import { toast } from "sonner";
import { ListPlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { buildProjectLineTitle } from "@/lib/project-line-title";

/** One real asset line item the client already has on file, offered as a pricing line source. */
export interface PricingAssetOption {
  id: string;
  category: string;
  categoryLabel: string;
  sourceCategory: string;
  title: string;
  subtitle: string | null;
  currentHardwareCost: number | null;
  currentSoftwareCost: number | null;
  currentMonthlyCost: number | null;
}

/**
 * "Add pricing line" dialog for the Project Pricing tab - either pull a real
 * line item from the client's asset inventory (auto-fills qty + current
 * cost from that asset, editable afterwards) or add a free-standing custom
 * CapEx/OpEx line (e.g. "Cabling", "Project labour", "Contingency") that
 * isn't tied to any audited asset.
 */
export function AddPricingLineDialog({
  projectId,
  assetOptions,
  onAdded,
}: {
  projectId: string;
  assetOptions: PricingAssetOption[];
  onAdded: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [mode, setMode] = React.useState<"asset" | "custom">(assetOptions.length > 0 ? "asset" : "custom");
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string | "all">("all");
  const [addingId, setAddingId] = React.useState<string | null>(null);

  const [customTitle, setCustomTitle] = React.useState("");
  const [customType, setCustomType] = React.useState<"capex" | "opex">("capex");
  const [customQty, setCustomQty] = React.useState("1");
  const [customAmount, setCustomAmount] = React.useState("");
  const [customSaving, setCustomSaving] = React.useState(false);

  const categories = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of assetOptions) seen.set(item.category, item.categoryLabel);
    return Array.from(seen.entries());
  }, [assetOptions]);

  const filtered = assetOptions.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return item.title.toLowerCase().includes(q) || item.subtitle?.toLowerCase().includes(q);
  });

  function resetCustomForm() {
    setCustomTitle("");
    setCustomType("capex");
    setCustomQty("1");
    setCustomAmount("");
  }

  async function handleAddFromAsset(item: PricingAssetOption) {
    const taskTitle = buildProjectLineTitle(item.title, item.subtitle);
    setAddingId(item.id);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: taskTitle,
          sourceCategory: item.sourceCategory,
          sourceItemId: item.id,
          origin: "AUDIT",
        }),
      });
      if (!res.ok) throw new Error();
      toast.success(`Added "${taskTitle}" as a pricing line`);
      setOpen(false);
      onAdded();
    } catch {
      toast.error("Failed to add line item");
    } finally {
      setAddingId(null);
    }
  }

  async function handleAddCustom() {
    if (!customTitle.trim()) {
      toast.error("Enter a line item name");
      return;
    }
    const amount = customAmount.trim() === "" ? null : Number(customAmount);
    setCustomSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: customTitle,
          origin: "AUDIT",
          newQuantity: customQty === "" ? 1 : Number(customQty),
          newHardwareCost: customType === "capex" ? amount : null,
          newMonthlyCost: customType === "opex" ? amount : null,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success(`Added "${customTitle}" as a pricing line`);
      resetCustomForm();
      setOpen(false);
      onAdded();
    } catch {
      toast.error("Failed to add line item");
    } finally {
      setCustomSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (v) setMode(assetOptions.length > 0 ? "asset" : "custom");
      }}
    >
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <ListPlus className="size-4" /> Add line item
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Add pricing line item</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            variant={mode === "asset" ? "default" : "outline"}
            onClick={() => setMode("asset")}
          >
            From asset inventory
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "custom" ? "default" : "outline"}
            onClick={() => setMode("custom")}
          >
            Custom CapEx / OpEx
          </Button>
        </div>

        {mode === "asset" ? (
          <>
            <div className="space-y-2 shrink-0">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search the client's asset inventory…"
                  className="pl-7 h-8 text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setCategory("all")}
                  className={cn(
                    "text-[11px] px-2 py-0.5 rounded-full border",
                    category === "all" ? "bg-primary text-primary-foreground border-primary" : "text-muted-foreground"
                  )}
                >
                  All
                </button>
                {categories.map(([slug, label]) => (
                  <button
                    key={slug}
                    type="button"
                    onClick={() => setCategory(slug)}
                    className={cn(
                      "text-[11px] px-2 py-0.5 rounded-full border",
                      category === slug ? "bg-primary text-primary-foreground border-primary" : "text-muted-foreground"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-y-auto flex-1 -mx-4 px-4 divide-y">
              {filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No matching assets{assetOptions.length === 0 ? " for this client" : ""}.
                </p>
              ) : (
                filtered.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {item.categoryLabel}
                        </Badge>
                      </div>
                      <p className="text-sm font-medium truncate">{item.title}</p>
                      {item.subtitle && (
                        <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={addingId === item.id}
                      onClick={() => handleAddFromAsset(item)}
                      className="shrink-0"
                    >
                      Add
                    </Button>
                  </div>
                ))
              )}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              For costs not tied to a specific audited asset - e.g. cabling, installation labour, or contingency.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="customTitle">Line item name</Label>
              <Input
                id="customTitle"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="e.g. Installation labour"
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={customType} onValueChange={(v) => v && setCustomType(v as "capex" | "opex")}>
                  <SelectTrigger className="w-full">
                    <SelectValue>{customType === "capex" ? "CapEx (one-off)" : "OpEx (monthly)"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="capex">CapEx (one-off)</SelectItem>
                    <SelectItem value="opex">OpEx (monthly)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customQty">Qty</Label>
                <Input
                  id="customQty"
                  type="number"
                  min={0}
                  step="1"
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customAmount">{customType === "capex" ? "Unit cost (£)" : "Unit £/mo"}</Label>
                <Input
                  id="customAmount"
                  type="number"
                  min={0}
                  step="0.01"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>
          </div>
        )}

        {mode === "custom" && (
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddCustom} disabled={customSaving}>
              {customSaving ? "Adding…" : "Add line item"}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
