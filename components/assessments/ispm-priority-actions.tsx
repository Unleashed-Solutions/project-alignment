"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { IspmPriorityItem } from "@/lib/ispm-reporting";

interface ProjectOption {
  id: string;
  name: string;
}

export function IspmPriorityActions({
  items,
  projectOptions,
}: {
  items: IspmPriorityItem[];
  projectOptions: ProjectOption[];
}) {
  const router = useRouter();
  const [selectedProjectId, setSelectedProjectId] = React.useState(projectOptions[0]?.id ?? "");
  const [addingKey, setAddingKey] = React.useState<string | null>(null);
  const [addedKeys, setAddedKeys] = React.useState<Set<string>>(new Set());

  async function handleAdd(item: IspmPriorityItem) {
    if (!selectedProjectId) {
      toast.error("Select a project first");
      return;
    }
    setAddingKey(item.questionKey);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProjectId,
          title: item.label,
          description: `ISPM ${item.priority.toUpperCase()} priority item. ${item.reason}.`,
          sourceItemId: item.questionKey,
          origin: "AUDIT",
        }),
      });
      if (!res.ok) throw new Error();
      setAddedKeys((prev) => new Set(prev).add(item.questionKey));
      toast.success(`Added "${item.label}" to project`);
      router.refresh();
    } catch {
      toast.error("Failed to add ISPM item to project");
    } finally {
      setAddingKey(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">Add selected items to:</span>
        <select
          className="h-8 rounded-md border bg-background px-2 text-sm"
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
        >
          {projectOptions.length === 0 ? (
            <option value="">No active projects</option>
          ) : (
            projectOptions.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))
          )}
        </select>
      </div>

      <ul className="space-y-2 text-sm">
        {items.map((item) => {
          const alreadyAdded = addedKeys.has(item.questionKey);
          return (
            <li
              key={item.questionKey}
              className="rounded-md border bg-muted/30 px-3 py-2 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Badge variant={item.priority === "high" ? "destructive" : "secondary"}>
                    {item.priority === "high" ? "High" : "Medium"}
                  </Badge>
                  {item.alignedToCyberControls && (
                    <Badge variant="outline" className="text-[10px]">
                      Aligned: Cyber Controls
                    </Badge>
                  )}
                  {item.alignedToQuestionnaire && (
                    <Badge variant="outline" className="text-[10px]">
                      Aligned: Unleashed Questionnaire
                    </Badge>
                  )}
                </div>
                <p className="font-medium">{item.label}</p>
                <p className="text-xs text-muted-foreground">{item.reason}</p>
                {(item.cyberControlMatches.length > 0 || item.questionnaireSections.length > 0) && (
                  <p className="text-xs text-muted-foreground">
                    {item.cyberControlMatches.length > 0
                      ? `Cyber Controls: ${item.cyberControlMatches.join(", ")}`
                      : ""}
                    {item.cyberControlMatches.length > 0 && item.questionnaireSections.length > 0 ? " · " : ""}
                    {item.questionnaireSections.length > 0
                      ? `Questionnaire areas: ${item.questionnaireSections.join(", ")}`
                      : ""}
                  </p>
                )}
                {item.recommendation && (
                  <p className="text-xs text-muted-foreground italic">{item.recommendation}</p>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                disabled={!selectedProjectId || alreadyAdded || addingKey === item.questionKey}
                onClick={() => handleAdd(item)}
              >
                {alreadyAdded ? "Added" : addingKey === item.questionKey ? "Adding..." : "Add to project"}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
