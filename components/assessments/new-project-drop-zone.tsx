"use client";

import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { FolderPlus } from "lucide-react";

export function NewProjectDropZone() {
  const { setNodeRef, isOver } = useDroppable({ id: "project:new" });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "rounded-lg border-2 border-dashed p-4 flex flex-col items-center justify-center gap-1 text-center transition-colors",
        isOver ? "border-primary bg-primary/5" : "border-border"
      )}
    >
      <FolderPlus className="size-5 text-muted-foreground" />
      <span className="text-sm font-medium">New Project</span>
      <span className="text-xs text-muted-foreground">Drop an item here to start a project</span>
    </div>
  );
}
