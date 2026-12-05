"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function GenerateRecommendedProjectsButton({
  clientId,
  siteId,
  existingProjectCount,
}: {
  clientId: string;
  siteId?: string | null;
  existingProjectCount: number;
}) {
  const router = useRouter();
  const [generating, setGenerating] = React.useState(false);

  async function handleGenerate(mode: "initial" | "regenerate" = "initial") {
    if (
      mode === "regenerate" &&
      !confirm("Regenerate projects for this scope? This will replace the current project set with projects based on the latest audit data.")
    ) {
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch("/api/recommended-projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, siteId: siteId ?? null, mode }),
      });
      if (!response.ok) throw new Error("Failed to generate projects");
      const result = await response.json();
      toast.success(
        result.skipped
          ? result.reason
          : result.regenerated
            ? `Regenerated ${result.createdProjects} project${result.createdProjects === 1 ? "" : "s"} and ${result.createdTasks} task${result.createdTasks === 1 ? "" : "s"}`
          : result.createdTasks > 0
            ? `Created ${result.createdProjects} project${result.createdProjects === 1 ? "" : "s"} and ${result.createdTasks} task${result.createdTasks === 1 ? "" : "s"}`
            : "No recommended project tasks found"
      );
      router.refresh();
    } catch {
      toast.error("Failed to generate recommended projects");
    } finally {
      setGenerating(false);
    }
  }

  if (existingProjectCount > 0) {
    return (
      <>
        <Button disabled variant="outline" title="Initial recommended projects have already been generated for this scope.">
          <WandSparkles className="size-4" />
          Initial project generation complete
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleGenerate("regenerate")}
          disabled={generating}
          title="Replace the current project set with recommended projects based on the latest audit data."
        >
          <RefreshCw className="size-4" />
          {generating ? "Regenerating..." : "Regenerate projects"}
        </Button>
      </>
    );
  }

  return (
    <Button onClick={() => handleGenerate("initial")} disabled={generating}>
      <WandSparkles className="size-4" />
      {generating ? "Generating..." : "Generate initial recommended projects"}
    </Button>
  );
}
