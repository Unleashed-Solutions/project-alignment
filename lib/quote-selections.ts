import { SERVICES } from "@/lib/platform-constants";
import { PROJECT_SCOPE_TEMPLATES } from "@/lib/project-scope-templates";
import type { Offering } from "@/lib/commercial";

export type QuoteSelection = {
  id: string; group: string; label: string; offering: Offering; billing: "MONTHLY" | "UPFRONT";
  annualDays?: number; serviceKey?: string; projectType?: string; quantity: string;
};
export const QUOTE_SELECTIONS: QuoteSelection[] = [
  ...SERVICES.filter(service => service.category !== "MANAGED_IT").map(service => ({
    id: `workshop:${service.key}`, group: service.category === "FRACTIONAL_CTO" ? "Fractional CTO - one-off workshops" : "Fractional CISO - one-off workshops",
    label: service.label, offering: service.category === "FRACTIONAL_CTO" ? "FRACTIONAL_CTO" as const : "FRACTIONAL_CISO" as const, billing: "UPFRONT" as const, serviceKey: service.key, quantity: "1",
  })),
  ...(["FRACTIONAL_CTO", "FRACTIONAL_CISO"] as const).flatMap(offering => [4, 12, 36].map(annualDays => ({
    id: `${offering.toLowerCase()}:days-${annualDays}`, group: offering === "FRACTIONAL_CTO" ? "Fractional CTO - annual day packages" : "Fractional CISO - annual day packages",
    label: `${offering === "FRACTIONAL_CTO" ? "Fractional CTO" : "Fractional CISO"} - ${annualDays} days per year`,
    offering, billing: "MONTHLY" as const, annualDays, quantity: "1",
  }))),
  { id: "support:base", group: "Managed IT Support - base", label: "Core IT Support - base support", offering: "MANAGED_SERVICE", billing: "MONTHLY", serviceKey: "core-it-support", quantity: "" },
  ...SERVICES.filter(service => service.category === "MANAGED_IT" && service.key !== "core-it-support").map(service => ({
    id: `managed:${service.key}`, group: "Managed IT Support - bolt-ons", label: service.label, offering: "MANAGED_SERVICE" as const, billing: "MONTHLY" as const, serviceKey: service.key, quantity: "",
  })),
  { id: "support:onboarding", group: "One-off onboarding", label: "IT Support onboarding - scope to be agreed", offering: "ENGINEERING", billing: "UPFRONT", quantity: "1" },
  ...PROJECT_SCOPE_TEMPLATES.map(project => ({ id: `project:${project.id}`, group: "Projects - verified scope starting points", label: project.name, offering: "ENGINEERING" as const, billing: "UPFRONT" as const, projectType: project.id, quantity: "1" })),
];

export function quoteSelection(id: string | null | undefined) {
  return id ? QUOTE_SELECTIONS.find(selection => selection.id === id) ?? null : null;
}
export function selectionQuoteLine(selection: QuoteSelection) {
  return { catalogueId: selection.id, offering: selection.offering, description: selection.label, billing: selection.billing, quantity: selection.quantity, unitCost: "", unitSell: "" };
}
