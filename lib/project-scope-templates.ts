import type { ScopeContent } from "@/lib/scopes-of-work";

export const PROJECT_SCOPE_SOURCE = "https://github.com/Unleashed-Solutions/unleashed-quote-builder/blob/main/index.html";
export const PROJECT_SCOPE_VERSION = "8b503ccfc64e1c96830ee288f3824e6232afe320";
export const PROJECT_SCOPE_TEMPLATES = [
  { id: "def-p1", name: "Microsoft Defender P1 - Install & Config", description: "Baseline, Pilot, UAT, Enhanced Settings, Roll Out, Snagging" },
  { id: "def-off", name: "Microsoft Defender for Office - Install & Config", description: "Baseline, MX redirect, UAT, Enhanced Settings, Roll Out, Snagging" },
  { id: "ca-base", name: "Conditional Access / Entra ID - Baseline", description: "Baseline policies, Microsoft best practice." },
  { id: "ca-adv", name: "Conditional Access / Entra ID - Advanced", description: "Advanced Conditional Access policies, Identity Protection, and Privileged Identity Management." },
  { id: "purv-bp", name: "Microsoft Purview - Standard (Business Premium)", description: "Sensitivity labels, basic DLP across M365 apps, and retention policies." },
  { id: "purv-p2", name: "Microsoft Purview - Advanced (E5 / Purview P2)", description: "Advanced auto-labelling, endpoint DLP, Insider Risk Management, and eDiscovery Premium." },
  { id: "fw-inst", name: "Firewall Installation", description: "Ubiquiti firewall installation and configuration" },
  { id: "sw-inst", name: "Switch Installation", description: "Ubiquiti switch installation and configuration" },
  { id: "wifi-s", name: "Wi-Fi Installation - 1-9 Access Points", description: "Assumes cabling complete" },
  { id: "wifi-m", name: "Wi-Fi Installation - 9-19 Access Points", description: "Assumes cabling complete" },
  { id: "wifi-l", name: "Wi-Fi Installation - 20-49 Access Points", description: "Assumes cabling complete" },
  { id: "m365-aud", name: "M365 Tenant Migration - Audit & Readiness", description: "Full tenant audit and migration readiness assessment" },
  { id: "m365-mig", name: "M365 Tenant - Actual Migration", description: "" },
  { id: "bkp-365", name: "365 Backup - Setup & Testing", description: "Setup and testing" },
] as const;

export function applyProjectScopeTemplate(content: ScopeContent, id: string): ScopeContent {
  const template = PROJECT_SCOPE_TEMPLATES.find(item => item.id === id);
  if (!template) throw new Error("Select a verified project type.");
  return { ...content, projectType: template.id, description: template.description };
}
