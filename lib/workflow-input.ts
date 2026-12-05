export class WorkflowError extends Error {
  constructor(message: string, public status = 400) { super(message); this.name = "WorkflowError"; }
}

export function workflowObject(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new WorkflowError("A request object is required.");
  if (Object.keys(value).some((key) => !keys.includes(key))) throw new WorkflowError("The request contains unsupported fields.");
  return value as Record<string, unknown>;
}

export function workflowText(value: unknown, label: string, max = 10000, required = false): string {
  if (value === undefined && !required) return "";
  if (typeof value !== "string" || value.length > max || (required && !value.trim())) throw new WorkflowError(`${label} must be ${required ? "nonblank text" : "text"} of at most ${max} characters.`);
  return value;
}

export function workflowId(value: unknown, required = false): string | null {
  if ((value === undefined || value === null || value === "") && !required) return null;
  return workflowText(value, "Record reference", 191, true).trim();
}

export function workflowChoice<T extends readonly string[]>(value: unknown, choices: T): T[number] {
  if (typeof value !== "string" || !choices.includes(value)) throw new WorkflowError("Select a supported option.");
  return value as T[number];
}

export function workflowRevision(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value >= 2147483647) throw new WorkflowError("A valid saved revision is required.");
  return value;
}

export function workflowHours(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 10000) throw new WorkflowError("Planned hours must be a finite number from 0 to 10,000, or blank.");
  return value;
}
