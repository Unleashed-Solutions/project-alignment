export async function postWorkflow(url: string, payload: unknown): Promise<Record<string, unknown>> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const result: unknown = await response.json();
  if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("The app returned an unexpected response. Reload the saved record before retrying.");
  const object = result as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof object.error === "string" ? object.error : "The operation failed. Your fields have not been cleared.");
  return object;
}
export function workflowSavedRecord(value: unknown): { id: string; revision: number; record: Record<string, unknown> } {
  if (!value || typeof value !== "object" || !("id" in value) || typeof value.id !== "string" || !("revision" in value) || typeof value.revision !== "number") throw new Error("The app did not confirm a saved record. Reload before retrying.");
  return { id: value.id, revision: value.revision, record: value as Record<string, unknown> };
}
