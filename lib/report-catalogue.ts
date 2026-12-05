import { SERVICE_ASSESSMENT_CATALOGUE } from "@/lib/service-assessments";

export interface ReportCatalogueItem {
  key: string;
  title: string;
  group: string;
  coverage: string;
  href: string;
}

const STANDARD_REPORTS: ReportCatalogueItem[] = [
  {
    key: "core",
    title: "Client Inventory Report",
    group: "Fractional CTO Services",
    coverage: "Data infrastructure, network infrastructure, client compute, software, cyber controls, audited examples, flagged examples and strategic actions.",
    href: "/core-asset-inventory",
  },
  {
    key: "compliance",
    title: "CTO Foundations Report",
    group: "Fractional CISO",
    coverage: "CTO questionnaire, Cyber Essentials readiness, Brilliant Basics, Backup and DR, CIS alignment and Cyber Essentials Plus alignment.",
    href: "/best-practice-cyber-compliance",
  },
  {
    key: "cto-questionnaire",
    title: "CTO Questionnaire Report",
    group: "Fractional CISO",
    coverage: "Completed vCTO questions and answers, maturity status, recorded evidence, risks, gaps and improvement recommendations.",
    href: "/assessments/cyber",
  },
  {
    key: "cyber-essentials-readiness",
    title: "Cyber Essentials Readiness Report",
    group: "Fractional CISO",
    coverage: "Readiness across firewalls, secure configuration, security updates, user access control, malware protection and certification blockers.",
    href: "/cyber-essentials-readiness",
  },
  {
    key: "brilliant-basics",
    title: "Brilliant Basics Report",
    group: "Fractional CISO",
    coverage: "Baseline cyber controls, missing or partial controls, portfolio comparison, priority gaps and evidence requiring attention.",
    href: "/best-practice-cyber-compliance?tab=brilliant-basics",
  },
  {
    key: "backup-dr",
    title: "Backup and Disaster Recovery Report",
    group: "Fractional CISO",
    coverage: "Backup coverage, retention, off-site resilience, immutability, restore testing, recovery objectives and disaster recovery readiness.",
    href: "/best-practice-cyber-compliance?tab=backup-dr",
  },
  {
    key: "strategic",
    title: "Strategic Planning and Roadmap Report",
    group: "Strategic Planning",
    coverage: "Parent-led projects followed by each associated Client/site, project status, investment requirements, tasks, budget and roadmap dates.",
    href: "/strategic-planning",
  },
  {
    key: "project-consolidation",
    title: "Product Consolidation Report",
    group: "Product Consolidation",
    coverage: "Microsoft and Acronis solution alignment, evidence mapping, commercial scope and delivery workstreams.",
    href: "/unleashed-specific",
  },
  {
    key: "microsoft-project",
    title: "Microsoft Project Alignment Report",
    group: "Product Consolidation",
    coverage: "Microsoft solution mapping, linked audit evidence, licensing and delivery requirements, scope, status and recommended workstreams.",
    href: "/project-microsoft",
  },
  {
    key: "acronis-project",
    title: "Acronis Project Alignment Report",
    group: "Product Consolidation",
    coverage: "Acronis solution mapping, backup and cyber protection evidence, commercial scope, delivery requirements and implementation workstreams.",
    href: "/project-acronis",
  },
  {
    key: "edge",
    title: "Migration Readiness Report",
    group: "Edge Cases",
    coverage: "Microsoft, Google and other migration prerequisites, blockers, required evidence and remediation actions.",
    href: "/assets/migration",
  },
];

export const REPORT_CATALOGUE: ReportCatalogueItem[] = [
  ...STANDARD_REPORTS,
  ...SERVICE_ASSESSMENT_CATALOGUE.map((assessment) => ({
    key: assessment.key,
    title: assessment.title,
    group: assessment.service,
    coverage: assessment.coverage,
    href: `/assessments/service/${assessment.key}`,
  })),
];

export const REPORT_CATALOGUE_BY_KEY = new Map(REPORT_CATALOGUE.map((report) => [report.key, report]));

export const REPORT_SECTIONS = [
  { key: "SALES", label: "Sales reports" }, { key: "ACCOUNT", label: "Account management reports" },
  { key: "SALES_MAPPING", label: "Sales mapping reports" }, { key: "MARKETING", label: "Marketing reports" },
  { key: "PRESALES", label: "Pre-sales reports" }, { key: "SERVICE_DESK", label: "Service Desk reports" },
  { key: "PLANNING", label: "Strategic planning reports" }, { key: "PROJECT_MANAGEMENT", label: "Project management reports" },
] as const;
export function reportSections(report: ReportCatalogueItem): string[] {
  if (report.key === "core" || report.key === "edge") return ["ACCOUNT"];
  if (report.key === "strategic") return ["PLANNING", "PROJECT_MANAGEMENT"];
  if (["project-consolidation", "microsoft-project", "acronis-project"].includes(report.key)) return ["SALES", "SALES_MAPPING"];
  return ["SALES_MAPPING"];
}
export function filterReportCatalogue(reports: ReportCatalogueItem[], section: string) {
  return !section || section === "ALL" ? reports : reports.filter((report) => reportSections(report).includes(section));
}
