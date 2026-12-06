import { workflowObject, workflowText, WorkflowError } from "@/lib/workflow-input";
import { OFFERINGS, quoteAmounts, commercialTotals, type QuoteContent, type QuoteLine } from "@/lib/commercial";

export const PROPOSAL_MASTER_HASH = "528f7cf24ead8537898e701d7fa6ee759f4b9f7fd1a2d75ca1cb9628ebaeb471";
export const PROPOSAL_FIELD = "nativeProposal";
export const PROPOSAL_LIMIT = 750000;
export const PROPOSAL_TEMPLATES = [
  { slide: 60, title: "Editable service / project scope", fields: [32, 34] },
  ...[
    [26, "IT and Cyber Audit"], [27, "AI Data Readiness"], [28, "Microsoft Copilot Adoption"],
    [66, "Backup and Business Continuity Assessment"], [67, "MSP / IT Services Evaluation"],
    [68, "CIS Controls Benchmark"], [69, "ISO 27001 Gap Analysis"], [70, "M365 Tenancy Hardening"],
    [71, "Core IT Policy Review and Creation"],
    [30, "Cyber Essentials"], [31, "Cyber Essentials Plus"],
  ].map(([slide, title]) => ({ slide: Number(slide), title: String(title), fields: [10, 11, 14, 16, 18, 20] })),
  ...[
    [33, "Remote Monitoring and Management"], [34, "Identity Security Posture Management"],
    [35, "Endpoint Detection and Response"], [36, "Email Security"], [37, "Microsoft 365 Backup"],
    [38, "Security Awareness Training"], [72, "Data Loss Prevention"], [73, "Microsoft 365 Application Protection"],
    [74, "24x7 MDR Advanced"], [75, "AI Shadow IT"], [76, "Server Backup"],
    [77, "Server Disaster Recovery"], [78, "Server Management"],
  ].map(([slide, title]) => ({ slide: Number(slide), title: String(title), fields: [8, 13, 17, 21] })),
] as const;
export type ProposalPage = { template: number; title: string; fields: Record<string, string>; quoteIndex: number | null };
export type ProposalSellLine = Omit<QuoteLine, "unitCostPence"> & { index: number };
export type ProposalQuote = {
  id: string; projectId: string; revision: number; termMonths: number | null; currentAtAssembly: boolean; rows: ProposalSellLine[];
};
export type NativeProposal = {
  version: 1; masterHash: string; clientId: string;
  who: string; ourServices: string[]; heard: string; recommend: string; pricingNote: string;
  quote: ProposalQuote | null; services: ProposalPage[]; additional: ProposalPage[];
};
const id = (value: unknown) => {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(value)) throw new WorkflowError("Invalid proposal reference.");
  return value;
};
const integer = (value: unknown, label: string, max = Number.MAX_SAFE_INTEGER): number | null => {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0 || value > max) throw new WorkflowError(`Invalid ${label}.`);
  return value;
};
export function proposalTemplate(slide: number) {
  const template = PROPOSAL_TEMPLATES.find(item => item.slide === slide);
  if (!template) throw new WorkflowError("Choose a supplied master service page.");
  return template;
}
export function proposalFieldLabel(field: string, template: number) {
  if (template === 60) return field === "32" ? "Service purpose / overview" : "Client-specific scope";
  const labels: Record<string, string> = { "8": "Overview", "10": "Tagline", "11": "Description", "13": "Platform capabilities",
    "14": "Delivery scope 1", "16": "Delivery scope 2", "17": "Managed scope", "18": "Delivery scope 3",
    "20": "Client-specific scope", "21": "Client-specific scope" };
  return labels[field] ?? "Service copy";
}
function page(input: unknown): ProposalPage {
  const value = workflowObject(input, ["template", "title", "fields", "quoteIndex"]);
  if (typeof value.template !== "number") throw new WorkflowError("Invalid service template.");
  const template = proposalTemplate(value.template);
  const fields = workflowObject(value.fields, template.fields.map(String));
  return { template: template.slide, title: workflowText(value.title, "Service title", 100),
    fields: Object.fromEntries(Object.entries(fields).map(([key, text]) => [key, workflowText(text, "Service copy", 1600)])),
    quoteIndex: integer(value.quoteIndex, "quote line", 99) };
}
function quote(input: unknown): ProposalQuote | null {
  if (input === null) return null;
  const value = workflowObject(input, ["id", "projectId", "revision", "termMonths", "currentAtAssembly", "rows"]);
  if (!Array.isArray(value.rows) || !value.rows.length || value.rows.length > 100 || typeof value.currentAtAssembly !== "boolean") throw new WorkflowError("Select at least one official quote item.");
  const rows = value.rows.map(inputRow => {
    const row = workflowObject(inputRow, ["index", "offering", "description", "billing", "quantityMilli", "unitSellPence", "catalogueId"]);
    if (row.offering !== null && !OFFERINGS.some(item => item.value === row.offering)) throw new WorkflowError("Invalid proposal offering.");
    if (row.billing !== null && row.billing !== "MONTHLY" && row.billing !== "UPFRONT") throw new WorkflowError("Invalid proposal billing basis.");
    const index = integer(row.index, "quote line", 99);
    if (index === null) throw new WorkflowError("Missing quote line reference.");
    const offering = row.offering as QuoteLine["offering"];
    const billing = row.billing as QuoteLine["billing"];
    return { index, offering, billing, description: workflowText(row.description, "Quoted description", 1000),
      catalogueId: row.catalogueId == null ? null : workflowText(row.catalogueId, "Catalogue reference", 100),
      quantityMilli: integer(row.quantityMilli, "quoted quantity"), unitSellPence: integer(row.unitSellPence, "quoted sell price") };
  });
  if (new Set(rows.map(row => row.index)).size !== rows.length) throw new WorkflowError("Quote items cannot be repeated.");
  const revision = integer(value.revision, "quote revision", 2147483647);
  const termMonths = integer(value.termMonths, "contract months", 2147483647);
  if (!revision || termMonths === 0 || rows.some(row => row.quantityMilli === 0)) throw new WorkflowError("Invalid quote revision, term or quantity.");
  return { id: id(value.id), projectId: id(value.projectId), revision, termMonths, currentAtAssembly: value.currentAtAssembly, rows };
}
export function readNativeProposal(raw: string): NativeProposal {
  if (raw.length > PROPOSAL_LIMIT) throw new WorkflowError("The proposal assembly exceeds its supported size.");
  let input: unknown;
  try { input = JSON.parse(raw); } catch { throw new WorkflowError("The saved native proposal is not valid JSON; its content has not been replaced."); }
  const value = workflowObject(input, ["version", "masterHash", "clientId", "who", "ourServices", "heard", "recommend", "pricingNote", "quote", "services", "additional"]);
  if (value.version !== 1 || value.masterHash !== PROPOSAL_MASTER_HASH) throw new WorkflowError("Unsupported proposal template version; the original snapshot is unchanged.");
  if (!Array.isArray(value.ourServices) || value.ourServices.length !== 3 || !Array.isArray(value.services) || value.services.length > 100 || !Array.isArray(value.additional) || value.additional.length > 25) throw new WorkflowError("Invalid proposal sections.");
  const parsed: NativeProposal = {
    version: 1, masterHash: PROPOSAL_MASTER_HASH, clientId: id(value.clientId),
    who: workflowText(value.who, "Who Unleashed", 1200),
    ourServices: value.ourServices.map(text => workflowText(text, "Our services", 600)),
    heard: workflowText(value.heard, "What we heard", 10000), recommend: workflowText(value.recommend, "What we recommend", 10000),
    pricingNote: workflowText(value.pricingNote, "Client pricing note", 1000),
    quote: quote(value.quote), services: value.services.map(page), additional: value.additional.map(page),
  };
  if (parsed.additional.some(item => item.quoteIndex !== null)) throw new WorkflowError("Additional services are separate from quoted scope.");
  const indices = parsed.services.filter(item => item.quoteIndex !== null).map(item => item.quoteIndex);
  if (new Set(indices).size !== indices.length || indices.some(index => !parsed.quote?.rows.some(row => row.index === index)) ||
      parsed.quote?.rows.some(row => !indices.includes(row.index))) throw new WorkflowError("Every selected quote item needs exactly one service page.");
  return parsed;
}
export function proposalSellTotals(source: ProposalQuote | null) {
  if (!source) return { monthly: null, upfront: null, term: null };
  const content: QuoteContent = { version: 1, termMonths: source.termMonths, taxNote: "",
    lines: source.rows.map(row => ({ ...row, unitCostPence: null })) };
  const amounts = quoteAmounts(content);
  return { monthly: amounts.monthlySellPence, upfront: amounts.upfrontSellPence, term: commercialTotals(amounts).contract.sellPence };
}
export function proposalChunks<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
}
