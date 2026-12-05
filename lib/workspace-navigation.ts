export type NavAccent = "cyan" | "purple" | "pink" | "navy";
export type NavIcon = "home" | "dashboard" | "account" | "mapping" | "opportunity" | "document" | "service" | "planning" | "project" | "reports";
export type WorkspaceNavItem = { label: string; href: string | null; icon: NavIcon; subgroup?: string; clientContext?: boolean; prefix?: boolean };
export type WorkspaceNavSection = { title: string; accent: NavAccent; items: WorkspaceNavItem[] };
export const SECTION_DASHBOARDS = [
  { title: "Account management", href: "/account-management", description: "Clients, contacts, services, tickets and commercial overview." },
  { title: "Sales mapping", href: "/sales-mapping", description: "Recorded workshops, assessment coverage and consolidation." },
  { title: "Opportunity management", href: "/pipeline", description: "Saved leads, pipeline stages, financial figures and quote actions." },
  { title: "Marketing", href: "/marketing", description: "Shared drafts, proposals, content tools and pending connections." },
  { title: "Pre-sales", href: "/marketing/scopes", description: "Scopes, planned allocation and retained handovers." },
  { title: "Service Desk", href: "/service-desk/overview", description: "Queues, engineers, first-response SLA, Problems and pending alerts." },
  { title: "Strategic planning", href: "/strategic-planning/overview", description: "Flags, priorities, planned projects and roadmap coverage." },
  { title: "Project management", href: "/project-management", description: "Delivery status, tasks, allocation and existing boards." },
  { title: "Reports", href: "/reports", description: "Available report catalogue and functional-section filters." },
] as const;
export function sectionDashboardHref(title: string, clientId: string | null) {
  const section = SECTION_DASHBOARDS.find((s) => s.title === title);
  return section ? `${section.href}?client=${encodeURIComponent(clientId ?? "all")}` : null;
}
export function navigationClientId(pathname: string, params: URLSearchParams, currentId: string | null) {
  const route = pathname.match(/^\/clients\/(?!manage(?:\/|$))([^/]+)/)?.[1];
  if (route) return decodeURIComponent(route);
  if (params.has("client")) { const id = params.get("client"); return !id || id === "all" ? null : id; }
  return currentId;
}
export const DASHBOARD_VIEWS = [
  { title: "Portfolio overview", href: "/home", description: "Existing portfolio, account health and priorities." },
  { title: "Audit dashboard", href: "/dashboard", description: "Existing assessment and inventory overview for the current account context." },
  ...SECTION_DASHBOARDS,
];
export function workspaceNavigation(clientId: string | null, serviceClientId: string | null, admin: boolean): WorkspaceNavSection[] {
  const item = (label: string, href: string | null, icon: NavIcon, extra: Partial<WorkspaceNavItem> = {}): WorkspaceNavItem => ({ label, href, icon, ...extra });
  const client = (suffix = "") => clientId ? `/clients/${encodeURIComponent(clientId)}${suffix}` : null;
  const scoped = (label: string, href: string, subgroup?: string) => item(label, clientId ? href : null, "mapping", { clientContext: true, subgroup });
  const desk = (query = "") => `/service-desk${query || serviceClientId ? "?" : ""}${query}${serviceClientId ? `${query ? "&" : ""}client=${encodeURIComponent(serviceClientId)}` : ""}`;
  return [
    { title: "Account management", accent: "cyan", items: [
      item("All Parents / Clients", "/clients", "account", { prefix: true }),
      item("Renewals", `/account-management/renewals?client=${encodeURIComponent(clientId ?? "all")}`, "account"),
      item("Details / address / contacts", client("/details") ?? "/account-management?pick=details&client=all", "account"),
      item("Contacts", client("/contacts") ?? "/account-management?pick=contacts&client=all", "account"), item("Current services procured", client("#current-services"), "service"),
      scoped("Client inventory", "/core-asset-inventory", "Client inventory"),
      ...[["Servers & storage", "/assets/data-infra"], ["Network", "/assets/network"], ["Compute", "/assets/client-compute"], ["Software", "/assets/software"], ["Cyber controls", "/assets/cyber"], ["Migration readiness", "/assets/migration"]].map(([l, h]) => scoped(l, h, "Client inventory")),
      ...(admin ? [item("Manage Parents / Clients", "/clients/manage", "account", { subgroup: "Administration" }), item("Profiles", "/profiles", "account", { subgroup: "Administration", prefix: true })] : []),
      item("Account management reports", "/reports?section=ACCOUNT", "reports"),
    ] },
    { title: "Sales mapping", accent: "purple", items: [
      ...[["AI Copilot Adoption", "/assessments/copilot-adoption"], ["AI Data Readiness", "/assessments/service/ai-data-readiness"], ["Backup & Business Continuity", "/assessments/backup-business-continuity"], ["MSP / IT Services Evaluation", "/assessments/service/msp-supplier-review"]].map(([l,h]) => scoped(l,h,"CTO workshops")),
      ...[["CTO Foundations", "/best-practice-cyber-compliance"], ["Cyber Essentials Full", "/assessments/service/cyber-essentials-pre-assessment"], ["Cyber Essentials Plus", "/assessments/service/cyber-essentials-plus"], ["ISO 27001 Gap Analysis", "/assessments/service/iso-27001"], ["M365 Tenancy Hardening", "/assessments/m365-hardening"], ["Core IT Policy", "/assessments/policy-review"], ["ISPM best practice", "/assessments/ispm-best-practive"], ["ISPM CIS benchmarks", "/assessments/ispm-cis-benchmark"]].map(([l,h]) => scoped(l,h,"CISO workshops")),
      scoped("Microsoft & Acronis", "/product-consolidation", "Product consolidation"),
      scoped("Bespoke edge cases", "/bespoke-edge-case", "Specialist assessments"),
      item("Sales mapping reports", "/reports?section=SALES_MAPPING", "reports"),
    ] },
    { title: "Opportunity management", accent: "pink", items: [
      item("New leads", "/lead-finder", "opportunity", { prefix: true }), item("All opportunities / values", "/pipeline", "opportunity"),
      item("Saved lead commercial figures", "/lead-finder/commercial", "opportunity"),
      item("Quote builder", "/opportunities/quotes", "opportunity", { prefix: true }),
      ...[["Flagged", "FLAGGED"], ["Live project", "LIVE_PROJECT"], ["Quoting", "QUOTING"], ["Forecast", "FORECAST"], ["Closed won", "WON"], ["Closed lost", "CLOSED_LOST"]].map(([l,s]) => item(l, `/pipeline?stage=${s}`, "opportunity")),
      item("Sales reports", "/reports?section=SALES", "reports"),
    ] },
    { title: "Marketing", accent: "pink", items: [
      item("Marketing overview", "/marketing", "document", { prefix: true }),
      ...[["Proposal builder", "proposals"], ["Email campaign", "email-campaigns"], ["LinkedIn", "linkedin-posts"], ["Sales collateral", "sales-collateral"]].map(([l,k]) => item(l, `/marketing/${k}`, "document", { prefix: true })),
      item("Connections / knowledge sources", "/marketing#connections", "document"),
      item("Marketing reports", "/reports?section=MARKETING", "reports"),
    ] },
    { title: "Pre-sales", accent: "pink", items: [item("Scope of Works", "/marketing/scopes", "document", { prefix: true }), item("Pre-sales reports", "/reports?section=PRESALES", "reports")] },
    { title: "Service Desk", accent: "cyan", items: [
      item("All tickets", desk(), "service", { prefix: true }), item("New tickets", desk("route=NEW&open=1"), "service"),
      ...[["1st line", "FIRST"], ["2nd line", "SECOND"], ["3rd line", "THIRD"], ["Change", "CHANGE"]].map(([l,r]) => item(l, desk(`route=${r}&open=1`), "service")),
      item("Problem", `/service-desk/problems${serviceClientId ? `?client=${encodeURIComponent(serviceClientId)}` : ""}`, "service"),
      item("Missed SLA", desk("missed=1"), "service"),
      item("Alerts", `/service-desk/alerts${serviceClientId ? `?client=${encodeURIComponent(serviceClientId)}` : ""}`, "service"),
      item("Service Desk reports", "/reports?section=SERVICE_DESK", "reports"),
    ] },
    { title: "Strategic planning", accent: "navy", items: [
      scoped("Flagged items / actions", "/action-centre"), scoped("Projects", "/projects"),
      scoped("Roadmap", "/roadmap"), scoped("Planning overview", "/strategic-planning"),
      item("Recommendations", "/recommendations", "planning", { prefix: true }),
      ...RECOMMENDATION_AREAS.map((area) => item(area.title, `/recommendations/${area.key}`, "planning", { subgroup: "Recommendations" })),
      item("Planning reports", "/reports?section=PLANNING", "reports"),
    ] },
    { title: "Project management", accent: "navy", items: [
      item("Delivered profitability", `/project-management/profitability?client=${encodeURIComponent(clientId ?? "all")}`, "project"),
      item("Live projects", "/project-management?view=live", "project"),
      item("Project planning board", "/project-management", "project"),
      item("Project reports", "/reports?section=PROJECT_MANAGEMENT", "reports"),
    ] },
    { title: "Reports", accent: "purple", items: [
      item("All reports", "/reports", "reports"),
      ...[["Sales reports", "SALES"], ["Account management reports", "ACCOUNT"], ["Sales mapping reports", "SALES_MAPPING"], ["Marketing reports", "MARKETING"], ["Pre-sales reports", "PRESALES"], ["Service Desk reports", "SERVICE_DESK"], ["Strategic planning reports", "PLANNING"], ["Project management reports", "PROJECT_MANAGEMENT"]].map(([l,s]) => item(l, `/reports?section=${s}`, "reports")),
      item("Service reporting (all Clients)", "/service-reporting", "reports"),
      item("Client service reporting", client("/service-reporting"), "reports"),
      item("Service reporting connections", "/service-reporting/connections", "reports"),
      item("Budget report", clientId ? "/budget-report" : null, "reports", { clientContext: true }),
      item("Microsoft report view", clientId ? "/project-microsoft" : null, "reports", { clientContext: true }),
      item("Acronis report view", clientId ? "/project-acronis" : null, "reports", { clientContext: true }),
      item("Product consolidation report view", clientId ? "/unleashed-specific" : null, "reports", { clientContext: true }),
      item("Multi-Client report view", "/multi-site-reports", "reports"),
      item("Combined report view", "/reports/combined", "reports"),
    ] },
  ];
}
export function navigationScore(item: WorkspaceNavItem, pathname: string, params: URLSearchParams, hash: string): number {
  if (!item.href) return -1;
  const url = new URL(item.href, "http://localhost");
  if (pathname !== url.pathname && !(item.prefix && pathname.startsWith(url.pathname + "/"))) return -1;
  if (url.hash && url.hash !== hash) return -1;
  const semantic = ["stage", "section", "route", "missed", "tab", "view", "kind"];
  if (semantic.some((key) => key === "route" && url.searchParams.get("missed") === "1" && !url.searchParams.has("route") ? false : (url.searchParams.get(key) ?? "") !== (params.get(key) ?? ""))) return -1;
  for (const [key, value] of url.searchParams) if (params.get(key) !== value) return -1;
  return url.pathname.length * 10 + [...url.searchParams].length * 2 + (url.hash ? 1 : 0);
}
import { RECOMMENDATION_AREAS } from "@/lib/workspace-structures";
