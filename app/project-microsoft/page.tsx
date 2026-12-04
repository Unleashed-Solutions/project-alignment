import { BadgeCheck, ShieldCheck } from "lucide-react";
import { getCurrentClient, getCurrentSite } from "@/lib/current-client";
import { getMicrosoftProjectReport, MICROSOFT_PROJECTS } from "@/lib/microsoft-project";
import { Badge } from "@/components/ui/badge";
import { MicrosoftManualAssignmentPanel } from "@/components/project-microsoft/manual-assignment-panel";

const currencyFormatter = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

function priceLabel(low: number, high: number) {
  return low === high ? currencyFormatter.format(low) : `${currencyFormatter.format(low)} / ${currencyFormatter.format(high)}`;
}

export default async function ProjectMicrosoftPage() {
  const currentClient = await getCurrentClient();
  if (!currentClient) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center">
        <h1 className="text-2xl font-semibold">Project Microsoft</h1>
        <p className="mt-2 text-sm text-muted-foreground">Select a client to map Microsoft A3/A5 opportunities to Cyber Controls and the vCTO questionnaire.</p>
      </div>
    );
  }

  const currentSite = await getCurrentSite(currentClient.id);
  const report = await getMicrosoftProjectReport(currentClient.id, currentSite?.id ?? null);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-6 text-primary" />
            <h1 className="text-2xl font-semibold tracking-tight">Project Microsoft</h1>
          </div>
          <p className="mt-1 max-w-4xl text-sm text-muted-foreground">
            {report.scopeName} Microsoft remediation view. West should utilise existing A3 where it covers the control, or upgrade to A5 where Defender, Purview, Entra ID P2, and advanced security benefits justify it.
          </p>
        </div>
      </div>

      <div className="rounded-3xl border border-blue-200 bg-[linear-gradient(135deg,rgba(37,99,235,0.12),rgba(14,165,233,0.08)_52%,rgba(255,255,255,0.86))] p-5 shadow-[0_24px_60px_-40px_rgba(37,99,235,0.6)] dark:border-blue-900/60 dark:bg-[linear-gradient(135deg,rgba(15,23,42,0.95),rgba(30,58,138,0.35))]">
        <div className="mb-5 rounded-2xl border border-white/50 bg-white/65 p-4 text-sm text-slate-700 shadow-sm dark:border-white/10 dark:bg-slate-950/35 dark:text-slate-200">
          <p className="font-semibold text-slate-950 dark:text-white">How this has been mapped</p>
          <p className="mt-2">We compare Cyber Controls and vCTO questionnaire gaps against Microsoft A3/A5 capability areas published for Entra, Defender, Intune, Purview, and Microsoft 365 security.</p>
          <p className="mt-1">Items matching the seven fixed workstreams are grouped into the relevant project below; Microsoft-addressable gaps outside those headings are placed in Other items for separate scoping.</p>
          <p className="mt-1">Automatic mapping stays conservative so the report remains clean, but any Cyber Control, vCTO questionnaire answer, or asset row can now be manually assigned into Project Microsoft when Microsoft capability changes or the consultant judges it relevant.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Microsoft position</p>
            <p className="mt-2 text-lg font-semibold">Use A3, upgrade to A5 where needed</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Fixed projects</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{report.totals.projectCount}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Mapped findings</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{report.totals.evidenceCount}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">Configuration budget</p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {currencyFormatter.format(report.totals.lowConfigurationTotal)}-{currencyFormatter.format(report.totals.highConfigurationTotal)}
            </p>
          </div>
        </div>
        <p className="mt-4 max-w-5xl text-sm text-muted-foreground">
          These are configuration workstreams, not licence costs. The goal is to reuse existing Microsoft entitlement wherever possible, then identify where A5 unlocks the required Defender, Purview, or Entra ID P2 capability.
        </p>
      </div>

      <section className="grid gap-4 xl:grid-cols-2">
        {report.projects.map((project) => (
          <article key={project.key} className="rounded-2xl border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">{project.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {project.microsoftFeatures.slice(0, 3).join(" + ")}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Badge variant="outline">{project.licensing}</Badge>
                <p className="text-sm font-semibold tabular-nums">{priceLabel(project.priceLow, project.priceHigh)}</p>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Benefits</p>
                <ul className="mt-2 space-y-1 text-sm">
                  {project.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2">
                      <BadgeCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-600" />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Mapped evidence</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums">{project.evidence.length}</p>
                <p className="text-xs text-muted-foreground">from Cyber Controls and vCTO questionnaire answers</p>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="px-3 py-2 text-left font-medium">Source</th>
                    <th className="px-3 py-2 text-left font-medium">Finding</th>
                    <th className="px-3 py-2 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {project.evidence.slice(0, 6).map((item) => (
                    <tr key={item.id} className="border-b last:border-0 align-top">
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {item.source}
                        {report.isMultiSiteAggregate && item.siteName ? <span className="block">{item.siteName}</span> : null}
                      </td>
                      <td className="px-3 py-2">
                        <p className="font-medium">{item.label}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.detail}</p>
                      </td>
                      <td className="px-3 py-2 text-xs">{item.status}</td>
                    </tr>
                  ))}
                  {project.evidence.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-5 text-center text-sm text-muted-foreground">
                        No direct gaps found yet. Keep this workstream as a workshop validation item.
                      </td>
                    </tr>
                  ) : null}
                  {project.evidence.length > 6 ? (
                    <tr>
                      <td colSpan={3} className="px-3 py-2 text-xs italic text-muted-foreground">
                        + {project.evidence.length - 6} more mapped item(s). The wider evidence list is available through Report Centre.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </section>

      <MicrosoftManualAssignmentPanel
        clientId={currentClient.id}
        candidates={report.assignmentCandidates}
        projectOptions={MICROSOFT_PROJECTS.map((project) => ({ key: project.key, title: project.title }))}
      />

      <section className="rounded-2xl border bg-card">
        <div className="border-b px-4 py-3">
          <h2 className="font-semibold">Other Microsoft items for consideration</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Additional automatically detected Cyber Control or vCTO questionnaire items that may be completed using Microsoft configuration, but sit outside the seven fixed workstreams and need separate scoping/pricing. Use the assignment panel or any row&apos;s project button to manually route other relevant items into the correct Microsoft workstream.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-sm">
            <thead>
              <tr className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium">Source</th>
                <th className="px-4 py-2 text-left font-medium">Item</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
                <th className="px-4 py-2 text-left font-medium">Suggested Microsoft area</th>
              </tr>
            </thead>
            <tbody>
              {report.otherItems.map((item) => (
                <tr key={item.id} className="border-b last:border-0 align-top">
                  <td className="px-4 py-3 text-muted-foreground">
                    {item.source}
                    {report.isMultiSiteAggregate && item.siteName ? <span className="block text-xs">{item.siteName}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.label}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                  </td>
                  <td className="px-4 py-3">{item.status}</td>
                  <td className="px-4 py-3">{item.suggestedMicrosoftArea}</td>
                </tr>
              ))}
              {report.otherItems.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                    No additional Microsoft-addressable items found outside the seven fixed workstreams.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
