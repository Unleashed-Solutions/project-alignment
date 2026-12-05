"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ListPlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { buildProjectLineTitle } from "@/lib/project-line-title";

export interface AddableFlaggedItem {
  id: string;
  category: string;
  categoryLabel: string;
  sourceCategory: string;
  origin: "AUDIT" | "CYBER_QUESTIONNAIRE";
  title: string;
  subtitle: string | null;
  riskRating: string | null;
  otherProjectName: string | null;
}

export function AddFlaggedItemDialog({
  projectId,
  items,
}: {
  projectId: string;
  items: AddableFlaggedItem[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string | "all">("all");
  const [addingId, setAddingId] = React.useState<string | null>(null);

  const categories = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const item of items) seen.set(item.category, item.categoryLabel);
    return Array.from(seen.entries());
  }, [items]);

  const filtered = items.filter((item) => {
    if (category !== "all" && item.category !== category) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return item.title.toLowerCase().includes(q) || item.subtitle?.toLowerCase().includes(q);
  });

  async function handleAdd(item: AddableFlaggedItem) {
    const taskTitle = buildProjectLineTitle(item.title, item.subtitle);
    setAddingId(item.id);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          title: taskTitle,
          sourceCategory: item.sourceCategory || undefined,
          sourceItemId: item.id,
          origin: item.origin,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success(`Added "${taskTitle}" to this project`);
      router.refresh();
    } catch {
      toast.error("Failed to add item to project");
    } finally {
      setAddingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <ListPlus className="size-4" /> Add flagged item
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>Add flagged item to this project</DialogTitle>
        </DialogHeader>
        <div className="space-y-2 shrink-0">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search flagged items…"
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
              No matching flagged items{items.length === 0 ? " for this client" : ""}.
            </p>
          ) : (
            filtered.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Badge variant="secondary" className="text-[10px]">
                      {item.categoryLabel}
                    </Badge>
                    {item.riskRating && item.riskRating !== "NA" && (
                      <Badge variant="outline" className="text-[10px]">
                        {item.riskRating}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-medium truncate">{item.title}</p>
                  {item.subtitle && (
                    <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                  )}
                  {item.otherProjectName && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      Already in &quot;{item.otherProjectName}&quot;
                    </p>
                  )}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={addingId === item.id}
                  onClick={() => handleAdd(item)}
                  className="shrink-0"
                >
                  Add
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
