import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CalendarRange, ClipboardCheck, FileText, Layers, Mail, MapPin, Phone, ShieldCheck, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getPlatformScope } from "@/lib/platform-scope";
import { getAccountSummaries } from "@/lib/accounts";
import { getCurrentClient } from "@/lib/current-client";
import { dealValue } from "@/lib/pipeline";
import { HEALTH_STATUS, OPEN_STAGES, PIPELINE_STAGE } from "@/lib/platform-constants";
import { VENDOR_ORDER, vendorLabel } from "@/lib/integrations/registry";
import { SelectClient } from "@/components/platform/select-client";
import { ActivityPanel, ContactsPanel, GoLink, LicencesPanel, ServiceBlock } from "@/components/platform/client-panels";
import { DemoBadge, EmptyState, Pill, Section, formatDate, money } from "@/components/platform/ui";

export default async function ClientOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const scope = await getPlatformScope();
  if (!scope.clientIds.includes(id)) notFound();

  const [client, current, { accounts, pipeline }, contacts, licences, activities] = await Promise.all([
    prisma.client.findUnique({ where: { id }, include: { parentAccount: { select: { name: true } }, accountManager: { select: { name: true } } } }),
    getCurrentClient(),
    getAccountSummaries([id]),
    prisma.contact.findMany({ where: { clientId: id }, orderBy: [{ isPrimary: "desc" }, { lastName: "asc" }] }),
    prisma.clientLicence.findMany({ where: { clientId: id }, orderBy: [{ platform: "asc" }, { licenceType: "asc" }] }),
    prisma.activity.findMany({ where: { clientId: id }, include: { contact: { select: { firstName: true, lastName: true } } }, orderBy: { occurredAt: "desc" }, take: 25 }),
  ]);
  if (!client) notFound();
  const account = accounts[0];
  const health = account.visibility?.overall ?? "UNKNOWN";
  const open = pipeline.filter((p) => OPEN_STAGES.includes(p.stage)).sort((a, b) => OPEN_STAGES.indexOf(b.stage) - OPEN_STAGES.indexOf(a.stage) || (dealValue(b) ?? 0) - (dealValue(a) ?? 0));
  const serviceStates = account.services;

  const kpis = [
    { label: "Open pipeline (year one)", value: money.format(account.pipeline.openValue), sub: `${account.pipeline.openCount} opportunities · ${account.pipeline.unknownCount} unknown excluded`, color: "text-brand-cyan" },
    { label: "Weighted", value: money.format(account.pipeline.weighted), sub: `${money.format(account.pipeline.wonValue)} won`, color: "text-white" },
    { label: "Assessment flags", value: String(account.flaggedItems), sub: "inventory items", color: "text-brand-pink" },
    { label: "Service gaps", value: String(account.coverage.gaps.length), sub: "not with Unleashed", color: "text-amber-300" },
    { label: "Service health", value: HEALTH_STATUS.label(health), sub: account.visibility?.overallScore != null ? `score ${account.visibility.overallScore}` : "no data", color: health === "CRITICAL" ? "text-brand-pink" : health === "WARNING" ? "text-amber-300" : "text-emerald-300" },
  ];

  const modules = [
    { href: "/core-asset-inventory", title: "Client Inventory", text: `${account.flaggedItems} flagged items across compute, servers, network, cyber and software`, icon: ClipboardCheck, bar: "bg-brand-cyan" },
    { href: "/assessments/copilot-adoption", title: "CTO Workshops", text: `${account.coverage.ctoDone} of ${account.coverage.ctoTotal} complete`, icon: Layers, bar: "bg-brand-cyan" },
    { href: "/best-practice-cyber-compliance", title: "CISO Workshops", text: `${account.coverage.cisoDone} of ${account.coverage.cisoTotal} complete`, icon: ShieldCheck, bar: "bg-brand-purple" },
    { href: "/product-consolidation", title: "Product Consolidation", text: "Place cyber controls into Microsoft or Acronis", icon: Building2, bar: "bg-brand-pink" },
    { href: "/roadmap", title: "Strategic Planning", text: "Flagged items, projects and roadmap", icon: CalendarRange, bar: "bg-navy" },
    { href: "/reports", title: "Reports", text: "Client reports from the Report Centre", icon: FileText, bar: "bg-navy" },
  ];

  return (
    <div className="space-y-6">
      <SelectClient clientId={id} isCurrent={current?.id === id} />

      <div id="client-details" className="relative overflow-hidden rounded-3xl bg-navy text-white shadow-[0_24px_60px_-40px_rgba(7,26,63,0.9)]">
        <div className="pointer-events-none absolute -right-20 -bottom-28 size-72 rounded-full bg-brand-purple" aria-hidden />
        <div className="pointer-events-none absolute right-40 -top-8 size-16 rounded-full bg-brand-pink" aria-hidden />
        <div className="relative p-6 lg:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-black uppercase tracking-[0.24em] text-brand-cyan">
                Client{client.parentAccount ? ` · ${client.parentAccount.name}` : ""}
              </p>
              <h1 className="mt-2 text-white">{client.name}</h1>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/75">
                {client.address ? <span className="inline-flex items-center gap-1.5"><MapPin className="size-4 text-brand-cyan" />{client.address}</span> : null}
                {client.userCount ? <span className="inline-flex items-center gap-1.5"><Users className="size-4 text-brand-cyan" />{client.userCount} users</span> : null}
                {client.contactPhone ? <span className="inline-flex items-center gap-1.5"><Phone className="size-4 text-brand-cyan" />{client.contactPhone}</span> : null}
                {client.contactEmail ? <span className="inline-flex items-center gap-1.5"><Mail className="size-4 text-brand-cyan" />{client.contactEmail}</span> : null}
              </div>
              <p className="mt-2 text-xs text-white/55">Account manager: {client.accountManager?.name ?? "unassigned"}</p>
            </div>
            <Link href="/clients/manage" className="relative rounded-full border border-white/25 px-4 py-2 text-xs font-black text-white transition hover:bg-white hover:text-navy">
              Edit details
            </Link>
          </div>
          <div className="relative mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/10 backdrop-blur-sm">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-white/55">{k.label}</p>
                <p className={`mt-1 text-2xl font-black tabular-nums ${k.color}`}>{k.value}</p>
                <p className="text-[11px] text-white/55">{k.sub}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="brand-stripe h-1" />
      </div>

      <div id="current-services">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.22em] text-brand-purple">Current services</p>
            <h2 className="text-xl font-black">What {client.name} has today</h2>
          </div>
          <p className="max-w-sm text-right text-xs text-brand-slate">Presence comes from mapped cyber Installed Yes/No or a manual override. Record Unleashed provision separately; only an explicit No enables a service opportunity.</p>
        </div>
        <div className="grid gap-5 xl:grid-cols-3">
          <ServiceBlock clientId={id} category="FRACTIONAL_CTO" states={serviceStates} />
          <ServiceBlock clientId={id} category="FRACTIONAL_CISO" states={serviceStates} />
          <ServiceBlock clientId={id} category="MANAGED_IT" states={serviceStates} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div id="opportunities" className="space-y-6">
          <Section title="Opportunities" description="Open pipeline for this client, furthest along first." actions={<GoLink href={`/clients/${id}/pipeline`}>Pipeline board</GoLink>}>
            {open.length === 0 ? (
              <EmptyState>No open opportunities. Flag a service gap or generate projects from the inventory.</EmptyState>
            ) : (
              <ul className="-m-4 divide-y">
                {open.slice(0, 8).map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                    <Pill tone={PIPELINE_STAGE.tone(p.stage)} className="w-24 justify-center">{PIPELINE_STAGE.label(p.stage)}</Pill>
                    <Link href={`/projects/${p.id}`} className="min-w-0 flex-1 truncate text-sm font-bold hover:text-brand-purple">{p.name}</Link>
                    <span className="text-xs text-brand-slate">{p.expectedClose ? formatDate(p.expectedClose) : ""}</span>
                    <span className="w-24 text-right text-sm font-black tabular-nums">{dealValue(p) === null ? "Unknown" : money.format(dealValue(p)!)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            title="Service reporting"
            description="Live readings from each platform."
            actions={
              <>
                {account.visibility?.hasDemoData ? <DemoBadge /> : null}
                <GoLink href={`/clients/${id}/service-reporting`}>Full report</GoLink>
              </>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {VENDOR_ORDER.map((v) => {
                const r = account.visibility?.readings[v];
                return (
                  <div key={v} className="rounded-2xl border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-black">{vendorLabel(v)}</p>
                      {r ? <Pill tone={HEALTH_STATUS.tone(r.status)}>{r.score ?? "—"}</Pill> : <Pill>Not connected</Pill>}
                    </div>
                    {r ? <p className="mt-1 text-xs text-brand-slate">{r.headline.join(" · ")}</p> : null}
                  </div>
                );
              })}
            </div>
          </Section>

          <Section title="Activity" description="Calls, meetings, notes and follow-up tasks.">
            <ActivityPanel
              clientId={id}
              contacts={contacts.map((c) => ({ id: c.id, name: `${c.firstName} ${c.lastName}` }))}
              activities={activities.map((a) => ({
                id: a.id,
                type: a.type,
                subject: a.subject,
                body: a.body,
                owner: a.owner,
                occurredAt: a.occurredAt.toISOString(),
                dueAt: a.dueAt?.toISOString() ?? null,
                completed: a.completed,
                contactName: a.contact ? `${a.contact.firstName} ${a.contact.lastName}` : null,
              }))}
            />
          </Section>
        </div>

        <div id="contacts" className="space-y-6">
          <Section title="Contacts">
            <ContactsPanel
              clientId={id}
              contacts={contacts.map((c) => ({
                id: c.id,
                clientId: c.clientId,
                clientName: client.name,
                firstName: c.firstName,
                lastName: c.lastName,
                email: c.email,
                phone: c.phone,
                jobTitle: c.jobTitle,
                isPrimary: c.isPrimary,
                marketingOptIn: c.marketingOptIn,
                notes: c.notes,
              }))}
            />
          </Section>

          <Section title="Licensing" description="Microsoft and Google licences held today.">
            <LicencesPanel
              clientId={id}
              licences={licences.map((l) => ({
                id: l.id,
                platform: l.platform,
                licenceType: l.licenceType,
                quantity: l.quantity,
                monthlyCost: l.monthlyCost,
                renewalDate: l.renewalDate?.toISOString() ?? null,
                notes: l.notes,
              }))}
            />
          </Section>

          <Section title="Jump into">
            <div className="grid gap-2">
              {modules.map((m) => {
                const Icon = m.icon;
                return (
                  <Link key={m.title} href={m.href} className="group relative flex items-center gap-3 overflow-hidden rounded-2xl border p-3 pl-5 transition hover:border-brand-purple/40">
                    <span className={`absolute inset-y-0 left-0 w-1.5 ${m.bar}`} />
                    <Icon className="size-5 shrink-0 text-navy" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-black">{m.title}</p>
                      <p className="truncate text-xs text-brand-slate">{m.text}</p>
                    </div>
                    <span className="text-brand-purple transition group-hover:translate-x-0.5">→</span>
                  </Link>
                );
              })}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
