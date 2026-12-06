import Link from "next/link";
import { EmptyState, Pill, Section, formatDate, money } from "@/components/platform/ui";
import { getAccountSummaries } from "@/lib/accounts";
import { getWorkspaceIdentity } from "@/lib/current-profile";
import { getAvailableParentAccounts } from "@/lib/current-parent-account";
import { getPlatformScope } from "@/lib/platform-scope";
import { summarisePipeline } from "@/lib/pipeline";
import { HEALTH_STATUS, OPEN_STAGES } from "@/lib/platform-constants";
import { prisma } from "@/lib/prisma";
import { DashboardVisuals } from "@/components/workspace/dashboard-visuals";
import { deskVisuals, managedProvisionVisual, pipelineVisuals, topVisualRows, visualCounts } from "@/lib/dashboard-visuals";
import { listServiceTickets } from "@/lib/service-desk.server";
import { listMarketingDrafts } from "@/lib/marketing-drafts.server";
import { dashboardPreview } from "@/lib/dashboard-preview";
import { LiveTicketQueue } from "@/components/workspace/live-ticket-clocks";

export default async function Homepage({ searchParams }: { searchParams: Promise<{ records?: string }> }) {
  const full = (await searchParams).records === "all";
  const [identity, scope, parents] = await Promise.all([getWorkspaceIdentity(), getPlatformScope(), getAvailableParentAccounts()]);
  const projectWhere = { OR: [{ clientId: { in: scope.clientIds } }, { parentAccountId: { in: parents.map((parent) => parent.id) } }] };
  const [summary, actions, actionCount, projects, projectCount, tasks, taskCount] = await Promise.all([
    getAccountSummaries(scope.clientIds),
    prisma.activity.findMany({
      where: { ...scope.clientWhere, type: "TASK", completed: false }, take: full ? undefined : 5,
      orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], include: { client: { select: { name: true } } },
    }),
    prisma.activity.count({ where: { ...scope.clientWhere, type: "TASK", completed: false } }),
    prisma.project.findMany({
      where: { ...projectWhere, status: { not: "COMPLETE" } }, take: full ? undefined : 5, orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, status: true, priority: true, owner: true, client: { select: { id: true, name: true } }, parentAccount: { select: { name: true } } },
    }),
    prisma.project.count({ where: { ...projectWhere, status: { not: "COMPLETE" } } }),
    prisma.projectTask.findMany({
      where: { project: projectWhere, status: { not: "DONE" } }, take: full ? undefined : 5, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      select: { id: true, title: true, dueDate: true, assignee: true, status: true, project: { select: { id: true, name: true } } },
    }),
    prisma.projectTask.count({ where: { project: projectWhere, status: { not: "DONE" } } }),
  ]);
  const focus = identity?.person.focus;
  const [projectGroups, taskGroups, deskTickets, marketingDrafts] = await Promise.all([
    prisma.project.groupBy({ by: ["status"], where: projectWhere, _count: true }),
    prisma.projectTask.groupBy({ by: ["status"], where: { project: projectWhere }, _count: true }),
    focus === "service-desk" ? listServiceTickets() : Promise.resolve([]),
    identity?.workstream === "marketing" ? listMarketingDrafts(undefined, undefined, null) : Promise.resolve([]),
  ]);
  const charts = identity?.workstream === "marketing"
    ? [{ title: "Saved Marketing lifecycle", note: "All accessible saved versions, not sent/generated content.", rows: visualCounts(marketingDrafts.map(draft => draft.status)), kind: "donut" as const },
      { title: "Saved content tools", note: "Same accessible retained versions, including MASTER TEST and revisions.", rows: visualCounts(marketingDrafts.map(draft => draft.toolKey)) }]
    : focus === "service-desk" ? deskVisuals(deskTickets)
    : focus === "technology" ? [{ title: "Portfolio delivery status", note: "All accessible Client/Parent projects, not only the ten-item list.", kind: "donut" as const, rows: projectGroups.map(group => ({ label: group.status.replaceAll("_", " "), value: group._count })) },
      { title: "Portfolio task status", note: "All tasks of those scoped projects. Current status, not an inferred trend.", rows: taskGroups.map(group => ({ label: group.status.replaceAll("_", " "), value: group._count })) }]
    : focus === "client-excellence" ? [managedProvisionVisual(summary.accounts), { title: "Stored Client health", note: "Latest stored snapshots, including labelled demo snapshots; not live monitoring. Missing remains unknown.", kind: "donut" as const, rows: visualCounts(summary.accounts.map(account => account.visibility?.overall ?? "UNKNOWN")) }]
    : focus === "executive" ? [pipelineVisuals(summary.pipeline)[1], { title: "Recorded inventory flags", note: "Current observed flags, not a complete risk register. Other groups retain their total.", rows: topVisualRows(summary.accounts.map(account => ({ label: account.name, value: account.flaggedItems }))) }]
    : pipelineVisuals(summary.pipeline);
  const pipeline = summarisePipeline(summary.pipeline);
  const flagged = summary.accounts.filter((account) => account.flaggedItems > 0).sort((left, right) => right.flaggedItems - left.flaggedItems);
  const flags = flagged.reduce((sum, account) => sum + account.flaggedItems, 0);
  const followups = [...summary.accounts].filter((account) => account.lastActivity).sort((left, right) => (right.lastActivity?.occurredAt ?? "").localeCompare(left.lastActivity?.occurredAt ?? ""));
  const groupedClientIds = new Set(parents.flatMap((parent) => parent.clients.map((client) => client.id)));
  const ungroupedClients = summary.accounts.filter((account) => !groupedClientIds.has(account.id));
  const focusTitle = identity?.workstream === "marketing" ? "Marketing briefs and proposal workflow" : focus === "executive" ? "Executive overview and priorities"
    : focus === "technology" ? "Technology risks and projects"
    : focus === "client-excellence" ? "Client health and follow-ups"
    : focus === "service-desk" ? "Operational work"
    : focus === "commercial" ? "Opportunities and accounts" : "Choose your personal workspace";
  const metrics = identity?.workstream === "marketing"
    ? [{label:"Saved versions",value:marketingDrafts.length},{label:"Draft proposals",value:marketingDrafts.filter(d=>d.toolKey==="proposals"&&d.status==="DRAFT").length},{label:"Finalised in-app proposals",value:marketingDrafts.filter(d=>d.toolKey==="proposals"&&d.status==="FINALISED").length}]
    : focus === "service-desk"
    ? [{ label: "Open tickets", value: deskTickets.filter(ticket=>ticket.status!=="CLOSED").length }, { label: "Assigned / awaiting first response", value: deskTickets.filter(ticket=>ticket.status!=="CLOSED"&&ticket.engineerKey&&!ticket.firstResponseAt).length }, { label: "Current overdue responses", value: deskTickets.filter(ticket=>ticket.status!=="CLOSED"&&ticket.sla.state==="BREACHED").length }]
    : focus === "technology"
      ? [{ label: "Inventory flags", value: flags }, { label: "Open projects", value: projectCount }, { label: "Open project tasks", value: taskCount }]
      : focus === "client-excellence"
        ? [{ label: "Client records", value: summary.accounts.length }, { label: "Recorded team actions", value: actionCount }, { label: "Health unknown", value: summary.accounts.filter((account) => !account.visibility || account.visibility.overall === "UNKNOWN").length }]
        : [{ label: "Parents", value: parents.length }, { label: "Inventory flags", value: flags }, { label: "Client-linked open pipeline", value: money.format(pipeline.openValue) }];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl bg-navy p-6 text-white">
        <p className="text-xs font-black uppercase tracking-[0.22em] text-brand-cyan">Homepage {identity ? ` / ${identity.workstreamLabel}` : ""}</p>
        <h1 className="mt-2 text-3xl font-black text-white">{identity ? `Welcome, ${identity.person.name}` : "Welcome to Align IQ"}</h1>
        <p className="mt-2 text-sm text-white/75">{identity?.person.title ?? "Select your name and workstream to personalise this page."}</p>
        <p className="mt-3 text-sm text-white/75">All accounts are visible to everyone for now. Role focus is presentation only, not authenticated access or personal account assignment.</p>
        <Link className="mt-4 inline-block text-sm font-semibold text-brand-cyan underline" href="/enter">{identity ? "Change person / workstream" : "Choose my workspace"}</Link>
      </header>
      <h2 className="text-xl font-bold" data-workspace-focus={focus ?? "unselected"}>{focusTitle}</h2>
      <div className="grid gap-4 md:grid-cols-3">{metrics.map((metric) => <div key={metric.label} className="rounded-2xl border bg-card p-5"><p className="text-xs font-semibold text-muted-foreground">{metric.label}</p><p className="mt-2 text-2xl font-black">{metric.value}</p></div>)}</div>
      <p className="text-xs text-muted-foreground">Full accessible scope, not preview samples. {scope.clientIds.includes("align-iq-master-test") ? "Includes MASTER TEST." : ""} No live-provider or realised-benefit trend is inferred.</p>
      <DashboardVisuals charts={charts} />
      {identity?.workstream==="marketing"&&<Section title="Recent saved content" description={`Showing ${Math.min(5,marketingDrafts.length)} of ${marketingDrafts.length} saved versions; finalised is not sent.`} actions={<Link className="text-sm underline" href="/marketing?records=all">View all saved versions</Link>}>{dashboardPreview(marketingDrafts).map(draft=><Link key={draft.id} className="mb-2 block rounded border p-3 text-sm" href={`/marketing/drafts/${draft.id}`}>{draft.title} · {draft.status}</Link>)}</Section>}
      {full && <Link className="text-sm underline" href="/homepage">Back to compact Homepage</Link>}
      {focus==="service-desk"&&identity?.workstream!=="marketing"&&<Section title="Assigned tickets / live clocks" actions={<Link className="text-sm underline" href="/service-desk/overview">Service Desk dashboard</Link>}><LiveTicketQueue dashboard initialTickets={deskTickets.filter(ticket=>ticket.status!=="CLOSED")} query="open=1" /></Section>}

      {focus === "executive" || focus === "technology" ? <Section title={focus === "executive" ? "Portfolio priorities: recorded inventory flags" : "Technology focus: recorded inventory flags"} description="Existing inventory flags, not newly inferred risks or automated recommendations. Open a Client to inspect the evidence.">
        {flagged.length ? <div className="space-y-2">{dashboardPreview(flagged,full).map((account) => <Link className="flex justify-between gap-4 rounded-xl border p-3 text-sm hover:border-brand-cyan" key={account.id} href={`/clients/${account.id}`}><span>{account.name}</span><Pill tone="warning">{account.flaggedItems} flags</Pill></Link>)}</div> : <EmptyState>No recorded inventory flags in the visible accounts.</EmptyState>}<p className="mt-2 text-xs">Showing {full ? flagged.length : Math.min(5,flagged.length)} of {flagged.length} Clients with flags. <Link className="underline" href="/homepage?records=all">View all recorded findings</Link></p>
      </Section> : null}

      {focus === "technology" || focus === "executive" ? <Section title="Open projects" description={`Showing ${projects.length} of ${projectCount} open Parent / Client projects. Ownership and priority are recorded values.`} actions={<Link className="text-sm underline" href="/homepage?records=all">View all {projectCount}</Link>}>
        {projects.length ? <div className="space-y-3">{projects.map((project) => <div key={project.id} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{project.name}</p><p className="mt-1 text-xs text-muted-foreground">{project.parentAccount?.name ?? project.client?.name ?? "Scope not recorded"} · {project.priority} · {project.status} · Owner: {project.owner ?? "Not recorded"}</p></div>)}</div> : <EmptyState>No open projects recorded.</EmptyState>}
      </Section> : null}

      {focus === "client-excellence" ? <Section title="Client health and recent follow-ups" description={`Showing ${full ? summary.accounts.length : Math.min(5,summary.accounts.length)} of ${summary.accounts.length} Clients. Stored snapshots, not live monitoring.`} actions={<Link className="text-sm underline" href="/homepage?records=all">View all Client health</Link>}>
        <div className="grid gap-3 md:grid-cols-2">{dashboardPreview(summary.accounts,full).map((account) => {
          const health = HEALTH_STATUS.list.find((entry) => entry.value === account.visibility?.overall);
          return <Link key={account.id} href={`/clients/${account.id}`} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{account.name}</p><div className="mt-2 flex gap-2"><Pill tone={health?.tone ?? "neutral"}>{health?.label ?? "No data"}</Pill>{account.visibility?.hasDemoData&&account.id!=="align-iq-master-test" ? <Pill tone="warning">Demo snapshot</Pill> : null}</div></Link>;
        })}</div>
        <div className="mt-5 space-y-2">{followups.length ? dashboardPreview(followups,full).map((account) => <p key={account.id} className="text-sm"><span className="font-semibold">{account.name}:</span> {account.lastActivity?.subject} <span className="text-xs text-muted-foreground">({formatDate(account.lastActivity?.occurredAt)})</span></p>) : <EmptyState>No recorded client follow-up activity.</EmptyState>}<p className="text-xs">Showing {full ? followups.length : Math.min(5,followups.length)} of {followups.length} latest Client activities.</p></div>
      </Section> : null}

      {focus === "commercial" ? <Section title="Recorded client-linked opportunities" description={`Showing ${full ? pipeline.openCount : Math.min(5,pipeline.openCount)} of ${pipeline.openCount} open opportunities. Weighted annualised value: ${money.format(pipeline.weighted)}; not whole contract.`} actions={<Link href="/pipeline?records=all" className="text-sm underline">View all opportunities</Link>}>
        {summary.pipeline.some((row) => OPEN_STAGES.includes(row.stage)) ? <div className="space-y-3">{dashboardPreview(summary.pipeline.filter((row) => OPEN_STAGES.includes(row.stage)),full).map((row) => <Link key={row.id} className="block rounded-xl border p-3 text-sm" href={`/clients/${row.clientId}/pipeline`}><p className="font-semibold">{row.name}</p><p className="mt-1 text-xs text-muted-foreground">{row.clientName} · {row.stage} · Owner: {row.owner ?? "Not recorded"}</p></Link>)}</div> : <EmptyState>No open client-linked opportunities recorded. Lead Finder remains available for prospect research.</EmptyState>}
      </Section> : null}

      <Section title={focus === "service-desk" ? "Operational next actions" : "Next actions: recorded team tasks"} description={`Showing ${actions.length} of ${actionCount} open activity tasks. Earliest recorded due dates first; no invented actions.`} actions={<Link className="text-sm underline" href="/homepage?records=all">View all {actionCount}</Link>}>
        {actions.length ? <div className="space-y-3">{actions.map((action) => <Link href={`/clients/${action.clientId}`} className="block rounded-xl border p-3 text-sm" key={action.id}><p className="font-semibold">{action.subject}</p><p className="mt-1 text-xs text-muted-foreground">{action.client.name} · Owner: {action.owner ?? "Not recorded"} · Due: {formatDate(action.dueAt) || "Not recorded"}</p></Link>)}</div> : <EmptyState>No open activity tasks recorded. Add a task on an existing Client record; automated next-best actions are not connected.</EmptyState>}
      </Section>

      {focus === "service-desk" ? <Section title="Recorded project work" description={`Showing ${tasks.length} of ${taskCount} unfinished project tasks; not a connected provider feed.`} actions={<Link className="text-sm underline" href="/homepage?records=all">View all {taskCount}</Link>}>
        {tasks.length ? <div className="space-y-3">{tasks.map((task) => <Link href={`/projects/${task.project.id}?tab=kanban`} key={task.id} className="block rounded-xl border p-3 text-sm"><p className="font-semibold">{task.title}</p><p className="mt-1 text-xs text-muted-foreground">{task.project.name} · {task.status} · Assignee: {task.assignee ?? "Not recorded"} · Due: {formatDate(task.dueDate) || "Not recorded"}</p></Link>)}</div> : <EmptyState>No unfinished project tasks recorded. Live ticket connections remain deferred.</EmptyState>}
      </Section> : null}

      <Section title="Account directory preview" description={`Showing ${full ? parents.length : Math.min(5,parents.length)} of ${parents.length} Parents; ${summary.accounts.length} accessible Client records.`}>
        {parents.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{dashboardPreview(parents,full).map((parent) => (
          <div key={parent.id} className="rounded-xl border p-4">
            <h3 className="font-bold">{parent.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{parent.isMultiSite ? `${parent.clients.filter((client) => !client.isParentRecord).length} Clients` : "Single-site Parent"}</p>
            <div className="mt-3 space-y-2">{parent.clients.filter((client) => !parent.isMultiSite || !client.isParentRecord).slice(0,full ? undefined : 3).map((client) => <Link key={client.id} className="block text-sm font-semibold text-brand-purple hover:underline" href={`/clients/${client.id}`}>{parent.isMultiSite ? client.name : "Open Parent workspace"}</Link>)}</div>{!full&&parent.clients.filter(client=>!parent.isMultiSite||!client.isParentRecord).length>3&&<Link className="mt-2 inline-block text-xs underline" href="/homepage?records=all">View all {parent.clients.filter(client=>!parent.isMultiSite||!client.isParentRecord).length} Clients</Link>}
          </div>
        ))}</div> : <EmptyState>No Parent accounts recorded. Existing Clients remain available below.</EmptyState>}
        {ungroupedClients.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{dashboardPreview(ungroupedClients,full).map((account) => <Link key={account.id} href={`/clients/${account.id}`} className="rounded-xl border p-4 text-sm font-semibold">{account.name}<span className="mt-1 block text-xs font-normal text-muted-foreground">Client - no Parent recorded</span></Link>)}</div> : null}<p className="mt-2 text-xs">{ungroupedClients.length} Clients without a Parent; showing {full ? ungroupedClients.length : Math.min(5,ungroupedClients.length)}.</p>
        <Link className="mt-4 inline-block text-sm font-semibold underline" href="/clients">View all Clients</Link>
      </Section>
      <Section title="Workspace shortcuts" description="Current modules stay in their existing navigation.">
        <div className="flex flex-wrap gap-3">
          <Link href={identity?.workstream === "marketing" ? "/marketing" : "/lead-finder"} className="rounded-xl bg-navy px-4 py-3 text-sm font-bold text-white">{identity?.workstream === "marketing" ? "Marketing workspace" : "Lead Finder"}</Link>
          <Link href="/recommendations" className="rounded-xl border px-4 py-3 text-sm font-semibold">Recommendations structures</Link>
          <Link href="/home" className="rounded-xl border px-4 py-3 text-sm font-semibold">Existing Portfolio overview</Link>
          <Link href="/reports" className="rounded-xl border px-4 py-3 text-sm font-semibold">Report Centre</Link>
        </div>
      </Section>
    </div>
  );
}
