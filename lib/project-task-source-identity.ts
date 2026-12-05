import { getSourceAssetSnapshot, type SourceAssetSnapshot } from "@/lib/asset-db";
import { buildProjectLineTitle } from "@/lib/project-line-title";

export function buildSourceTaskTitle(title: string | null | undefined, snapshot: SourceAssetSnapshot | null) {
  return buildProjectLineTitle(title ?? snapshot?.title ?? "Untitled task", snapshot?.identityLabel);
}

export function buildSourceTaskDescription(
  description: string | null | undefined,
  snapshot: SourceAssetSnapshot | null
): string | null {
  const base = description?.trim() || snapshot?.replacementDescription || null;
  if (!snapshot?.identityLabel) return base;

  const identity = `Source asset: ${snapshot.identityLabel}.`;
  if (base?.toLowerCase().includes(snapshot.identityLabel.toLowerCase())) return base;
  return [identity, base].filter(Boolean).join(" ");
}

export async function enrichProjectTaskSourceIdentity<
  T extends {
    title: string;
    description?: string | null;
    sourceCategory: string | null;
    sourceItemId: string | null;
  },
>(task: T): Promise<T> {
  const snapshot = await getSourceAssetSnapshot(task.sourceCategory, task.sourceItemId);
  if (!snapshot?.identityLabel) return task;

  return {
    ...task,
    title: buildSourceTaskTitle(task.title, snapshot),
    description: buildSourceTaskDescription(task.description, snapshot),
  };
}
