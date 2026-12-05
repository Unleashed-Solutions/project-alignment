"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, Pencil, Plus, Sparkles, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createServiceGapProject,
  deleteContact,
  deleteLicence,
  logActivity,
  saveClientService,
  saveLicence,
  toggleActivity,
} from "@/app/actions/platform";
import { ContactFormDialog, type ContactRow } from "@/components/platform/contact-form";
import { Field, FormDialog, NativeSelect, TextArea, TextInput, useAction } from "@/components/platform/form-controls";
import { EmptyState, Pill, formatDate, money } from "@/components/platform/ui";
import {
  ACTIVITY_TYPE,
  LICENCE_PLATFORM,
  LICENCE_SUGGESTIONS,
  SERVICES,
  type ServiceCategory,
  serviceStatusOptions,
} from "@/lib/platform-constants";
import { cn } from "@/lib/utils";
import { canCreateServiceGap, type ServiceState } from "@/lib/client-service-state";

// ---------- Services ----------

export type { ServiceState } from "@/lib/client-service-state";

const BLOCK: Record<ServiceCategory, { title: string; eyebrow: string; head: string; ring: string; dot: string }> = {
  FRACTIONAL_CTO: { title: "Fractional CTO", eyebrow: "Technology and AI workshops", head: "bg-brand-cyan text-navy", ring: "border-brand-cyan/50", dot: "bg-brand-cyan" },
  FRACTIONAL_CISO: { title: "Fractional CISO", eyebrow: "Security and risk workshops", head: "bg-brand-purple text-white", ring: "border-brand-purple/40", dot: "bg-brand-purple" },
  MANAGED_IT: { title: "Managed IT services", eyebrow: "What's in place and who provides it", head: "bg-brand-pink text-white", ring: "border-brand-pink/40", dot: "bg-brand-pink" },
};

export function ServiceBlock({ clientId, category, states }: { clientId: string; category: ServiceCategory; states: ServiceState[] }) {
  const b = BLOCK[category];
  const opts = serviceStatusOptions(category);
  const defs = SERVICES.filter((s) => s.category === category);
  const { call, pending } = useAction();
  const done = defs.filter((d) => {
    const st = states.find((s) => s.serviceKey === d.key)?.status;
    return category === "MANAGED_IT" ? states.find((s) => s.serviceKey === d.key)?.providedByUnleashed === true : st === "COMPLETE";
  }).length;

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-3xl border-2 bg-white", b.ring)}>
      <div className={cn("px-5 py-4", b.head)}>
        <p className="text-[10px] font-black uppercase tracking-[0.22em] opacity-80">{b.eyebrow}</p>
        <div className="mt-1 flex items-end justify-between gap-2">
          <h3 className="text-xl font-black">{b.title}</h3>
          <p className="text-sm font-black">
            {done}/{defs.length}
            <span className="ml-1 text-xs font-bold opacity-80">{category === "MANAGED_IT" ? "with us" : "complete"}</span>
          </p>
        </div>
      </div>
      <ul className="divide-y">
        {defs.map((d) => {
          const st = states.find((s) => s.serviceKey === d.key);
          const status = st?.status ?? (category === "MANAGED_IT" ? "UNKNOWN" : "NONE");
          const isGap = category === "MANAGED_IT" && !!st && canCreateServiceGap(st);
          return (
            <li key={d.key} className="flex items-center gap-3 px-4 py-2.5">
              <span className={cn("size-2 shrink-0 rounded-full", status === "NONE" ? "bg-border" : b.dot)} />
              <div className="min-w-0 flex-1">
                {d.href ? (
                  <Link href={d.href} className="block text-sm leading-tight font-bold hover:text-brand-purple">{d.label}</Link>
                ) : (
                  <p className="text-sm leading-tight font-bold">{d.label}</p>
                )}
                {category === "MANAGED_IT" && (st?.vendor || st?.product) ? (
                  <p className="truncate text-xs text-brand-slate">{[st.vendor, st.product].filter(Boolean).join(" · ")}</p>
                ) : null}
                {d.includes ? <p className="truncate text-[11px] text-brand-slate">{d.includes.map((i) => i.label).join(" · ")}</p> : null}
                {st?.provenance ? <p className="mt-1 text-[11px] text-brand-slate">{st.provenance}</p> : null}
              </div>
              <div className="grid shrink-0 gap-1 text-right">
                <Pill tone={opts.tone(status)}>{category === "MANAGED_IT" ? "Has service: " : ""}{opts.label(status)}</Pill>
                {category === "MANAGED_IT" ? <span className="text-[11px] text-brand-slate">Unleashed: {st?.providedByUnleashed == null ? "\u2014" : st.providedByUnleashed ? "Yes" : "No"}</span> : null}
              </div>
              {isGap ? (
                <Button size="icon-xs" variant="ghost" title="Create opportunity" aria-label="Create opportunity" disabled={pending} onClick={() => call(() => createServiceGapProject(clientId, d.key), `Opportunity flagged: ${d.label}`)}>
                  <Sparkles className="text-brand-purple" />
                </Button>
              ) : null}
              <FormDialog
                title={d.label}
                action={saveClientService}
                trigger={<Button size="icon-xs" variant="ghost" aria-label={`Edit ${d.label}`}><Pencil /></Button>}
              >
                <input type="hidden" name="clientId" value={clientId} />
                <input type="hidden" name="serviceKey" value={d.key} />
                {category === "MANAGED_IT" ? <>
                  <Field label="Client has service (presence)">
                    <NativeSelect name="presence" defaultValue={st?.presenceOverride == null ? "AUDIT" : st.presenceOverride ? "YES" : "NO"} options={[
                      { value: "AUDIT", label: "Use mapped Cyber Controls Installed Yes/No" },
                      { value: "YES", label: "Yes (manual override)" }, { value: "NO", label: "No (manual override)" },
                    ]} />
                  </Field>
                  <Field label="Provided by Unleashed">
                    <NativeSelect name="providedByUnleashed" defaultValue={st?.providedByUnleashed == null ? "" : st.providedByUnleashed ? "YES" : "NO"} options={[
                      { value: "", label: "\u2014" }, { value: "YES", label: "Yes" }, { value: "NO", label: "No" },
                    ]} />
                  </Field>
                </> : <Field label="Status">
                  <NativeSelect name="status" defaultValue={st?.manualStatus ?? (d.key === "cto-foundations" ? "AUDIT" : status)} options={[
                    ...(d.key === "cto-foundations" ? [{ value: "AUDIT", label: "Use questionnaire completeness" }] : []), ...opts.list,
                  ]} />
                </Field>}
                {category === "MANAGED_IT" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Vendor / provider"><TextInput name="vendor" defaultValue={st?.vendor ?? ""} placeholder="e.g. Sophos, Datto, in-house" /></Field>
                    <Field label="Product"><TextInput name="product" defaultValue={st?.product ?? ""} /></Field>
                  </div>
                ) : null}
                <Field label={category === "MANAGED_IT" ? "Contract renewal" : "Completed / due"}>
                  <TextInput name="renewalDate" type="date" defaultValue={st?.renewalDate?.slice(0, 10) ?? ""} />
                </Field>
                <Field label="Notes"><TextArea name="notes" defaultValue={st?.notes ?? ""} /></Field>
              </FormDialog>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- Licensing ----------

export type LicenceRow = { id: string; platform: string; licenceType: string; quantity: number; monthlyCost: number | null; renewalDate: string | null; notes: string | null };

function LicenceDialog({ clientId, licence, trigger }: { clientId: string; licence?: LicenceRow; trigger: React.ReactElement }) {
  const [platform, setPlatform] = React.useState(licence?.platform ?? "MICROSOFT");
  return (
    <FormDialog title={licence ? "Edit licence" : "Add licence"} action={saveLicence} trigger={trigger}>
      <input type="hidden" name="clientId" value={clientId} />
      {licence ? <input type="hidden" name="id" value={licence.id} /> : null}
      <Field label="Platform">
        <NativeSelect name="platform" value={platform} onChange={(e) => setPlatform(e.target.value)} options={LICENCE_PLATFORM.list} />
      </Field>
      <Field label="Licence type">
        <TextInput name="licenceType" required list={`licence-types-${platform}`} defaultValue={licence?.licenceType ?? ""} placeholder="Start typing or pick a suggestion" />
        <datalist id={`licence-types-${platform}`}>
          {(LICENCE_SUGGESTIONS[platform] ?? []).map((t) => <option key={t} value={t} />)}
        </datalist>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Seats"><TextInput name="quantity" type="number" min={0} defaultValue={licence?.quantity ?? 1} /></Field>
        <Field label="£ per seat / month"><TextInput name="monthlyCost" inputMode="decimal" defaultValue={licence?.monthlyCost ?? ""} /></Field>
        <Field label="Renewal"><TextInput name="renewalDate" type="date" defaultValue={licence?.renewalDate?.slice(0, 10) ?? ""} /></Field>
      </div>
      <Field label="Notes"><TextArea name="notes" defaultValue={licence?.notes ?? ""} /></Field>
    </FormDialog>
  );
}

export function LicencesPanel({ clientId, licences }: { clientId: string; licences: LicenceRow[] }) {
  const { call, pending } = useAction();
  const monthly = licences.reduce((s, l) => s + (l.monthlyCost ?? 0) * l.quantity, 0);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-xs text-brand-slate">
          {licences.reduce((s, l) => s + l.quantity, 0)} seats{monthly ? ` · ${money.format(monthly)}/mo` : ""}
        </p>
        <LicenceDialog clientId={clientId} trigger={<Button size="sm" variant="outline"><Plus className="size-3.5" /> Add licence</Button>} />
      </div>
      {licences.length === 0 ? (
        <EmptyState>No licences recorded yet.</EmptyState>
      ) : (
        <ul className="divide-y rounded-2xl border">
          {licences.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
              <Pill tone={LICENCE_PLATFORM.tone(l.platform)}>{LICENCE_PLATFORM.label(l.platform)}</Pill>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{l.licenceType}</p>
                <p className="text-xs text-brand-slate">Renews {formatDate(l.renewalDate)}{l.monthlyCost ? ` · ${money.format(l.monthlyCost)}/seat` : ""}</p>
              </div>
              <span className="text-lg font-black tabular-nums">{l.quantity}</span>
              <LicenceDialog clientId={clientId} licence={l} trigger={<Button size="icon-xs" variant="ghost" aria-label="Edit"><Pencil /></Button>} />
              <Button size="icon-xs" variant="ghost" aria-label="Delete" disabled={pending} onClick={() => call(() => deleteLicence(l.id), "Licence removed")}><Trash2 /></Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Contacts ----------

export function ContactsPanel({ clientId, contacts }: { clientId: string; contacts: ContactRow[] }) {
  const { call, pending } = useAction();
  return (
    <div>
      <div className="mb-3 flex justify-end">
        <ContactFormDialog clients={[]} fixedClientId={clientId} trigger={<Button size="sm" variant="outline"><UserPlus className="size-3.5" /> Add contact</Button>} />
      </div>
      {contacts.length === 0 ? (
        <EmptyState>No contacts yet.</EmptyState>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {contacts.map((c) => (
            <li key={c.id} className="group relative rounded-2xl border p-3">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy text-xs font-black text-white">
                  {c.firstName[0]}{c.lastName[0]}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-black">{c.firstName} {c.lastName}</p>
                  <p className="truncate text-xs text-brand-slate">{c.jobTitle ?? "—"}</p>
                  {c.email ? <a href={`mailto:${c.email}`} className="block truncate text-xs text-brand-purple hover:underline">{c.email}</a> : null}
                  {c.phone ? <p className="text-xs text-brand-slate">{c.phone}</p> : null}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {c.isPrimary ? <Pill tone="info">Primary</Pill> : null}
                {c.marketingOptIn ? <Pill tone="good">Opted in</Pill> : null}
              </div>
              <div className="absolute top-2 right-2 flex opacity-0 transition group-hover:opacity-100">
                <ContactFormDialog clients={[]} fixedClientId={clientId} contact={c} trigger={<Button size="icon-xs" variant="ghost" aria-label="Edit"><Pencil /></Button>} />
                <Button size="icon-xs" variant="ghost" aria-label="Delete" disabled={pending} onClick={() => { if (window.confirm(`Delete ${c.firstName} ${c.lastName}?`)) call(() => deleteContact(c.id), "Contact deleted"); }}><Trash2 /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- Activity ----------

export type ActivityRow = { id: string; type: string; subject: string; body: string | null; owner: string | null; occurredAt: string; dueAt: string | null; completed: boolean; contactName: string | null };

export function ActivityPanel({ clientId, activities, contacts }: { clientId: string; activities: ActivityRow[]; contacts: { id: string; name: string }[] }) {
  const { call, pending } = useAction();
  const form = React.useRef<HTMLFormElement>(null);
  return (
    <div className="space-y-4">
      <form
        ref={form}
        className="grid gap-2 rounded-2xl bg-ice p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          if (await call(() => logActivity(fd), "Logged")) form.current?.reset();
        }}
      >
        <input type="hidden" name="clientId" value={clientId} />
        <div className="grid gap-2 sm:grid-cols-[130px_1fr]">
          <NativeSelect name="type" defaultValue="NOTE" options={ACTIVITY_TYPE.list} className="bg-white" />
          <TextInput name="subject" required placeholder="What happened, or what needs doing?" className="bg-white" />
        </div>
        <TextArea name="body" rows={2} placeholder="Details (optional)" className="bg-white" />
        <div className="grid gap-2 sm:grid-cols-[1fr_160px_auto]">
          <NativeSelect name="contactId" placeholder="No contact" options={contacts.map((c) => ({ value: c.id, label: c.name }))} className="bg-white" />
          <TextInput name="dueAt" type="date" title="Due date (for tasks)" className="bg-white" />
          <Button type="submit" disabled={pending}>Log</Button>
        </div>
      </form>
      {activities.length === 0 ? (
        <EmptyState>No activity yet.</EmptyState>
      ) : (
        <ol className="relative space-y-3 border-l-2 border-border pl-5">
          {activities.map((a) => (
            <li key={a.id} className="relative">
              <span className={cn("absolute top-1 -left-[27px] flex size-4 items-center justify-center rounded-full border-2 border-white", a.type === "TASK" ? (a.completed ? "bg-emerald-500" : "bg-amber-500") : "bg-brand-purple")} />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={cn("text-sm font-bold", a.completed && "text-brand-slate line-through")}>{a.subject}</p>
                  <p className="text-xs text-brand-slate">
                    {ACTIVITY_TYPE.label(a.type)} · {formatDate(a.occurredAt)}{a.owner ? ` · ${a.owner}` : ""}{a.contactName ? ` · with ${a.contactName}` : ""}
                    {a.dueAt ? ` · due ${formatDate(a.dueAt)}` : ""}
                  </p>
                  {a.body ? <p className="mt-1 text-sm text-navy/80">{a.body}</p> : null}
                </div>
                {a.type === "TASK" ? (
                  <Button size="icon-xs" variant="ghost" aria-label="Toggle done" disabled={pending} onClick={() => call(() => toggleActivity(a.id))}>
                    <Check className={a.completed ? "text-emerald-600" : ""} />
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function GoLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs font-black text-brand-purple hover:underline">
      {children} <ArrowRight className="size-3.5" />
    </Link>
  );
}
