import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { ScopeEditor } from "@/components/workspace/scope-editor";
import { getScope, scopeOptions } from "@/lib/scopes-of-work.server";
import { WorkflowError } from "@/lib/workflow-input";
export default async function ScopePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [scope, options] = await Promise.all([getScope(id).catch((error: unknown) => { if (error instanceof WorkflowError && error.status === 404) notFound(); throw error; }), scopeOptions()]);
  return <div className="space-y-6"><PageHeader eyebrow={`${scope.clientLabel ?? "Shared pre-sales"} · ${scope.status}`} title={scope.title} accent="pink" description="Creator is display attribution, not authentication. Handover retains the saved scope and creates tasks once; it does not mark the opportunity won." actions={<Link href="/marketing/scopes" className="underline">All scopes</Link>} /><ScopeEditor initial={scope} options={options} /></div>;
}
