import { ReportCentre } from "@/components/reports/report-centre";
import { getAvailableParentAccounts, getCurrentParentAccount } from "@/lib/current-parent-account";
import { filterReportCatalogue, REPORT_CATALOGUE, REPORT_SECTIONS } from "@/lib/report-catalogue";
import { MetricCard } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import Link from "next/link";
import { getCurrentClient } from "@/lib/current-client";
import { getPlatformScope } from "@/lib/platform-scope";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { visualCounts } from "@/lib/dashboard-visuals";

export default async function ReportsPage({searchParams}:{searchParams:Promise<{client?:string}>}) {
  const query=await searchParams;
  const [parents, currentParent,current,scope] = await Promise.all([
    getAvailableParentAccounts(),
    getCurrentParentAccount(),
    getCurrentClient(),getPlatformScope(),
  ]);
  return (
    <div className="space-y-6"><div className="grid gap-3 sm:grid-cols-3"><MetricCard label="Available report catalogue" value={REPORT_CATALOGUE.length} detail="Existing report types, not generated report history" /><MetricCard label="Functional sections" value={REPORT_SECTIONS.length} /><MetricCard label="Sections with available reports" value={REPORT_SECTIONS.filter(s=>filterReportCatalogue(REPORT_CATALOGUE,s.key).length).length} detail="Empty sections explicitly have no report output" />    </div><DashboardVisuals charts={[{ title: "Report catalogue by section", note: "Available report types, not generated runs. A report may belong to multiple functional sections; categories overlap, so no pie.", rows: REPORT_SECTIONS.map(section => ({ label: section.label, value: filterReportCatalogue(REPORT_CATALOGUE, section.key).length })) }, { title: "Catalogue content groups", note: "Each available report type belongs to exactly one catalogue group. These are capabilities, not report activity.", kind: "donut", rows: visualCounts(REPORT_CATALOGUE.map(report => report.group)) }]} /><Section title="Reports by functional section"><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><Link className="rounded border p-3 text-sm" href="/reports">All reports · {REPORT_CATALOGUE.length}</Link>{REPORT_SECTIONS.map(s=><Link className="rounded border p-3 text-sm" key={s.key} href={`/reports?section=${s.key}`}>{s.label} · {filterReportCatalogue(REPORT_CATALOGUE,s.key).length} available</Link>)}</div></Section><ReportCentre
      reports={REPORT_CATALOGUE}
      initialParentId={currentParent?.id}
      initialClientId={query.client && scope.clientIds.includes(query.client) ? query.client : query.client==="all" ? undefined : current?.id}
      parents={parents.map((parent) => ({
        id: parent.id,
        name: parent.name,
        isMultiSite: parent.isMultiSite,
        children: parent.clients.map((client) => ({
          id: client.id,
          name: client.name,
          isParentRecord: client.isParentRecord,
        })),
      }))}
    /></div>
  );
}
