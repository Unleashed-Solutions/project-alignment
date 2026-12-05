import Link from "next/link";
import { getDashboardProjects, getSectionDashboardScope } from "@/lib/section-dashboard-scope";
import { prisma } from "@/lib/prisma";
import { DashboardScope } from "@/components/workspace/section-dashboard";
import { Section } from "@/components/platform/ui";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
export default async function ProfitabilityIndex({ searchParams }: { searchParams: Promise<{ client?: string }> }) {
  const params = await searchParams, scope = await getSectionDashboardScope(params.client ?? "all"), projects = await getDashboardProjects(scope);
  const snapshots = await prisma.projectActualSnapshot.findMany({ where: { projectId: { in: projects.map(project => project.id) } }, select: { projectId: true, basis: true, periodKey: true } });
  return <div className="space-y-5"><PageHeader eyebrow={scope.label} title="Delivered profitability" description="Manually recorded actual incurred costs and realised revenue. Quotes and planned hours are not actuals; incomparable periods are never summed." /><DashboardScope scope={scope} /><Section title="Project actuals">
    {!projects.length && <p>No scoped projects available.</p>}
    {projects.map(project => <div className="my-2 rounded border p-3" key={project.id}><Link className="font-semibold underline" href={`/projects/${project.id}/profitability`}>{project.name}</Link><p className="text-sm">{project.client?.name ?? project.parentAccount?.name ?? "Parent"} - {new Set(snapshots.filter(row => row.projectId === project.id).map(row => `${row.basis}:${row.periodKey}`)).size} recorded actual basis/periods. Missing actuals remain unknown.</p></div>)}
  </Section></div>;
}
