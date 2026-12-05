import Link from "next/link";
import { PageHeader } from "@/components/dashboard/focused-dashboard";
import { Section } from "@/components/platform/ui";
import { DASHBOARD_VIEWS } from "@/lib/workspace-navigation";
export default function DashboardsPage() {
  return <div className="space-y-6"><PageHeader title="Choose a dashboard" eyebrow="Workspace" accent="cyan" description="Open a real existing overview. Homepage remains personalised to the selected display role; this chooser does not change identity or access." /><div className="grid gap-5 lg:grid-cols-3">{DASHBOARD_VIEWS.map((view) => <Section key={view.href} title={view.title} description={view.description}><Link className="font-semibold underline" href={view.href}>Open dashboard</Link></Section>)}</div></div>;
}
