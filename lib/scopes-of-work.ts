import { WorkflowError, workflowHours, workflowId, workflowObject, workflowRevision, workflowText } from "@/lib/workflow-input";
import { PROJECT_SCOPE_TEMPLATES } from "@/lib/project-scope-templates";
export type ScopeTask = { title: string; description: string; hours: number | null; engineerKey: string | null; engineerLabel?: string | null };
export type ScopeContent = { description: string; deliverables: string; assumptions: string; exclusions: string; pricing: string; tasks: ScopeTask[]; projectType?: string | null };
export type ScopeRecord = {
  id: string; title: string; clientId: string | null; clientLabel: string | null; opportunityId: string | null;
  content: ScopeContent; ownerLabel: string; revision: number; status: string; projectId: string | null;
  handedOverAt: string | null; updatedAt: string;
};
export function parseScopeContent(input: unknown, stored = false): ScopeContent {
  const b = workflowObject(input, ["description", "deliverables", "assumptions", "exclusions", "pricing", "tasks", "projectType"]);
  if (!Array.isArray(b.tasks) || b.tasks.length > 50) throw new WorkflowError("Scope tasks must be a list of at most 50 entries.");
  const projectType = b.projectType === null || b.projectType === undefined || b.projectType === "" ? null : workflowText(b.projectType, "Project type", 100);
  if (projectType && !PROJECT_SCOPE_TEMPLATES.some(template => template.id === projectType)) throw new WorkflowError("Project type is not in the verified catalogue.");
  return {
    ...(b.projectType !== undefined ? { projectType } : {}),
    description: workflowText(b.description, "Scope description"), deliverables: workflowText(b.deliverables, "Deliverables"),
    assumptions: workflowText(b.assumptions, "Assumptions"), exclusions: workflowText(b.exclusions, "Exclusions"), pricing: workflowText(b.pricing, "User-entered pricing"),
    tasks: b.tasks.map((value) => {
      const t = workflowObject(value, ["title", "description", "hours", "engineerKey", ...(stored ? ["engineerLabel"] : [])]);
      return {
        title: workflowText(t.title, "Task title", 200), description: workflowText(t.description, "Task description", 2000),
        hours: workflowHours(t.hours), engineerKey: workflowId(t.engineerKey),
        ...(stored ? { engineerLabel: t.engineerLabel === null || t.engineerLabel === undefined ? null : workflowText(t.engineerLabel, "Captured engineer label", 500) } : {}),
      };
    }),
  };
}
export function parseScopeSave(input: unknown) {
  const b = workflowObject(input, ["action", "id", "revision", "title", "clientId", "opportunityId", "content"]);
  const id = workflowId(b.id), clientId = workflowId(b.clientId), opportunityId = workflowId(b.opportunityId);
  if (opportunityId && !clientId) throw new WorkflowError("Select a Client before linking an opportunity / project.");
  if (!id && b.revision !== undefined) throw new WorkflowError("A new scope cannot supply a saved revision.");
  return { id, revision: id ? workflowRevision(b.revision) : null, title: workflowText(b.title, "Scope title", 200, true).trim(), clientId, opportunityId, content: parseScopeContent(b.content) };
}
export function assertScopeHandover(content: ScopeContent, clientId: string | null) {
  if (!clientId || !content.description.trim() || !content.deliverables.trim()) throw new WorkflowError("Select a Client and provide the scope description and deliverables before handover.");
  if (!content.tasks.length || content.tasks.some((t) => !t.title.trim() || t.hours === null || t.hours <= 0)) throw new WorkflowError("Handover needs at least one named task with positive planned hours. Engineer assignment may remain explicitly Unassigned.");
}
