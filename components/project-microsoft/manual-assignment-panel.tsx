"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Settings2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MicrosoftAssignmentCandidate, MicrosoftProjectKey } from "@/lib/microsoft-project";

const UNASSIGNED = "__unassigned__";

export function MicrosoftManualAssignmentPanel({
  clientId,
  candidates,
  projectOptions,
}: {
  clientId: string;
  candidates: MicrosoftAssignmentCandidate[];
  projectOptions: { key: MicrosoftProjectKey; title: string }[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [sourceFilter, setSourceFilter] = React.useState("all");
  const [savingKey, setSavingKey] = React.useState<string | null>(null);

  const visibleCandidates = candidates
    .filter((candidate) => sourceFilter === "all" || candidate.source === sourceFilter)
    .filter((candidate) => {
      const search = query.trim().toLowerCase();
      if (!search) return true;
      return [candidate.source, candidate.label, candidate.detail, candidate.status, candidate.siteName]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(search);
    });

  async function saveAssignment(candidate: MicrosoftAssignmentCandidate, value: string) {
    const rowKey = `${candidate.sourceType}:${candidate.scopeId}:${candidate.sourceId}`;
    setSavingKey(rowKey);
    try {
      const response = await fetch("/api/project-microsoft-assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          scopeId: candidate.scopeId,
          sourceType: candidate.sourceType,
          sourceId: candidate.sourceId,
          projectKey: value === UNASSIGNED ? null : value,
        }),
      });
      if (!response.ok) throw new Error("Failed to save Project Microsoft assignment");
      toast.success(value === UNASSIGNED ? "Manual Project Microsoft assignment cleared" : "Project Microsoft assignment saved");
      router.refresh();
    } catch {
      toast.error("Project Microsoft assignment could not be saved");
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <section className="rounded-2xl border bg-card">
      <div className="border-b px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Settings2 className="size-4 text-primary" />
              <h2 className="font-semibold">Assign additional items into Project Microsoft</h2>
            </div>
            <p className="mt-1 max-w-4xl text-xs text-muted-foreground">
              Manually route any Cyber Control, vCTO questionnaire, or asset row into one Microsoft workstream when the automatic mapping is too conservative or Microsoft capability changes.
            </p>
          </div>
          <Badge variant="outline">{candidates.length} available rows</Badge>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search Cyber Controls or vCTO questions..."
            className="sm:max-w-md"
          />
          <div className="flex gap-2">
            <Button size="sm" variant={sourceFilter === "all" ? "default" : "outline"} onClick={() => setSourceFilter("all")}>
              All
            </Button>
            <Button size="sm" variant={sourceFilter === "Cyber Control" ? "default" : "outline"} onClick={() => setSourceFilter("Cyber Control")}>
              Cyber Controls
            </Button>
            <Button size="sm" variant={sourceFilter === "vCTO Questionnaire" ? "default" : "outline"} onClick={() => setSourceFilter("vCTO Questionnaire")}>
              vCTO
            </Button>
            <Button size="sm" variant={sourceFilter === "Data Infrastructure" ? "default" : "outline"} onClick={() => setSourceFilter("Data Infrastructure")}>
              Data infra
            </Button>
            <Button size="sm" variant={sourceFilter === "Network & WiFi" ? "default" : "outline"} onClick={() => setSourceFilter("Network & WiFi")}>
              Network
            </Button>
          </div>
        </div>
      </div>
      <div className="max-h-[520px] overflow-auto">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="sticky top-0 z-10 border-b bg-muted/95 text-xs uppercase tracking-wide text-muted-foreground backdrop-blur">
            <tr>
              <th className="px-4 py-2 text-left font-medium">Source</th>
              <th className="px-4 py-2 text-left font-medium">Item</th>
              <th className="px-4 py-2 text-left font-medium">Status</th>
              <th className="px-4 py-2 text-left font-medium">Microsoft workstream</th>
            </tr>
          </thead>
          <tbody>
            {visibleCandidates.slice(0, 80).map((candidate) => {
              const rowKey = `${candidate.sourceType}:${candidate.scopeId}:${candidate.sourceId}`;
              return (
                <tr key={rowKey} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3 text-muted-foreground">
                    {candidate.source}
                    {candidate.siteName ? <span className="block text-xs">{candidate.siteName}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{candidate.label}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{candidate.detail}</p>
                    {candidate.automaticallyMappedProjectKey ? (
                      <Badge variant="secondary" className="mt-2">
                        Auto mapped
                      </Badge>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-xs">{candidate.status}</td>
                  <td className="px-4 py-3">
                    <Select
                      items={Object.fromEntries([
                        [UNASSIGNED, candidate.automaticallyMappedProjectKey ? "Use automatic mapping" : "Not assigned"],
                        ...projectOptions.map((project) => [project.key, project.title]),
                      ])}
                      value={candidate.currentProjectKey ?? UNASSIGNED}
                      onValueChange={(value) => {
                        if (value) void saveAssignment(candidate, value);
                      }}
                      disabled={savingKey === rowKey}
                    >
                      <SelectTrigger className="w-full min-w-56">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={UNASSIGNED}>
                          {candidate.automaticallyMappedProjectKey ? "Use automatic mapping" : "Not assigned"}
                        </SelectItem>
                        {projectOptions.map((project) => (
                          <SelectItem key={project.key} value={project.key}>
                            {project.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                </tr>
              );
            })}
            {visibleCandidates.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                  No Cyber Control or vCTO questionnaire rows match the current filter.
                </td>
              </tr>
            ) : null}
            {visibleCandidates.length > 80 ? (
              <tr>
                <td colSpan={4} className="px-4 py-3 text-xs italic text-muted-foreground">
                  Showing the first 80 matches. Use search to narrow the assignment list.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
