import type { Prisma } from "@prisma/client";
import { MigrationStatus, RiskRating } from "@prisma/client";

type MigrationChecklistTemplateRow = {
  area: string;
  checkName: string;
  sourcePlatform: string;
  requiredEvidence: string;
  notes: string;
};

export const MIGRATION_CHECKLIST_TEMPLATE: MigrationChecklistTemplateRow[] = [
  {
    area: "Identity",
    checkName: "Microsoft Entra ID / AD sync readiness",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Directory health check, UPN alignment, duplicate account review, sync error report",
    notes: "Confirm identities are clean and ready before Microsoft tenant migration planning.",
  },
  {
    area: "Mail",
    checkName: "Exchange Online mailbox migration readiness",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Mailbox inventory, shared mailbox list, archive usage, forwarding/delegation report",
    notes: "Capture all mail objects and ownership before mailbox migration cutover.",
  },
  {
    area: "Data",
    checkName: "SharePoint and OneDrive data migration readiness",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Data volume report, permissions mapping, external sharing review, stale data report",
    notes: "Validate source data, permissions and target information architecture before migration.",
  },
  {
    area: "Collaboration",
    checkName: "Teams and guest access migration readiness",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Teams inventory, guest user export, owner mapping, retention requirements",
    notes: "Review Teams, channels, ownership and guests before collaboration migration.",
  },
  {
    area: "Security",
    checkName: "Conditional access and MFA baseline",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "MFA coverage, conditional access policies, break-glass account review",
    notes: "Confirm security controls are designed before users are moved into the target tenant.",
  },
  {
    area: "Devices",
    checkName: "Intune enrolment and device compliance readiness",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Device inventory, OS compatibility, enrolment method, compliance policy design",
    notes: "Validate endpoint management readiness where devices will be enrolled or re-enrolled.",
  },
  {
    area: "Licensing",
    checkName: "Microsoft licensing and SKU mapping",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Current licence export, target SKU mapping, add-on requirements, user allocation plan",
    notes: "Map each user to the correct target licence before commercial approval.",
  },
  {
    area: "Cutover",
    checkName: "DNS, domain and service cutover plan",
    sourcePlatform: "Microsoft 365",
    requiredEvidence: "Domain ownership, DNS host access, MX/SPF/DKIM/DMARC plan, rollback steps",
    notes: "Confirm DNS ownership and cutover sequencing before migration weekend.",
  },
  {
    area: "Identity",
    checkName: "Google Workspace identity and SSO readiness",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "User export, alias/group inventory, SSO/SAML configuration, suspended account review",
    notes: "Confirm Google identities, aliases and SSO dependencies before migration planning.",
  },
  {
    area: "Mail",
    checkName: "Gmail migration readiness",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "Mailbox inventory, labels/delegation review, shared inbox/group mapping",
    notes: "Capture Gmail mailbox and delegation requirements before mail migration cutover.",
  },
  {
    area: "Data",
    checkName: "Google Drive and Shared Drives migration readiness",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "Drive storage report, Shared Drive inventory, permission and external sharing review",
    notes: "Validate Drive ownership, permissions and sharing exposure before migration.",
  },
  {
    area: "Collaboration",
    checkName: "Google Groups, Calendar and Meet readiness",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "Groups export, room/resource calendar list, calendar delegation and sharing settings",
    notes: "Review collaboration objects that need to be retained or recreated.",
  },
  {
    area: "Security",
    checkName: "Google security baseline and MFA readiness",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "2-step verification coverage, admin role review, context-aware access settings",
    notes: "Confirm security posture before users are migrated or target services are enabled.",
  },
  {
    area: "Devices",
    checkName: "ChromeOS / endpoint management readiness",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "Device inventory, enrolment status, policy baseline, unsupported endpoint list",
    notes: "Validate endpoint management requirements for ChromeOS and managed browsers/devices.",
  },
  {
    area: "Licensing",
    checkName: "Google Workspace licensing and edition mapping",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "Current licence export, target edition mapping, storage and Vault requirements",
    notes: "Map users and retained services to the correct Google Workspace edition.",
  },
  {
    area: "Cutover",
    checkName: "Google domain, DNS and routing cutover plan",
    sourcePlatform: "Google Workspace",
    requiredEvidence: "Domain ownership, DNS host access, MX/SPF/DKIM/DMARC plan, coexistence/rollback steps",
    notes: "Confirm DNS ownership, routing and rollback arrangements before cutover.",
  },
];

const PENDING_MIGRATION_WARNING = "Post Project / pending migration activity";

export async function seedMigrationChecklistForScope(
  tx: Prisma.TransactionClient,
  clientId: string,
  siteId: string | null
) {
  const existingCount = await tx.migrationReadinessItem.count({ where: { clientId, siteId } });
  if (existingCount > 0) return;

  await tx.migrationReadinessItem.createMany({
    data: MIGRATION_CHECKLIST_TEMPLATE.map((row) => ({
      ...row,
      clientId,
      siteId,
      status: MigrationStatus.NOT_CHECKED,
      riskRating: RiskRating.NA,
      flagged: false,
      flagReasons: null,
      warnReasons: PENDING_MIGRATION_WARNING,
    })),
  });
}
