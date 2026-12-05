import type { TicketView } from "@/lib/service-desk";
export const COMMUNICATION_TEMPLATES = [
  { key: "receipt", label: "New ticket receipt" }, { key: "triage", label: "Priority triage acknowledgement" },
  { key: "assignment", label: "Engineer assignment / review" }, { key: "email", label: "Email issue diagnostics" },
  { key: "closure", label: "Thanks - ticket closed" },
] as const;
export type CommunicationTemplate = typeof COMMUNICATION_TEMPLATES[number]["key"];
export function communicationTemplate(kind: CommunicationTemplate, ticket: Pick<TicketView, "id" | "contactName" | "priority" | "engineerLabel">, helpline: string, summary = "") {
  const greeting = `Hello ${ticket.contactName || "[Client contact]"},`;
  const help = helpline || "[Support helpline not configured]";
  const reference = `Ticket reference: ${ticket.id}`;
  const response = { P1: "15 working minutes", P2: "1 working hour", P3: "4 working hours", P4: "24 working hours" };
  const target = ticket.priority && ticket.priority in response ? response[ticket.priority as keyof typeof response] : "[Priority / first-response target not set]";
  const bodies: Record<CommunicationTemplate, string> = {
    receipt: `Thank you. We have recorded your support request.\n${reference}\nWe will review the information provided and confirm its priority.`,
    triage: `${reference}\nPriority: ${ticket.priority || "[Not triaged]"}.\nFirst human response target: ${target}, counted Monday-Friday 09:00-17:30 London time, excluding England/Wales bank holidays.\nIf the impact changes, please tell us and quote this reference.`,
    assignment: `${reference}\nAssigned engineer: ${ticket.engineerLabel || "[Engineer not assigned]"}.\nYour assigned engineer will review the recorded issue and the information you provide.`,
    email: `${reference}\nPlease confirm:\n- Is sending, receiving or both affected?\n- Is this one user/device or multiple users?\n- When did the problem begin, and what error appears?\n- Does the same issue occur in webmail?\nPlease share a screenshot only after removing private information. Never send passwords, MFA codes or access tokens.`,
    closure: `Thanks, we have closed your ticket.\n${reference}\nResolution: ${summary.trim() || "[Enter the actual resolution summary]"}\nIf the issue persists, please contact support and quote this reference so the ticket can be reviewed or reopened.`,
  };
  return `${greeting}\n\n${bodies[kind]}\n\nSupport: ${help}\n\nUnleashed support`;
}
