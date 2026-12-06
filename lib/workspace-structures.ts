import { PROPOSAL_FIELD, PROPOSAL_LIMIT } from "@/lib/proposal";

export type DraftField = { key: string; label: string; hint?: string; hidden?: boolean };
export type MarketingTool = { key: string; title: string; description: string; sections: { title: string; fields: DraftField[] }[] };

export const MARKETING_TOOLS: MarketingTool[] = [
  {
    key: "proposals", title: "Sales proposal builder", description: "Structure the client brief, service scope and commercial assumptions.",
    sections: [
      { title: "Master slide assembly", fields: [{ key: PROPOSAL_FIELD, label: "Versioned native proposal", hidden: true }] },
      { title: "Client brief", fields: [{ key: "context", label: "Business context and audience" }, { key: "outcomes", label: "Desired outcomes and success measures" }] },
      { title: "Proposed scope", fields: [{ key: "services", label: "Services, deliverables and responsibilities" }, { key: "evidence", label: "Supporting audit / evidence references", hint: "Use verified references; no automatic audit-content generation is connected." }] },
      { title: "Commercial outline", fields: [{ key: "investment", label: "Costs, assumptions and exclusions" }, { key: "pricing", label: "User-entered pricing (optional)", hint: "State amounts, currency, recurring / one-off basis and tax assumptions. No prices are generated or copied automatically." }, { key: "timing", label: "Timescale and next steps" }] },
    ],
  },
  {
    key: "linkedin-posts", title: "LinkedIn post generator", description: "Prepare a manual post brief and preview your own draft.",
    sections: [
      { title: "Post brief", fields: [{ key: "audience", label: "Audience and objective" }, { key: "topic", label: "Topic and verified source references" }] },
      { title: "Message", fields: [{ key: "tone", label: "Tone and key points" }, { key: "copy", label: "Your draft post text" }] },
      { title: "Publication plan", fields: [{ key: "cta", label: "Call to action and hashtags" }, { key: "schedule", label: "Intended publication date / manual notes" }] },
    ],
  },
  {
    key: "email-campaigns", title: "Email campaign builder", description: "Outline audience, message and a manual campaign draft without sending.",
    sections: [
      { title: "Campaign brief", fields: [{ key: "audience", label: "Audience / segment description", hint: "No contact extraction or recipient connection is enabled." }, { key: "objective", label: "Campaign objective" }] },
      { title: "Email draft", fields: [{ key: "subject", label: "Subject line" }, { key: "copy", label: "Your email body and call to action" }] },
      { title: "Delivery notes", fields: [{ key: "consent", label: "Consent / unsubscribe considerations" }, { key: "timing", label: "Timing and follow-up plan" }] },
    ],
  },
  {
    key: "sales-collateral", title: "Sales collateral", description: "Prepare a brief for a one-pager, case study or service overview.",
    sections: [
      { title: "Collateral brief", fields: [{ key: "format", label: "Format and intended audience" }, { key: "purpose", label: "Purpose and core message" }] },
      { title: "Content", fields: [{ key: "copy", label: "Your draft copy" }, { key: "proof", label: "Verified proof points and source references" }] },
      { title: "Assets and handover", fields: [{ key: "assets", label: "Brand / image / document references" }, { key: "next", label: "Call to action and production notes" }] },
    ],
  },
];

export const RECOMMENDATION_AREAS = [
  { key: "lead-qualification", title: "Lead qualification / scoring", description: "Qualify actual leads against an explicit fit and evidence checklist.", fields: ["Lead reference and source date", "Sector / size fit and unknowns", "Qualification rationale and next review"], link: "/lead-finder", linkLabel: "Open existing Lead Finder" },
  { key: "lead-to-client", title: "Lead-to-client journey", description: "Plan the stages from a reviewed lead to a client relationship.", fields: ["Lead and Client references", "Stage and owner", "Contact history and next milestone"], link: "/clients", linkLabel: "Open existing Clients" },
  { key: "next-best-actions", title: "Next-best-action queue", description: "Structure an explainable queue of next actions, not an automated engine.", fields: ["Client and proposed action", "Evidence / reason and priority", "Owner, due date and outcome"], link: "/homepage", linkLabel: "View recorded actions on Homepage" },
  { key: "evidence", title: "Evidence-backed recommendations", description: "Keep recommendations linked to verified findings and assumptions.", fields: ["Finding and source evidence", "Recommended action and alternatives", "Confidence, limitations and review date"], link: "/reports", linkLabel: "Open existing Report Centre" },
  { key: "commercial", title: "Commercial decision support", description: "Structure investment choices without inventing returns or budgets.", fields: ["Options and commercial assumptions", "Costs, benefits and uncertainty", "Dependencies and decision rationale"], link: "/pipeline", linkLabel: "Open existing pipeline" },
  { key: "delivery-benefits", title: "Delivery / benefit tracking", description: "Plan how delivery and realised outcomes will be measured.", fields: ["Project, owner and milestones", "Baseline, target and evidence", "Realised benefit and review dates"], link: "/home", linkLabel: "Open existing Portfolio overview" },
  { key: "data-freshness", title: "Data freshness / provenance", description: "Structure source, age, completeness and uncertainty for decision-making.", fields: ["Source / owner and event date", "Last captured / reviewed date", "Coverage, missing values and contradictory evidence", "Confidence, expiry and next refresh"], link: "/lead-finder", linkLabel: "View existing lead source coverage" },
] as const;

export function marketingDraftKey(personKey: string | undefined, toolKey: string, clientId: string) {
  return JSON.stringify(["align-iq-marketing-draft-v1", personKey ?? "shared-local-workspace", toolKey, clientId]);
}

export function readMarketingDraft(raw: string, fieldKeys: string[]): Record<string, string> {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid saved draft.");
  const record = parsed as Record<string, unknown>;
  const fields: Record<string, string> = {};
  for (const key of fieldKeys) {
    const value = record[key];
    if (value !== undefined && (typeof value !== "string" || value.length > (key === PROPOSAL_FIELD ? PROPOSAL_LIMIT : 10000))) throw new Error("Invalid saved draft field.");
    if (typeof value === "string") fields[key] = value;
  }
  return fields;
}
