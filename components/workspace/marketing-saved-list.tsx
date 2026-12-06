import Link from "next/link";
import { EmptyState, Pill, Section, formatDate } from "@/components/platform/ui";
import { MARKETING_TOOLS } from "@/lib/workspace-structures";
import type { MarketingDraftSummary } from "@/lib/marketing-drafts";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { DashboardPreviewInfo } from "@/components/workspace/section-dashboard";

export function MarketingSavedList({ drafts, preview = false, href }: { drafts: MarketingDraftSummary[]; preview?: boolean; href?: string }) {
  return <Section title="Shared app drafts / snapshots" description="Saved versions in the current Client filter. Finalised snapshots are not sent or accepted.">
    {drafts.length ? <div className="space-y-3">{dashboardPreview(drafts, !preview).map((draft) => <div key={draft.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm">
      <div><Link className="font-semibold underline" href={`/marketing/drafts/${draft.id}`}>{draft.title}</Link><p className="mt-1 text-xs text-muted-foreground">{MARKETING_TOOLS.find((tool) => tool.key === draft.toolKey)?.title} / {draft.clientLabel ?? "General draft"} / Updated {formatDate(draft.updatedAt, true)} / Created by {draft.ownerLabel ?? "Not recorded"}</p></div>
      <Pill tone={draft.status === "FINALISED" ? "good" : "neutral"}>{draft.status === "FINALISED" ? "Finalised in app only" : "Draft"}</Pill>
    </div>)}</div> : <EmptyState>No shared app drafts saved yet. Existing browser copies are still recoverable within each tool.</EmptyState>}
    {href && <DashboardPreviewInfo total={drafts.length} full={!preview} href={href} />}
  </Section>;
}
