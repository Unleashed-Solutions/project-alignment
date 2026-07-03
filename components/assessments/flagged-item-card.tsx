"use client";

import { useDraggable } from "@dnd-kit/core";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { FlaggedItem } from "@/lib/flagged-items";

const RISK_COLORS: Record<string, string> = {
  CRITICAL: "bg-red-500/15 text-red-600 dark:text-red-400",
  HIGH: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  MEDIUM: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
  LOW: "bg-green-500/15 text-green-700 dark:text-green-400",
};

export function FlaggedItemCard({ item }: { item: FlaggedItem }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `${item.category}:${item.id}`,
    data: item,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={cn(
        "rounded-lg border bg-card p-3 cursor-grab active:cursor-grabbing space-y-1.5 select-none",
        isDragging && "opacity-50 z-50 shadow-lg"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-sm truncate">{item.title}</span>
        {item.riskRating && item.riskRating !== "NA" && (
          <span
            className={cn(
              "text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0",
              RISK_COLORS[item.riskRating] ?? "bg-muted"
            )}
          >
            {item.riskRating}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5 flex-wrap">
        <Badge variant="secondary" className="text-[10px]">
          {item.categoryLabel}
        </Badge>
      </div>
      {item.reasons.length > 0 && (
        <p className="text-xs text-muted-foreground line-clamp-2">{item.reasons.join(", ")}</p>
      )}
    </div>
  );
}
