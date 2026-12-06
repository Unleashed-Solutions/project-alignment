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

export default async function Homepage() {
  const [identity, scope, parents] = await Promise.all([getWorkspaceIdentity(), getPlatformScope(), getAvailableParentAccounts()]);
  const projectWhere = { OR: [{ clientId: { in: scope.clientIds } }, { parentAccountId: { in: parents.map((parent) => parent.id) } }] };
  const [summary, actions, actionCount, projects, projectCount, tasks, taskCount] = await Promise.all([
    getAccountSummaries(scope.clientIds),
    prisma.activity.findMany({
      where: { ...scope.clientWhere, type: "TASK", completed: false }, take: 10,
      orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], include: { client: { select: { name: true } } },
    }),
    prisma.activity.count({ where: { ...scope.clientWhere, type: "TASK", completed: false } }),
    prisma.project.findMany({
      where: { ...projectWhere, status: { not: "COMPLETE" } }, take: 10, orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, status: true, priority: true, owner: true, client: { select: { id: true, name: true } }, parentAccount: { select: { name: true } } },
    }),
    prisma.project.count({ where: { ...projectWhere, status: { not: "COMPLETE" } } }),
    prisma.projectTask.findMany({
      where: { project: projectWhere, status: { not: "DONE" } }, take: 10, orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }],
      select: { id: true, title: true, dueDate: true, assignee: true, status: true, project: { select: { name: true } } },
    }),
    prisma.projectTask.count({ where: { project: projectWhere, status: { not: "DONE" } } }),
  ]);
  const focus = identity?.person.focus;
  const [projectGroups, taskGroups, deskTickets, marketingDrafts] = await Promise.all([
    prisma.project.groupBy({ by: ["status"], where: projectWhere, _count: true }),
    prisma.projectTask.groupBy({ by: ["status"], where: { project: projectWhere }, _count: true }),
    focus === "service-desk" ? listServiceTickets() : Promise.resolve([]),
    identity?.workstream === "marketing" ? listMarketingDrafts() : Promise.resolve([]),
  ]);
  const charts = identity?.workstream === "marketing"
    ? [{ title: "Loaded Marketing lifecycle", note: "Latest up to 100 accessible saved versions, not sent/generated content.", rows: visualCounts(marketingDrafts.map(draft => draft.status)), kind: "donut" as const },
      { title: "Loaded content tools", note: "Same loaded retained versions, including demo records and revisions.", rows: visualCounts(marketingDrafts.map(draft => draft.toolKey)) }]
    : focus === "service-desk" ? deskVisuals(deskTickets)
    : focus === "technology" ? [{ title: "Portfolio delivery status", note: "All accessible Client/Parent projects, not only the ten-item list.", kind: "donut" as const, rows: projectGroups.map(group => ({ label: group.status.replaceAll("_", " "), value: group._count })) },
      { title: "Portfolio task status", note: "All tasks of those scoped projects. Current status, not an inferred trend.", rows: taskGroups.map(group => ({ label: group.status.replaceAll("_", " "), value: group._count })) }]
    : focus === "client-excellence" ? [managedProvisionVisual(summary.accounts), { title: "Stored Client health", note: "Latest stored snapshots, including labelled demo snapshots; not live monitoring. Missing remains unknown.", kind: "donut" as const, rows: visualCounts(summary.accounts.map(account => account.visibility?.overall ?? "UNKNOWN")) }]
    : focus === "executive" ? [pipelineVisuals(summary.pipeline)[1], { title: "Recorded inventory flags", note: "Current observed flags, not a complete risk register. Other groups retain their total.", rows: topVisualRows(summary.accounts.map(account => ({ label: account.name, value: account.flaggedItems }))) }]
    : pipelineVisuals(summary.pipeline);
  const pipeline = summarisePipeline(summary.pipeline);
  const flagged = summary.accounts.filter((account) => account.flaggedItems > 0).sort((left, right) => right.flaggedItems - left.flaggedItems);
  const flags = flagged.reduce((sum, account) => sum + account.flaggedItems, 0);
  const followups = [...summary.accounts].filter((account) => account.lastActivity).sort((left, right) => (right.lastActivity?.occurredAt ?? "").localeCompare(left.lastActivity?.occurredAt ?? "")).slice(0, 8);
  const groupedClientIds = new Set(parents.flatMap((parent) => parent.clients.map((client) => client.id)));
  const ungroupedClients = summary.accounts.filter((account) => !groupedClientIds.has(account.id));
  const focusTitle = focus === "executive" ? "Executive overview and priorities"
    : focus === "technology" ? "Technology risks and projects"
    : focus === "client-excellence" ? "Client health and follow-ups"
    : focus === "service-desk" ? "Operational work"
    : focus === "commercial" ? "Opportunities and accounts" : "Choose your personal workspace";
  const metrics = focus === "service-desk"
    ? [{ label: "Recorded team actions", value: actionCount }, { label: "Open project tasks", value: taskCount }, { label: "Open projects", value: projectCount }]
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
      <p className="text-xs text-muted-foreground">Visuals use all accessible Clients and scoped Parent projects, not only the short lists below. {scope.clientIds.includes("align-iq-master-test") ? "MASTER TEST synthetic records are included." : ""} No live-provider or realised-benefit trend is inferred.</p>
      <DashboardVisuals charts={charts} />

      {focus === "executive" || focus === "technology" ? <Section title={focus === "executive" ? "Portfolio priorities: recorded inventory flags" : "Technology focus: recorded inventory flags"} description="Existing inventory flags, not newly inferred risks or automated recommendations. Open a Client to inspect the evidence.">
        {flagged.length ? <div className="space-y-2">{flagged.slice(0, 8).map((account) => <Link className="flex justify-between gap-4 rounded-xl border p-3 text-sm hover:border-brand-cyan" key={account.id} href={`/clients/${account.id}`}><span>{account.name}</span><Pill tone="warning">{account.flaggedItems} flags</Pill></Link>)}</div> : <EmptyState>No recorded inventory flags in the visible accounts.</EmptyState>}
      </Section> : null}

      {focus === "technology" || focus === "executive" ? <Section title="Open projects" description={`Latest 10 of ${projectCount} open Parent / Client projects. Ownership and priority are recorded values.`} actions={<Link className="text-sm underline" href="/home">Portfolio overview</Link>}>
        {projects.length ? <div className="space-y-3">{projects.map((project) => <div key={project.id} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{project.name}</p><p className="mt-1 text-xs text-muted-foreground">{project.parentAccount?.name ?? project.client?.name ?? "Scope not recorded"} · {project.priority} · {project.status} · Owner: {project.owner ?? "Not recorded"}</p></div>)}</div> : <EmptyState>No open projects recorded.</EmptyState>}
      </Section> : null}

      {focus === "client-excellence" ? <Section title="Client health and recent follow-ups" description="Stored service snapshots and recorded activity, not a live monitoring feed. Demo snapshots are explicitly marked.">
        <div className="grid gap-3 md:grid-cols-2">{summary.accounts.map((account) => {
          const health = HEALTH_STATUS.list.find((entry) => entry.value === account.visibility?.overall);
          return <Link key={account.id} href={`/clients/${account.id}`} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{account.name}</p><div className="mt-2 flex gap-2"><Pill tone={health?.tone ?? "neutral"}>{health?.label ?? "No data"}</Pill>{account.visibility?.hasDemoData ? <Pill tone="warning">Demo snapshot</Pill> : null}</div></Link>;
        })}</div>
        <div className="mt-5 space-y-2">{followups.length ? followups.map((account) => <p key={account.id} className="text-sm"><span className="font-semibold">{account.name}:</span> {account.lastActivity?.subject} <span className="text-xs text-muted-foreground">({formatDate(account.lastActivity?.occurredAt)})</span></p>) : <EmptyState>No recorded client follow-up activity.</EmptyState>}</div>
      </Section> : null}

      {focus === "commercial" ? <Section title="Recorded client-linked opportunities" description={`Open pipeline: ${pipeline.openCount}. Weighted annualised value: ${money.format(pipeline.weighted)}. Existing priced tasks / project values only; Parent-only projects remain in Portfolio overview.`} actions={<Link href="/pipeline" className="text-sm underline">Open pipeline</Link>}>
        {summary.pipeline.some((row) => OPEN_STAGES.includes(row.stage)) ? <div className="space-y-3">{summary.pipeline.filter((row) => OPEN_STAGES.includes(row.stage)).slice(0, 10).map((row) => <Link key={row.id} className="block rounded-xl border p-3 text-sm" href={`/clients/${row.clientId}/pipeline`}><p className="font-semibold">{row.name}</p><p className="mt-1 text-xs text-muted-foreground">{row.clientName} · {row.stage} · Owner: {row.owner ?? "Not recorded"}</p></Link>)}</div> : <EmptyState>No open client-linked opportunities recorded. Lead Finder remains available for prospect research.</EmptyState>}
      </Section> : null}

      <Section title={focus === "service-desk" ? "Operational next actions" : "Next actions: recorded team tasks"} description={`Showing up to 10 of ${actionCount} open activity tasks across all visible Clients. No actions or alerts are invented; ownership is shown where recorded.`}>
        {actions.length ? <div className="space-y-3">{actions.map((action) => <Link href={`/clients/${action.clientId}`} className="block rounded-xl border p-3 text-sm" key={action.id}><p className="font-semibold">{action.subject}</p><p className="mt-1 text-xs text-muted-foreground">{action.client.name} · Owner: {action.owner ?? "Not recorded"} · Due: {formatDate(action.dueAt) || "Not recorded"}</p></Link>)}</div> : <EmptyState>No open activity tasks recorded. Add a task on an existing Client record; automated next-best actions are not connected.</EmptyState>}
      </Section>

      {focus === "service-desk" ? <Section title="Recorded project work" description={`Showing up to 10 of ${taskCount} unfinished project tasks. This is app-recorded work, not a connected HaloPSA / service-desk ticket feed.`}>
        {tasks.length ? <div className="space-y-3">{tasks.map((task) => <div key={task.id} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{task.title}</p><p className="mt-1 text-xs text-muted-foreground">{task.project.name} · {task.status} · Assignee: {task.assignee ?? "Not recorded"} · Due: {formatDate(task.dueDate) || "Not recorded"}</p></div>)}</div> : <EmptyState>No unfinished project tasks recorded. Live ticket connections remain deferred.</EmptyState>}
      </Section> : null}

      <Section title="All accounts" description="Everyone sees the same accounts for now. Single-site Parents use their existing operational record; no customer data is changed.">
        {parents.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{parents.map((parent) => (
          <div key={parent.id} className="rounded-xl border p-4">
            <h3 className="font-bold">{parent.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{parent.isMultiSite ? `${parent.clients.filter((client) => !client.isParentRecord).length} Clients` : "Single-site Parent"}</p>
            <div className="mt-3 space-y-2">{parent.clients.filter((client) => !parent.isMultiSite || !client.isParentRecord).map((client) => <Link key={client.id} className="block text-sm font-semibold text-brand-purple hover:underline" href={`/clients/${client.id}`}>{parent.isMultiSite ? client.name : "Open Parent workspace"}</Link>)}</div>
          </div>
        ))}</div> : <EmptyState>No Parent accounts recorded. Existing Clients remain available below.</EmptyState>}
        {ungroupedClients.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{ungroupedClients.map((account) => <Link key={account.id} href={`/clients/${account.id}`} className="rounded-xl border p-4 text-sm font-semibold">{account.name}<span className="mt-1 block text-xs font-normal text-muted-foreground">Client - no Parent recorded</span></Link>)}</div> : null}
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
