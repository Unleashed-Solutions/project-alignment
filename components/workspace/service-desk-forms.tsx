"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Section } from "@/components/platform/ui";
import { PRIORITIES, SUPPORT_LINES, ticketRoute, ticketRouteLabel, type TicketView } from "@/lib/service-desk";
import { postWorkflow, workflowSavedRecord } from "@/components/workspace/workflow-request";
import { COMMUNICATION_TEMPLATES, communicationTemplate, type CommunicationTemplate } from "@/lib/service-communications";

type Options = {
  clients: { id: string; name: string }[];
  people: { key: string; name: string; title: string }[];
  problems: { id: string; clientId: string; title: string }[];
  routing: Partial<Record<"FIRST" | "SECOND" | "THIRD", string>>;
  helpline: string;
};
const selectClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export function CreateTicket({ options, initialClientId = "" }: { options: Options; initialClientId?: string }) {
  const router = useRouter();
  const [clientId, setClient] = useState(options.clients.some((c) => c.id === initialClientId) ? initialClientId : "");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [contactName, setName] = useState("");
  const [contactEmail, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return <Section title="Create manual ticket" description="Email intake is pending. This form creates an internal ticket, not an incoming email.">
    <form className="space-y-3" onSubmit={async (event) => {
      event.preventDefault(); setPending(true); setError("");
      try { const result = await postWorkflow("/api/service-desk", { action: "create", clientId, subject, description, contactName, contactEmail, kind: "INCIDENT" }); router.push(`/service-desk/${workflowSavedRecord(result.ticket).id}`); }
      catch (failure) { setError(failure instanceof Error ? failure.message : "Ticket creation failed."); }
      finally { setPending(false); }
    }}>
      <label className="block text-sm">Client<select aria-label="Ticket Client" className={selectClass} required value={clientId} onChange={(e) => setClient(e.target.value)}><option value="">Select Client</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="block text-sm">Subject<Input required maxLength={200} value={subject} onChange={(e) => setSubject(e.target.value)} /></label>
      <label className="block text-sm">Description<Textarea required maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Contact name (optional)<Input maxLength={200} value={contactName} onChange={(e) => setName(e.target.value)} /></label><label className="text-sm">Contact email (optional; no sending)<Input type="email" maxLength={254} value={contactEmail} onChange={(e) => setEmail(e.target.value)} /></label></div>
      <p className="text-sm text-muted-foreground">Created in New / unrouted. Assign 1st, 2nd, 3rd line or Change afterward; routing is separate from priority and engineer.</p>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create ticket"}</Button>
    </form>
  </Section>;
}
export function TicketActions({ ticket, options }: { ticket: TicketView; options: Options }) {
  const router = useRouter();
  const [revision, setRevision] = useState(ticket.revision);
  const [priority, setPriority] = useState(ticket.priority ?? "");
  const [engineerKey, setEngineer] = useState(ticket.engineerKey ?? "");
  const [route, setRoute] = useState(ticketRoute(ticket));
  const [problemId, setProblem] = useState(ticket.problemId ?? "");
  const [status, setStatus] = useState("IN_PROGRESS");
  const [type, setType] = useState("INTERNAL_NOTE");
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [summary, setSummary] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [template, setTemplate] = useState<CommunicationTemplate>("receipt");
  const [messageDraft, setMessageDraft] = useState("");
  const [confirmedContact, setConfirmedContact] = useState(false);
  async function save(payload: Record<string, unknown>, communication = false) {
    setPending(true); setError(""); setFeedback("");
    try {
      const result = await postWorkflow("/api/service-desk", { ...payload, id: ticket.id, revision });
      setRevision(workflowSavedRecord(result.ticket).revision);
      if (communication) setText("");
      setFeedback(communication ? "Communication / note recorded. No email was sent by the app." : "Ticket changes saved.");
      router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Ticket update failed."); }
    finally { setPending(false); }
  }
  return <div className="space-y-5">
    {error && <div role="alert" className="rounded-xl border border-red-400 p-3 text-sm">{error} <Button type="button" variant="outline" onClick={() => { if (window.confirm("Reload the latest ticket and discard unsaved fields on this page?")) window.location.reload(); }}>Reload latest</Button></div>}
    {feedback && <p role="status" className="text-sm">{feedback}</p>}
    <Section title="Route ticket" description="New tickets are unrouted. Explicitly choose a support line or Change; Change is not ordinary line work. Routing preserves priority, engineer, first triage, response and breach history.">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save({ action: "update", kind: route === "CHANGE" ? "CHANGE" : "INCIDENT", supportLine: SUPPORT_LINES.some((line) => line === route) ? route : null }); }}>
        <label className="block text-sm">Routing<select aria-label="Ticket routing" className={selectClass} value={route} onChange={(e) => setRoute(e.target.value)}>{["NEW", ...SUPPORT_LINES, "CHANGE"].map((r) => <option key={r} value={r}>{ticketRouteLabel(r)}</option>)}</select></label>
        <Button type="submit" disabled={pending}>Save routing</Button>
      </form>
    </Section>
    <Section title="Triage / engineer" description="First triage starts the clocks once. Reprioritisation retains start and breach history. Human response freezes response only; internal resolution continues until Close.">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save({ action: "update", ...(priority ? { priority } : {}), engineerKey: engineerKey || null }); }}>
        <label className="block text-sm">Priority<select aria-label="Ticket priority" className={selectClass} value={priority} onChange={(e) => setPriority(e.target.value)}><option value="" disabled={!!ticket.triagedAt}>Untriaged</option>{PRIORITIES.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className="block text-sm">Engineer (display assignment, not authentication)<select className={selectClass} value={engineerKey} onChange={(e) => setEngineer(e.target.value)}><option value="">Unassigned</option>{options.people.map((p) => <option key={p.key} value={p.key}>{p.name} — {p.title}</option>)}</select></label>
        {SUPPORT_LINES.some(line => line === route) && options.routing[route as typeof SUPPORT_LINES[number]] && <Button type="button" variant="outline" onClick={() => {
          const key = options.routing[route as typeof SUPPORT_LINES[number]];
          const person = options.people.find(p => p.key === key);
          if (person && window.confirm(`Suggest ${person.name} for ${ticketRouteLabel(route)}? This only changes the unsaved engineer selection; click Save to assign.`)) setEngineer(person.key);
        }}>Use configured line engineer suggestion</Button>}
        <Button type="submit" disabled={pending}>Save triage / assignment</Button>
      </form>
    </Section>
    <Section title="Customer message templates - drafts only" description="Receipt, triage and assignment notices do not count as the first human diagnostic response. Applying, editing or copying a draft sends nothing and changes no SLA.">
      <select aria-label="Customer message template" className={selectClass} value={template} onChange={e => setTemplate(e.target.value as CommunicationTemplate)}>{COMMUNICATION_TEMPLATES.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select>
      <Button type="button" variant="outline" className="my-3" onClick={() => { if (!messageDraft || window.confirm("Replace the current message draft with this template? Existing ticket history is preserved.")) setMessageDraft(communicationTemplate(template, ticket, options.helpline, summary)); }}>Apply template to editable preview</Button>
      <label className="block text-sm">Editable customer message<Textarea aria-label="Customer message draft" value={messageDraft} onChange={e => setMessageDraft(e.target.value)} maxLength={10000} /></label>
      <p className="my-2 text-sm">Mailbox connection pending - no automatic sending or receipt. Helpline: {options.helpline || "Not configured"}. Internal resolution targets are never promised in these messages.</p>
      <Button type="button" variant="outline" disabled={!messageDraft} onClick={async () => { try { await navigator.clipboard.writeText(messageDraft); setFeedback("Draft copied only. No email sent and no SLA stopped."); } catch { setError("Copy failed. Select the editable text and copy manually."); } }}>Copy draft only</Button>
      <Button type="button" variant="outline" className="ml-2" disabled={!messageDraft} onClick={() => { if (!text || window.confirm("Replace the unsaved communication text with this draft?")) { setText(messageDraft); setType("INTERNAL_NOTE"); setConfirmedContact(false); } }}>Use as unsaved communication text</Button>
    </Section>
    <Section title="Human customer communication / internal note" description="Record actual human contact with the Client. Only Customer communication stops first-response SLA. Internal notes and status changes do not; there is no email sending connection.">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (type === "CUSTOMER_COMMUNICATION" && !confirmedContact) { setError("Confirm that actual human diagnostic contact took place outside this app before recording it."); return; } void save({ action: "communicate", type, text }, true); }}>
        <label className="block text-sm">Event type<select aria-label="Communication type" className={selectClass} value={type} onChange={(e) => setType(e.target.value)}><option value="INTERNAL_NOTE">Internal note — does not stop SLA</option><option value="CUSTOMER_COMMUNICATION">Customer communication — actual human contact</option></select></label>
        <label className="block text-sm">Communication / note<Textarea aria-label="Communication text" required maxLength={10000} value={text} onChange={(e) => setText(e.target.value)} /></label>
        {type === "CUSTOMER_COMMUNICATION" && <label className="flex gap-2 text-sm"><input type="checkbox" checked={confirmedContact} onChange={e => setConfirmedContact(e.target.checked)} />Actual human diagnostic contact took place; this is not just a prepared/automatic acknowledgement.</label>}
        <Button type="submit" disabled={pending}>Record communication / note</Button>
      </form>
    </Section>
    <Section title="Lifecycle / close / reopen" description="Waiting Client info continues internal resolution. Close freezes it; reopen resumes accumulated business time, excluding Closed intervals and retaining breaches. First response never restarts. Closing prepares an unsent thanks message, not a sent email.">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save({ action: "update", status, resolutionSummary: summary, reopenReason }); }}><select aria-label="Ticket next status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="IN_PROGRESS">{ticket.status === "CLOSED" ? "Reopen - resume previous resolution clock" : "In progress"}</option><option value="WAITING_CLIENT_INFO">Waiting Client info - clock continues</option>{ticket.status !== "CLOSED" && <option value="CLOSED">Close - freeze internal resolution</option>}</select>
        {status === "CLOSED" && <label className="block text-sm">Actual resolution summary<Textarea required value={summary} onChange={e => setSummary(e.target.value)} maxLength={4000} /></label>}
        {ticket.status === "CLOSED" && <label className="block text-sm">Reason for reopening<Textarea required value={reopenReason} onChange={e => setReopenReason(e.target.value)} maxLength={2000} /></label>}
        <Button type="submit" disabled={pending}>{ticket.status === "CLOSED" ? "Reopen ticket - preserve clocks" : status === "CLOSED" ? "Close ticket / prepare unsent thanks message" : "Save status"}</Button>
      </form>
    </Section>
    <Section title="Problem reference" description="Grouping retains every individual ticket, Client, history and SLA. Problems are scoped to one Client.">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void save({ action: "update", problemId: problemId || null }); }}><select aria-label="Ticket Problem" className={selectClass} value={problemId} onChange={(e) => setProblem(e.target.value)}><option value="">No Problem</option>{options.problems.filter((p) => p.clientId === ticket.clientId).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select><Button type="submit" disabled={pending}>Save Problem reference</Button></form>
    </Section>
  </div>;
}
export function CreateProblem({ options, tickets }: { options: Options; tickets: TicketView[] }) {
  const router = useRouter();
  const [clientId, setClient] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return <Section title="Group tickets as a Problem" description="Select at least two tickets from the same Client. No tickets are merged, deleted, re-triaged or re-timed.">
    <form className="space-y-3" onSubmit={async (e) => {
      e.preventDefault(); setPending(true); setError("");
      try { await postWorkflow("/api/service-desk", { action: "problem", clientId, title, description, ticketIds: selected }); setTitle(""); setDescription(""); setSelected([]); router.refresh(); }
      catch (failure) { setError(failure instanceof Error ? failure.message : "Problem grouping failed."); }
      finally { setPending(false); }
    }}>
      <select aria-label="Problem Client" required className={selectClass} value={clientId} onChange={(e) => { setClient(e.target.value); setSelected([]); }}><option value="">Select Client</option>{options.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <label className="block text-sm">Problem title<Input required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="block text-sm">Description<Textarea required maxLength={10000} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <div className="space-y-2">{tickets.filter((t) => t.clientId === clientId).map((t) => <label key={t.id} className="flex gap-2 text-sm"><input type="checkbox" checked={selected.includes(t.id)} onChange={(e) => setSelected((ids) => e.target.checked ? [...ids, t.id] : ids.filter((id) => id !== t.id))} />{t.subject} · {t.priority ?? "Untriaged"} · {t.status}</label>)}</div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}<Button type="submit" disabled={pending}>Create Problem / group tickets</Button>
    </form>
  </Section>;
}
