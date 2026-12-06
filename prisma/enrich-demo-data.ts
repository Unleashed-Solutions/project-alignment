import { PhysicalVirtual, PrismaClient, RunbookCategory } from "@prisma/client";
import { recomputeAllAssessments } from "../lib/assessment";
import { CYBER_QUESTIONNAIRE } from "../lib/cyber-questionnaire";
import { MIGRATION_CHECKLIST_TEMPLATE } from "../lib/migration-checklist-template";
import { SERVICE_ASSESSMENTS } from "../lib/service-assessments";
import {
  BCDR_SECTIONS,
  sizeUnitKey,
  type BcdrApplication,
  type BcdrCatalogueData,
} from "../lib/bcdr-catalogue";

const prisma = new PrismaClient();

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function clampScore(score: number) {
  return Math.max(1, Math.min(5, Math.round(score)));
}

function buildBcdrDemoApplications(
  config: (typeof TEST_CLIENT_CONFIGS)[number],
  offset: number,
): BcdrCatalogueData {
  const isStrong = config.posture === "strong";
  const isRisk = config.posture === "risk";
  const definitions = [
    ["Microsoft 365", "Email, Teams, SharePoint and OneDrive collaboration", "Microsoft", "SaaS", "Critical", 105, 1.8],
    ["Line of Business ERP", `${config.vertical} operational processing and reporting`, "Advanced", "Hybrid", "Critical", 34, 0.8],
    ["Finance and Payroll", "Payroll, finance operations and statutory reporting", "Sage / MHR", "SaaS", "High", 18, 0.45],
    ["File and Document Services", "Department file shares, controlled records and document workflows", "Internal IT", "On-premises", "High", config.users, 3.2],
    ["Customer Portal", "Customer self-service, case updates and secure document exchange", "Digital Partner", "Azure", "High", 28, 0.65],
    ["Identity and Directory Services", "Authentication, access policy and privileged identity services", "Microsoft", "Hybrid", "Critical", config.users, 0.2],
    ["Telephony and Contact Centre", "Inbound queues, voice, call recording and customer contact", "Gamma", "SaaS", "High", 24, 0.35],
    ["Service Desk and Monitoring", "Incident, request, asset, monitoring and support workflow", "HaloITSM / NinjaOne", "SaaS", "Medium", 12, 0.25],
  ] as const;

  const applications = definitions.map(([name, description, vendor, hostModel, criticality, users, dataTb], index) => {
    const application: BcdrApplication = {
      id: `${config.code.toLowerCase()}-bcdr-${index + 1}`,
    };
    for (const section of BCDR_SECTIONS) {
      for (const field of section.fields) {
        if (field.type === "area") {
          application[field.key] = `${field.label} is documented for ${name}, with named ownership, evidence, dependencies and an agreed review action.`;
        } else if (field.type === "date") {
          application[field.key] = new Date(daysFromNow(-30 - index * 9)).toISOString().slice(0, 10);
        } else if (field.type === "num") {
          application[field.key] = String(Math.max(1, 4 + index + offset));
        } else if (field.type === "gbp") {
          application[field.key] = String(450 + index * 175 + offset * 80);
        } else if (field.type === "hours") {
          application[field.key] = String(Math.max(1, index + 1));
        } else if (field.type === "yn") {
          application[field.key] = isRisk && (index + field.key.length) % 4 === 0 ? "No" : "Yes";
        } else if (field.type === "ynp") {
          application[field.key] = isStrong ? "Yes" : isRisk ? "No" : "Partially";
        } else if (field.type === "select") {
          application[field.key] = field.options?.[0] ?? "";
        } else if (field.type === "size") {
          application[field.key] = String(Math.max(1, Math.round(dataTb * 1024 / (index % 3 + 1))));
          application[sizeUnitKey(field.key)] = "GB";
        } else {
          application[field.key] = `${name} ${field.label.toLowerCase()}`;
        }
      }
    }

    const requiredRto = criticality === "Critical" ? 2 : criticality === "High" ? 4 : 8;
    const requiredRpo = criticality === "Critical" ? 1 : criticality === "High" ? 4 : 8;
    const breachMultiplier = isStrong ? 1 : isRisk ? 3 : 1.75;
    return {
      ...application,
      name,
      description,
      does: description,
      function: description,
      bizOwner: ["Operations Director", "Finance Director", "Customer Services Director", "IT Manager"][index % 4],
      techOwner: "IT Manager",
      vendor,
      supportProvider: vendor,
      version: "Current supported release",
      users: String(users + offset * 4),
      sites: String(1 + offset),
      hours: criticality === "Critical" ? "24x7" : "06:00-22:00",
      critical: criticality === "Critical" || criticality === "High" ? "Yes" : "No",
      category: criticality === "Critical" ? "Critical" : criticality === "High" ? "Standard" : "Non-critical",
      criticality,
      manualWork: criticality === "Critical" ? "Partially" : "Yes",
      workaround: isRisk && index % 2 === 0 ? "No" : "Yes",
      mtd: String(requiredRto * 2),
      costHour: String(900 + index * 350 + offset * 180),
      costDay: String((900 + index * 350 + offset * 180) * 12),
      hostModel,
      hostSaasManaged: hostModel === "SaaS" ? "Yes" : "No",
      hostPrimary: hostModel === "On-premises" ? `${config.city} primary server room` : "UK hosted production service",
      hostSecondary: hostModel === "On-premises" ? `${config.city} recovery room` : "UK secondary availability zone",
      hostProvider: vendor,
      dataTotal: String(dataTb),
      dataTotal_u: "TB",
      dataLocation: "UK production and recovery locations",
      dataPersonal: "Yes",
      dataSensitive: index % 3 === 0 ? "Yes" : "No",
      dataFinancial: name.includes("Finance") || name.includes("ERP") ? "Yes" : "No",
      dataRetention: name.includes("Finance") ? "7 years" : "3 years",
      bkProtected: isRisk && index % 3 === 0 ? "Partially" : "Yes",
      bkProvider: index % 2 ? "Acronis" : "Veeam",
      bkProduct: index % 2 ? "Acronis Cyber Protect Cloud" : "Veeam Backup & Replication",
      bkManagedBy: "Managed service provider",
      bkType: hostModel === "SaaS" ? "SaaS" : "Application-aware",
      bkFreq: criticality === "Critical" ? "Every 4 hours" : "Daily",
      bkSchedule: "Automated with daily monitoring",
      bkRetention: "30 daily, 12 monthly and 7 annual copies",
      bkEncrypted: "Yes",
      bkMonitored: "Yes",
      bkResponder: "MSP service desk and IT Manager",
      locAvail: hostModel === "SaaS" ? "No" : "Yes",
      locLocation: `${config.city} protected repository`,
      locTech: "Immutable backup appliance",
      locRpo: hostModel === "SaaS" ? "" : String(requiredRpo * (isRisk ? 2 : 1)),
      locRto: hostModel === "SaaS" ? "" : String(requiredRto * (isRisk ? 2 : 1)),
      locTested: hostModel === "SaaS" ? "No" : "Yes",
      locAchievedRpo: hostModel === "SaaS" ? "" : String(requiredRpo * (isRisk ? 2 : 1)),
      locAchievedRto: hostModel === "SaaS" ? "" : String(requiredRto * (isRisk ? 2 : 1)),
      cldAvail: isRisk && index % 4 === 0 ? "No" : "Yes",
      cldBackupProvider: "Acronis",
      cldProvider: "Microsoft Azure UK",
      cldGeo: "United Kingdom",
      cldImmutable: isRisk && index % 3 === 0 ? "No" : "Yes",
      cldEncrypted: "Yes",
      cldMfa: isRisk && index % 4 === 0 ? "No" : "Yes",
      cldRpo: String(requiredRpo * (isRisk ? 3 : 1)),
      cldRto: String(requiredRto * (isRisk ? 3 : 1.25)),
      cldTested: isRisk && index % 4 === 0 ? "No" : "Yes",
      cldAchievedRpo: String(requiredRpo * (isRisk ? 3 : 1)),
      cldAchievedRto: String(requiredRto * (isRisk ? 3 : 1.25)),
      drAvail: isStrong || index % 3 !== 0 ? "Yes" : "No",
      drProvider: "Acronis Disaster Recovery",
      drPlatform: hostModel === "SaaS" ? "Supplier continuity service" : "Cloud recovery environment",
      drLocation: "Azure UK South",
      drTemp: criticality === "Critical" ? "Warm" : "Cold",
      drReplication: isRisk && index % 3 === 0 ? "No" : "Yes",
      drRpo: String(requiredRpo * breachMultiplier),
      drRto: String(requiredRto * breachMultiplier),
      drTested: isStrong || index % 2 ? "Yes" : "No",
      drAchievedRpo: String(requiredRpo * breachMultiplier),
      drAchievedRto: String(requiredRto * breachMultiplier),
      drFullApp: isStrong ? "Yes" : isRisk ? "Partially" : "Yes",
      drRunbook: isRisk && index % 2 === 0 ? "No" : "Yes",
      bcPlan: "Yes",
      bcIncluded: isRisk && index % 4 === 0 ? "No" : "Yes",
      bcWorkaround: criticality === "Critical" ? "Yes" : "Yes",
      bcWorkaroundHours: String(requiredRto),
      bcRemote: "Yes",
      bcSupplier: isRisk && index % 3 === 0 ? "No" : "Yes",
      bcComms: "Yes",
      bcContacts: "Yes",
      tsMonitored: "Yes",
      tsAlerted: "Yes",
      tsInvestigated: "Yes",
      tsRestores: isRisk && index % 3 === 0 ? "No" : "Yes",
      tsRestoreOk: isRisk && index % 3 === 0 ? "No" : "Yes",
      tsRtoMet: isStrong ? "Yes" : isRisk ? "No" : "Yes",
      tsRpoMet: isStrong ? "Yes" : isRisk ? "No" : "Yes",
      tsDr: isStrong || index % 2 ? "Yes" : "No",
      tsDrRto: isStrong ? "Yes" : isRisk ? "No" : "Yes",
      tsDrRpo: isStrong ? "Yes" : isRisk ? "No" : "Yes",
      tsEvidence: "Yes",
      bkLicQty: String(users),
      bkUnit: "4.50",
      bkMonthly: String(users * 4.5),
      bkAnnual: "0",
      bkStorage: String(950 + index * 220),
      bkExtraStorage: String(index * 125),
      bkUpfront: String(1200 + index * 350),
      drLicQty: criticality === "Critical" ? "1" : "0",
      drUnit: String(1800 + index * 250),
      drMonthly: criticality === "Critical" ? String(220 + index * 40) : "0",
      drAnnual: "0",
      drCompute: criticality === "Critical" ? String(1600 + index * 200) : "0",
      drStorage: criticality === "Critical" ? String(600 + index * 100) : "0",
      drUsage: "500",
      drUpfront: criticality === "Critical" ? String(2500 + index * 400) : "0",
      supProvider: vendor,
      supMonthly: String(160 + index * 35),
      supAnnual: "0",
      reqRpo: String(requiredRpo),
      achRpo: String(requiredRpo * breachMultiplier),
      reqRto: String(requiredRto),
      achRto: String(requiredRto * breachMultiplier),
      asAdequate: isStrong ? "Yes" : isRisk ? "No" : "Partially",
      asBackup: isStrong ? "Yes" : isRisk && index % 3 === 0 ? "No" : "Partially",
      asOffsite: isStrong ? "Yes" : isRisk && index % 4 === 0 ? "No" : "Partially",
      asDr: isStrong ? "Yes" : isRisk ? "No" : "Partially",
      asBc: isStrong ? "Yes" : isRisk && index % 4 === 0 ? "No" : "Partially",
      asTesting: isStrong ? "Yes" : isRisk ? "No" : "Partially",
      asCost: "Yes",
      risk: isStrong ? (index % 4 === 0 ? "Medium" : "Low") : isRisk ? (index % 2 === 0 ? "Critical" : "High") : (index % 3 === 0 ? "High" : "Medium"),
      findings: `${name} has a documented backup and continuity position, but recovery capability must be measured against the agreed business RTO and RPO.`,
      risks: isRisk
        ? "Recovery objectives, immutable protection or testing evidence do not consistently meet the business requirement."
        : "Residual risk remains around supplier dependency, evidence currency and periodic recovery assurance.",
      limitations: "The assessment is based on supplied configuration, contract and test evidence.",
      issues: isRisk ? "Priority recovery gaps and overdue testing require remediation." : "Minor evidence and governance improvements remain.",
      assumptions: "Named owners will validate technical details and costs before final approval.",
      recommendations: "Close RTO/RPO gaps, maintain immutable offsite copies, test full recovery and retain signed evidence.",
      improvements: "Assign actions, target dates and accountable owners through the strategic project plan.",
      assessorComments: `CTO comment: ${name} should be governed as a ${criticality.toLowerCase()} service with quarterly recovery assurance.`,
      customerComments: "Customer review comments recorded for the demonstration report.",
      action: isStrong ? "Test recovery" : isRisk ? "Improve DR" : "Improve RTO",
    };
  });
  return {
    benchmarks: {
      Critical: { locRto: "2", locRpo: "1", cldRto: "4", cldRpo: "1", drRto: "2", drRpo: "1" },
      Standard: { locRto: "4", locRpo: "4", cldRto: "8", cldRpo: "4", drRto: "4", drRpo: "4" },
      "Non-critical": { locRto: "24", locRpo: "24", cldRto: "48", cldRpo: "24", drRto: "24", drRpo: "24" },
    },
    applications,
  };
}

const TEST_CLIENT_CONFIGS = [
  { name: "Test Child 1", code: "TC1", vertical: "Professional Services", city: "Bristol", users: 45, mailboxes: 52, posture: "strong" },
  { name: "Test Child 2", code: "TC2", vertical: "Manufacturing", city: "Swindon", users: 68, mailboxes: 73, posture: "mixed" },
  { name: "Test Child 3", code: "TC3", vertical: "Healthcare", city: "Plymouth", users: 92, mailboxes: 107, posture: "risk" },
] as const;

async function resetClientData(clientId: string) {
  await prisma.projectTask.deleteMany({ where: { project: { clientId } } });
  await prisma.project.deleteMany({ where: { clientId } });
  await prisma.microsoftProjectAssignment.deleteMany({ where: { clientId } });
  await prisma.acronisProjectAssignment.deleteMany({ where: { clientId } });
  await prisma.serviceAssessmentAnswer.deleteMany({ where: { clientId } });
  await prisma.cyberAssessmentAnswer.deleteMany({ where: { clientId } });
  await prisma.cyberEssentialsReadiness.deleteMany({ where: { clientId } });
  await prisma.migrationPreviousExperience.deleteMany({ where: { clientId } });
  await prisma.migrationCriticalFinding.deleteMany({ where: { clientId } });
  await prisma.runbook.deleteMany({ where: { clientId } });
  await prisma.migrationReadinessItem.deleteMany({ where: { clientId } });
  await prisma.cyberControl.deleteMany({ where: { clientId } });
  await prisma.softwareAsset.deleteMany({ where: { clientId } });
  await prisma.clientComputeAsset.deleteMany({ where: { clientId } });
  await prisma.networkAsset.deleteMany({ where: { clientId } });
  await prisma.dataInfraAsset.deleteMany({ where: { clientId } });
}

async function seedQuestionnaire(clientId: string, posture: "strong" | "mixed" | "risk", offset: number) {
  await prisma.cyberAssessmentAnswer.deleteMany({ where: { clientId, scopeId: clientId } });
  await prisma.cyberAssessmentAnswer.createMany({
    data: CYBER_QUESTIONNAIRE.map((question, index) => {
      const sectionBias =
        question.section === "cyber-controls"
          ? -0.7
          : question.section === "general"
            ? 0.1
            : 0;
      const postureBias = posture === "strong" ? 1.5 : posture === "mixed" ? 0.6 : -0.2;
      const patternBias = ((index + offset) % 5) * 0.22 - 0.35;
      const levelBias = question.level <= 2 ? 0.55 : question.level === 3 ? 0.1 : -0.3;
      return {
        clientId,
        scopeId: clientId,
        questionKey: question.key,
        score: clampScore(2.3 + postureBias + patternBias + levelBias + sectionBias),
        notes: `${posture === "strong" ? "Mature" : posture === "mixed" ? "Developing" : "Priority improvement"} position supported by named evidence and an agreed action owner.`,
      };
    }),
  });
}

async function seedCompleteCoverage(
  clientId: string,
  config: (typeof TEST_CLIENT_CONFIGS)[number],
  offset: number,
) {
  const { posture, code } = config;
  await prisma.clientComputeAsset.createMany({
    data: [
      {
        clientId,
        deviceCategory: "Apple MacBooks",
        manufacturer: "Apple",
        model: "MacBook Air M2",
        operatingSystem: "macOS 15",
        quantity: 6 + offset,
        ownerDepartment: "Creative and leadership",
        location: "Hybrid workers",
        warrantyStatus: posture === "risk" ? "EXPIRED" : "IN_WARRANTY",
        replacementPriority: posture === "risk" ? "HIGH" : "LOW",
        currentHardwareCost: 7200 + offset * 900,
        notes: "Apple estate included in the client compute breakdown.",
      },
      {
        clientId,
        deviceCategory: "Chromebooks",
        manufacturer: "Acer",
        model: "Chromebook 514",
        operatingSystem: "ChromeOS",
        quantity: 8 + offset * 2,
        ownerDepartment: "Shared and field users",
        location: "Main office",
        warrantyStatus: "IN_WARRANTY",
        replacementPriority: "LOW",
        currentHardwareCost: 3200 + offset * 600,
        notes: "Managed Chromebook estate with central policy enforcement.",
      },
      {
        clientId,
        deviceCategory: "Unknown / unmanaged devices",
        manufacturer: "Unknown",
        model: "Inventory validation required",
        operatingSystem: "Unknown",
        quantity: posture === "strong" ? 1 : posture === "mixed" ? 3 : 6,
        ownerDepartment: "Various",
        location: "Pending discovery",
        warrantyStatus: "UNKNOWN",
        replacementPriority: posture === "risk" ? "CRITICAL" : "MEDIUM",
        notes: "Devices discovered through network and identity review but not yet reconciled to the asset register.",
      },
    ],
  });

  await prisma.migrationReadinessItem.deleteMany({ where: { clientId } });
  await prisma.migrationReadinessItem.createMany({
    data: MIGRATION_CHECKLIST_TEMPLATE.map((row, index) => {
      const cycle = (index + offset) % 5;
      const status = posture === "strong"
        ? cycle === 0 ? "IN_PROGRESS" : "READY"
        : posture === "mixed"
          ? cycle <= 1 ? "READY" : cycle <= 3 ? "IN_PROGRESS" : "REMEDIATION_REQUIRED"
          : cycle === 0 ? "READY" : cycle <= 2 ? "IN_PROGRESS" : "REMEDIATION_REQUIRED";
      const needsAction = status !== "READY";
      return {
        ...row,
        clientId,
        owner: ["IT Manager", "Security Lead", "Operations Director"][index % 3],
        status,
        riskRating: status === "READY" ? "LOW" : status === "IN_PROGRESS" ? "MEDIUM" : "HIGH",
        issueFinding: needsAction
          ? `${row.checkName} has documented evidence but requires final validation or remediation.`
          : "Evidence reviewed and the readiness check is complete.",
        remediationRequired: needsAction
          ? `Complete the outstanding ${row.area.toLowerCase()} action and retain approval evidence.`
          : "Maintain the evidence and revalidate before cutover.",
        targetDate: daysFromNow(30 + index * 4),
        completedDate: status === "READY" ? daysFromNow(-10 - index) : null,
        notes: `${row.notes} Demo evidence has been recorded for reporting.`,
      };
    }),
  });

  await prisma.cyberEssentialsReadiness.create({
    data: {
      clientId,
      scopeId: clientId,
      autoPlayDisabled: posture !== "risk",
      bitLockerDiskEncryption: posture === "strong",
      standardUserAccounts: posture !== "risk",
      notes: `${posture === "strong" ? "Strong" : posture === "mixed" ? "Developing" : "Priority"} Cyber Essentials readiness position with evidence owners assigned.`,
    },
  });

  await prisma.migrationPreviousExperience.create({
    data: {
      clientId,
      scopeId: clientId,
      teamsWithGuests: 4 + offset * 3,
      classroomTeams: 2 + offset,
      notes: "Previous migration lessons, guest ownership and collaboration dependencies have been reviewed.",
    },
  });

  await prisma.migrationCriticalFinding.createMany({
    data: [
      {
        clientId, scopeId: clientId, sortOrder: 1, platform: "microsoft",
        title: "Identity cleanup and ownership", status: posture === "strong" ? "partial" : "fail",
        detail: "Legacy identities and privileged access require final owner approval.",
        action: "Complete the identity cleanup workbook and obtain sign-off before cutover.",
      },
      {
        clientId, scopeId: clientId, sortOrder: 2, platform: "both",
        title: "Data permissions and external sharing", status: posture === "risk" ? "fail" : "partial",
        detail: "Sensitive data and external sharing have been mapped with remediation actions.",
        action: "Close priority oversharing findings and retain validation evidence.",
      },
      {
        clientId, scopeId: clientId, sortOrder: 3, platform: "google",
        title: "Application and integration dependencies", status: posture === "strong" ? "pass" : "partial",
        detail: "Business application dependencies and service accounts are recorded.",
        action: "Validate application owners and rollback procedures during migration planning.",
      },
    ],
  });

  await prisma.runbook.createMany({
    data: [
      [RunbookCategory.BACKUP_RECOVERY, "Backup and restore procedure"],
      [RunbookCategory.DISASTER_RECOVERY, "Disaster recovery activation plan"],
      [RunbookCategory.INCIDENT_RESPONSE, "Cyber incident response plan"],
      [RunbookCategory.JOINER_MOVER_LEAVER, "Joiner, mover and leaver process"],
      [RunbookCategory.SUBJECT_ACCESS_REQUEST, "Subject access request procedure"],
      [RunbookCategory.ESCALATION_CONTACTS, "Technical and executive escalation contacts"],
    ].map(([category, title], index) => ({
      clientId,
      category: category as RunbookCategory,
      title,
      content: `# ${title}\n\nPurpose, scope, named owners, prerequisites, step-by-step actions, communications, evidence capture and post-event review are documented for this demo client.`,
      owner: ["IT Manager", "Security Lead", "Operations Director"][index % 3],
      lastReviewed: daysFromNow(-20 - index * 5),
    })),
  });

  const serviceRows = Object.values(SERVICE_ASSESSMENTS).flatMap((definition) =>
    definition.questions.map((question, index) => {
      const cycle = (index + offset) % 6;
      const score = posture === "strong" ? (cycle === 0 ? 3 : 4 + (cycle % 2)) : posture === "mixed" ? 3 + (cycle % 2) : cycle <= 1 ? 2 : 3;
      const complianceAssessment = [
        "cyber-essentials-pre-assessment",
        "cyber-essentials-plus",
        "iso-27001",
        "cis-controls",
      ].includes(definition.id);
      const status = complianceAssessment
        ? score >= 5 ? "excellent" : score >= 4 ? "pass" : score === 3 ? "review" : "fail"
        : score >= 4 ? "pass" : score === 3 ? "partial" : "fail";
      return {
        clientId,
        scopeId: clientId,
        assessmentKey: definition.id,
        questionKey: question.id,
        answer: definition.id === "msp-supplier-review"
          ? JSON.stringify({
              importance: question.weight && question.weight >= 12 ? "Critical" : question.weight && question.weight >= 10 ? "High" : "Medium",
              position: status === "pass" ? "Yes" : status === "partial" ? "Partially" : "No",
              risk: status === "pass"
                ? "Residual supplier dependency and evidence currency require ongoing governance."
                : "The current service, contract or control position creates operational, security or commercial exposure.",
              recommendation: status === "pass"
                ? "Maintain the control through quarterly service review and measurable supplier reporting."
                : "Agree an accountable improvement plan with the supplier, target dates and evidence-based acceptance criteria.",
              futureRequirement: "The future service must provide transparent ownership, measurable performance, proactive improvement and transferable documentation.",
              customerComments: `Demo customer comment for ${question.reference ?? question.id}.`,
            })
          : complianceAssessment
          ? `${question.reference ? `${question.reference}: ` : ""}${question.prompt} has been manually reviewed. The recorded ${status} position reflects the current scope, implementation and evidence supplied by the control owner.`
          : definition.scoring === "response"
            ? (status === "pass" ? "Yes" : status === "partial" ? "Partially" : "No")
            : `Recorded ${status} position`,
        score: definition.scoring === "maturity" ? score : null,
        status: definition.scoring === "status" ? status : null,
        evidence: `${question.section} evidence for "${question.prompt}" includes the current policy or configuration, named control owner, review date, sample record and agreed validation method.`,
        notes: status === "excellent"
          ? `CTO review comment: the control exceeds the expected baseline, is consistently evidenced and demonstrates proactive assurance or continuous improvement.`
          : status === "pass"
          ? `CTO review comment: the control is operating effectively, evidence is current and the owner should maintain it through the normal governance cycle.`
          : status === "partial" || status === "review"
            ? `CTO review comment: the control is partly effective, but coverage or evidence is inconsistent. Complete the named improvement action and return this question for assurance review.`
            : `CTO review comment: this is a material gap. The accountable owner must complete the recorded remediation action by the target date and provide evidence for formal review.`,
      };
    }),
  );
  await prisma.serviceAssessmentAnswer.createMany({ data: serviceRows });
  await prisma.serviceAssessmentAnswer.createMany({
    data: [
      {
        clientId,
        scopeId: clientId,
        assessmentKey: "msp-supplier-review",
        questionKey: "__specialist__",
        answer: JSON.stringify({
          organisation: {
            organisationName: config.name,
            assessmentDate: new Date().toISOString().slice(0, 10),
            assessor: "Unleashed Fractional CTO",
            primaryContact: `${config.vertical} IT Lead`,
            users: String(config.users),
            sites: String(1 + offset),
            currentSupplier: "Example Managed Services Ltd",
            purpose: "Supplier health check, service optimisation and future sourcing review",
            businessDrivers: "Improve service quality, cyber assurance, cost transparency, lifecycle planning and strategic value.",
            scope: "Managed IT support, Microsoft 365, cyber security, infrastructure, backup, connectivity, telephony and recurring technology contracts.",
          },
          sectionNotes: {
            "Support, Service Desk & SLAs": "Support is delivered 08:00-18:00 with P1-P4 targets. Monthly ticket volumes, SLA achievement, backlog and customer satisfaction are reviewed.",
            "Microsoft 365, Devices & Licensing": "Microsoft 365 Business Premium is the primary licence. Assigned and active usage requires quarterly optimisation.",
            "Cyber Security & Compliance": "MFA, Conditional Access, endpoint security, patching and incident response evidence were sampled.",
            "Commercials, Contracts & Future Supplier": "Renewal dates, notice periods, ownership, exit rights and total recurring costs were reviewed.",
          },
          services: [
            {
              id: `${clientId}-msp`,
              name: "Managed IT support",
              category: "MSP / support",
              description: "Service desk, monitoring, account management and onsite escalation",
              supplier: "Example Managed Services Ltd",
              product: "Managed Support Agreement",
              owner: "IT Manager",
              criticality: "Critical",
              quantityPurchased: String(config.users),
              quantityAssigned: String(config.users),
              quantityUsed: String(config.users),
              unitCost: "32",
              monthlyCost: String(config.users * 32),
              annualCost: "0",
              oneOffCost: "0",
              renewalDate: daysFromNow(150).toISOString().slice(0, 10),
              noticePeriod: "90 days",
              endOfSupport: "",
              outcome: posture === "risk" ? "Retender" : "Retain & improve",
              notes: "Service reporting and proactive lifecycle planning require improvement.",
            },
            {
              id: `${clientId}-m365`,
              name: "Microsoft 365 Business Premium",
              category: "Microsoft licensing",
              description: "Productivity, identity, endpoint management and security licensing",
              supplier: "Microsoft CSP",
              product: "Microsoft 365 Business Premium",
              owner: "IT Manager",
              criticality: "Critical",
              quantityPurchased: String(config.users + 8),
              quantityAssigned: String(config.users + 2),
              quantityUsed: String(config.users),
              unitCost: "19.10",
              monthlyCost: String((config.users + 8) * 19.1),
              annualCost: "0",
              oneOffCost: "0",
              renewalDate: daysFromNow(95).toISOString().slice(0, 10),
              noticePeriod: "Monthly commitment",
              endOfSupport: "",
              outcome: "Consolidate",
              notes: "Recover unused licences and validate the most cost-effective commitment term.",
            },
            {
              id: `${clientId}-backup`,
              name: "Cloud backup and disaster recovery",
              category: "Backup",
              description: "Server, endpoint and Microsoft 365 protection",
              supplier: "Acronis Partner",
              product: "Acronis Cyber Protect Cloud",
              owner: "Infrastructure Lead",
              criticality: "Critical",
              quantityPurchased: "1",
              quantityAssigned: "1",
              quantityUsed: "1",
              unitCost: "0",
              monthlyCost: "620",
              annualCost: "0",
              oneOffCost: "1500",
              renewalDate: daysFromNow(210).toISOString().slice(0, 10),
              noticePeriod: "60 days",
              endOfSupport: "",
              outcome: posture === "risk" ? "Renegotiate" : "Retain & improve",
              notes: "Restore testing evidence and SaaS coverage should be contractually defined.",
            },
          ],
        }),
        evidence: "Organisation context, section supporting data and service, product and cost register.",
        notes: "Specialist Audit Builder MSP assessment data.",
      },
      {
        clientId,
        scopeId: clientId,
        assessmentKey: "m365-hardening",
        questionKey: "__specialist__",
        answer: JSON.stringify({
          tenant: {
            organisation: config.name,
            tenant: `${code.toLowerCase()}.onmicrosoft.com`,
            domain: `${code.toLowerCase()}.example.org`,
            licensedUsers: String(config.users + 8),
            activeUsers: String(config.users),
            licences: "Microsoft 365 Business Premium",
            securityLicences: "Defender for Business, Entra ID P1, Intune",
            assessmentDate: new Date().toISOString().slice(0, 10),
            assessor: "Unleashed Fractional CISO",
            customerContact: `${config.vertical} IT Lead`,
            comments: "Tenant reviewed against identity, device, email, collaboration, data, privilege and monitoring controls.",
          },
          secureScore: {
            currentPoints: posture === "strong" ? "78" : posture === "mixed" ? "56" : "34",
            maximumPoints: "120",
            licenceScore: posture === "strong" ? "72" : posture === "mixed" ? "53" : "31",
            achievableScore: "105",
            plannedScore: posture === "strong" ? "101" : posture === "mixed" ? "92" : "81",
            IdentityCurrent: posture === "strong" ? "20" : "12",
            IdentityAvailable: "25",
            DevicesCurrent: posture === "strong" ? "17" : "9",
            DevicesAvailable: "25",
            AppsCurrent: posture === "strong" ? "14" : "10",
            AppsAvailable: "20",
            DataCurrent: posture === "strong" ? "13" : "9",
            DataAvailable: "20",
            InfrastructureCurrent: posture === "strong" ? "14" : "8",
            InfrastructureAvailable: "30",
          },
          improvements: [
            {
              id: `${clientId}-ca`,
              action: "Strengthen Conditional Access coverage",
              category: "Identity",
              currentPoints: posture === "strong" ? "8" : "2",
              maximumPoints: "12",
              expectedPoints: "11",
              risk: posture === "strong" ? "Medium" : "Critical",
              tier: "Core",
              effort: "Moderate",
              userImpact: "Moderate",
              currentConfiguration: "Policies cover administrators and selected cloud applications but do not consistently enforce device and risk conditions.",
              finding: "Conditional Access coverage is incomplete across users, applications and authentication risk.",
              riskDetail: "Stolen credentials or unmanaged devices may access cloud data without sufficient adaptive controls.",
              recommendation: "Implement a documented policy set covering MFA, compliant devices, risky sign-ins, legacy authentication and emergency exclusions.",
              implementationNotes: "Use report-only deployment, named exclusions, break-glass testing and staged enforcement.",
              evidence: "Conditional Access policy export and sign-in log sample.",
              owner: "Security Lead",
              status: posture === "strong" ? "In progress" : "Planned",
              targetDate: daysFromNow(60).toISOString().slice(0, 10),
              customerComments: "Coordinate rollout with business-critical application owners.",
            },
            {
              id: `${clientId}-sharing`,
              action: "Reduce SharePoint and OneDrive oversharing",
              category: "Data",
              currentPoints: posture === "strong" ? "5" : "1",
              maximumPoints: "10",
              expectedPoints: "8",
              risk: posture === "risk" ? "High" : "Medium",
              tier: "Defence in Depth",
              effort: "High",
              userImpact: "Moderate",
              currentConfiguration: "External sharing is enabled with inconsistent site-level ownership and review.",
              finding: "Anonymous links and stale guest access create avoidable data exposure.",
              riskDetail: "Sensitive organisational data may remain accessible beyond the intended audience.",
              recommendation: "Remove anonymous sharing where unnecessary, assign site owners, review guests and deploy sensitivity-based controls.",
              implementationNotes: "Prioritise high-risk sites and preserve approved collaboration scenarios.",
              evidence: "SharePoint sharing report and guest-account review.",
              owner: "Microsoft 365 Lead",
              status: "Planned",
              targetDate: daysFromNow(90).toISOString().slice(0, 10),
              customerComments: "Business owners must validate legitimate external collaboration.",
            },
            {
              id: `${clientId}-admin`,
              action: "Implement privileged access governance",
              category: "Identity",
              currentPoints: posture === "strong" ? "7" : "1",
              maximumPoints: "10",
              expectedPoints: "9",
              risk: posture === "strong" ? "Medium" : "High",
              tier: "Core",
              effort: "Moderate",
              userImpact: "Low",
              currentConfiguration: "Permanent privileged roles remain assigned to several operational accounts.",
              finding: "Privileged access is not consistently time-bound, separated or periodically reviewed.",
              riskDetail: "Compromise or misuse of privileged identities could affect the complete tenant.",
              recommendation: "Use separate administrator accounts, PIM where licensed, quarterly role reviews and monitored break-glass accounts.",
              implementationNotes: "Document emergency access and remove unused standing roles before enabling time-bound access.",
              evidence: "Entra role assignment export and privileged account sample.",
              owner: "IT Manager",
              status: "In progress",
              targetDate: daysFromNow(45).toISOString().slice(0, 10),
              customerComments: "Confirm support supplier access requirements.",
            },
          ],
        }),
        evidence: "Tenant context, Microsoft Secure Score and prioritised hardening improvement register.",
        notes: "Specialist Audit Builder Microsoft 365 assessment data.",
      },
    ],
  });
  await prisma.serviceAssessmentAnswer.create({
    data: {
      clientId,
      scopeId: clientId,
      assessmentKey: "backup-business-continuity",
      questionKey: "__catalogue__",
      answer: JSON.stringify(buildBcdrDemoApplications(
        TEST_CLIENT_CONFIGS.find((config) => config.posture === posture) ?? TEST_CLIENT_CONFIGS[offset],
        offset,
      )),
      evidence: "Application-level Backup, DR and Business Continuity catalogue populated from the Audit Builder structure.",
      notes: "Includes complete business impact, RTO/RPO, cost, testing, gap and recommendation data.",
    },
  });
}

async function createBaselineAssets(clientId: string, code: string, vertical: string, city: string) {
  await prisma.dataInfraAsset.createMany({
    data: [
      {
        clientId,
        assetId: `${code}-SRV-01`,
        serverName: `${code}-HOST-01`,
        physicalVirtual: "PHYSICAL",
        manufacturer: "Dell",
        model: "PowerEdge R740",
        serialNumber: `${code}PE74001`,
        osHypervisor: "VMware ESXi 6.7",
        roleWorkload: "Primary virtualisation host",
        location: `${city} server room`,
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-180),
        endOfSupport: daysFromNow(-40),
        endOfServiceLife: daysFromNow(180),
        currentHardwareCost: 12000,
        currentSupportCost: 2400,
        newHardwareCost: 17000,
        newSupportCost: 3200,
      },
      {
        clientId,
        assetId: `${code}-SRV-02`,
        serverName: `${code}-DC-01`,
        physicalVirtual: "PHYSICAL",
        manufacturer: "HPE",
        model: "ProLiant DL360 Gen9",
        serialNumber: `${code}DL36009`,
        osHypervisor: "Windows Server 2012 R2",
        roleWorkload: "Domain controller",
        location: `${city} server room`,
        warrantyStatus: "END_OF_SUPPORT",
        warrantyExpiry: daysFromNow(-30),
        endOfSupport: daysFromNow(-30),
        endOfServiceLife: daysFromNow(220),
        currentHardwareCost: 4500,
        newHardwareCost: 9500,
        newSupportCost: 1800,
      },
      {
        clientId,
        assetId: `${code}-SRV-03`,
        serverName: `${code}-FILE-01`,
        physicalVirtual: PhysicalVirtual.VIRTUAL,
        manufacturer: "N/A",
        model: "VM",
        serialNumber: "N/A",
        osHypervisor: "Windows Server 2019",
        roleWorkload: "File and print",
        location: `${code}-HOST-01`,
        warrantyStatus: "UNKNOWN",
        currentMonthlyCost: 180,
      },
      {
        clientId,
        assetId: `${code}-SRV-04`,
        serverName: `${code}-APP-01`,
        physicalVirtual: "VIRTUAL",
        manufacturer: "N/A",
        model: "VM",
        serialNumber: "N/A",
        osHypervisor: "Windows Server 2016",
        roleWorkload: `${vertical} line-of-business application`,
        location: `${code}-HOST-01`,
        warrantyStatus: "UNKNOWN",
        currentMonthlyCost: 210,
      },
      {
        clientId,
        assetId: `${code}-SRV-05`,
        serverName: `${code}-BACKUP-01`,
        physicalVirtual: "PHYSICAL",
        manufacturer: "Synology",
        model: "RS3621RPxs",
        serialNumber: `${code}NAS3621`,
        osHypervisor: "Synology DSM",
        roleWorkload: "Backup repository",
        location: `${city} server room`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(160),
        endOfSupport: daysFromNow(420),
        endOfServiceLife: daysFromNow(780),
        currentHardwareCost: 5200,
        currentSupportCost: 900,
        newHardwareCost: 6200,
      },
      {
        clientId,
        assetId: `${code}-SRV-06`,
        serverName: `${code}-SQL-01`,
        physicalVirtual: "VIRTUAL",
        manufacturer: "N/A",
        model: "VM",
        serialNumber: "N/A",
        osHypervisor: "Windows Server 2019",
        roleWorkload: "SQL database",
        location: `${code}-HOST-01`,
        warrantyStatus: "UNKNOWN",
        currentSoftwareCost: 2800,
        currentMonthlyCost: 240,
      },
    ],
  });

  await prisma.networkAsset.createMany({
    data: [
      {
        clientId,
        assetId: `${code}-NET-01`,
        assetType: "CORE_SWITCH",
        name: `${code}-CORE-01`,
        manufacturer: "Cisco",
        model: "Catalyst 9300",
        serialNumber: `${code}CAT9300`,
        firmwareVersion: "17.06.04",
        portCount: 48,
        poe: true,
        location: `${city} comms room`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(420),
        endOfSupport: daysFromNow(960),
        endOfServiceLife: daysFromNow(1400),
        currentHardwareCost: 6800,
        newHardwareCost: 7800,
      },
      {
        clientId,
        assetId: `${code}-NET-02`,
        assetType: "EDGE_SWITCH",
        name: `${code}-EDGE-01`,
        manufacturer: "HPE Aruba",
        model: "2530-48G",
        serialNumber: `${code}AR2530`,
        firmwareVersion: "YA.16.10",
        portCount: 48,
        poe: true,
        location: `${city} first floor`,
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-120),
        endOfSupport: daysFromNow(-20),
        endOfServiceLife: daysFromNow(150),
        currentHardwareCost: 1800,
        newHardwareCost: 3600,
      },
      {
        clientId,
        assetId: `${code}-NET-03`,
        assetType: "EDGE_SWITCH",
        name: `${code}-EDGE-02`,
        manufacturer: "HPE Aruba",
        model: "2930F",
        serialNumber: `${code}AR2930`,
        firmwareVersion: "WC.16.11",
        portCount: 24,
        poe: true,
        location: `${city} warehouse`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(210),
        endOfSupport: daysFromNow(520),
        endOfServiceLife: daysFromNow(900),
        currentHardwareCost: 2200,
      },
      {
        clientId,
        assetId: `${code}-NET-04`,
        assetType: "FIREWALL",
        name: `${code}-FW-01`,
        manufacturer: "Fortinet",
        model: "FortiGate 60F",
        serialNumber: `${code}FG60F`,
        firmwareVersion: "6.4.11",
        portCount: 10,
        poe: false,
        location: `${city} comms room`,
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-90),
        endOfSupport: daysFromNow(-90),
        endOfServiceLife: daysFromNow(120),
        currentHardwareCost: 1400,
        newHardwareCost: 2600,
        newSupportCost: 900,
      },
      {
        clientId,
        assetId: `${code}-NET-05`,
        assetType: "WIFI_AP",
        name: `${code}-AP-01`,
        manufacturer: "Ubiquiti",
        model: "U6 Pro",
        serialNumber: `${code}APU6A`,
        firmwareVersion: "6.6.55",
        portCount: 1,
        poe: true,
        location: `${city} reception`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(360),
        currentHardwareCost: 200,
        newHardwareCost: 200,
      },
      {
        clientId,
        assetId: `${code}-NET-06`,
        assetType: "WIFI_AP",
        name: `${code}-AP-02`,
        manufacturer: "Ubiquiti",
        model: "U6 Lite",
        serialNumber: `${code}APU6B`,
        firmwareVersion: "6.5.62",
        portCount: 1,
        poe: true,
        location: `${city} boardroom`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(260),
        currentHardwareCost: 180,
        newHardwareCost: 200,
      },
      {
        clientId,
        assetId: `${code}-NET-07`,
        assetType: "WIFI_AP",
        name: `${code}-AP-03`,
        manufacturer: "Aruba",
        model: "Instant On AP22",
        serialNumber: `${code}AP22C`,
        firmwareVersion: "3.0.0",
        portCount: 1,
        poe: true,
        location: `${city} warehouse`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(220),
        currentHardwareCost: 190,
        newHardwareCost: 200,
      },
      {
        clientId,
        assetId: `${code}-NET-08`,
        assetType: "CORE_SWITCH",
        name: `${code}-SAN-SW-01`,
        manufacturer: "Cisco",
        model: "MDS 9148T",
        serialNumber: `${code}MDS9148`,
        firmwareVersion: "8.4.1",
        portCount: 48,
        poe: false,
        location: `${city} server room`,
        warrantyStatus: "END_OF_SUPPORT",
        warrantyExpiry: daysFromNow(-60),
        endOfSupport: daysFromNow(-10),
        endOfServiceLife: daysFromNow(210),
        currentHardwareCost: 4200,
        newHardwareCost: 7400,
      },
    ],
  });

  await prisma.clientComputeAsset.createMany({
    data: [
      {
        clientId,
        deviceCategory: "User Laptops",
        manufacturer: "Lenovo",
        model: "ThinkPad T480",
        operatingSystem: "Windows 10 Pro",
        quantity: 24,
        ownerDepartment: "Office users",
        location: `${city} / remote`,
        assetTag: `${code}-LAP-001..024`,
        serialNumber: "Various",
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-120),
        replacementPriority: "HIGH",
        currentHardwareCost: 14000,
        newHardwareCost: 26000,
        notes: "Device estate due for Windows 11 refresh.",
      },
      {
        clientId,
        deviceCategory: "Desktop PCs",
        manufacturer: "Dell",
        model: "OptiPlex 7090",
        operatingSystem: "Windows 11 Pro",
        quantity: 32,
        ownerDepartment: "Operations",
        location: `${city} office`,
        assetTag: `${code}-DSK-001..032`,
        serialNumber: "Various",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(430),
        replacementPriority: "LOW",
        currentHardwareCost: 18500,
      },
      {
        clientId,
        deviceCategory: "Warehouse Handhelds",
        manufacturer: "Zebra",
        model: "TC21",
        operatingSystem: "Android 13",
        quantity: 12,
        ownerDepartment: "Warehouse",
        location: `${city} warehouse`,
        assetTag: `${code}-WH-001..012`,
        serialNumber: "Various",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(260),
        replacementPriority: "MEDIUM",
        currentHardwareCost: 6200,
      },
      {
        clientId,
        deviceCategory: "Executive Laptops",
        manufacturer: "HP",
        model: "EliteBook 840 G10",
        operatingSystem: "Windows 11 Pro",
        quantity: 6,
        ownerDepartment: "Leadership",
        location: `${city}`,
        assetTag: `${code}-EXE-001..006`,
        serialNumber: "Various",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(700),
        replacementPriority: "LOW",
        currentHardwareCost: 8700,
      },
      {
        clientId,
        deviceCategory: "Shared Meeting Room Systems",
        manufacturer: "Logitech",
        model: "Rally Bar Mini",
        operatingSystem: "Appliance",
        quantity: 3,
        ownerDepartment: "Shared services",
        location: `${city} meeting rooms`,
        assetTag: `${code}-AV-001..003`,
        serialNumber: "Various",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(320),
        replacementPriority: "MEDIUM",
        currentHardwareCost: 5400,
      },
    ],
  });

  await prisma.softwareAsset.createMany({
    data: [
      {
        clientId,
        softwareSystem: "Microsoft 365 Business Premium",
        category: "Productivity",
        supplier: "Microsoft",
        purpose: "Email, collaboration and device management",
        deploymentModel: "CLOUD",
        usersLicences: "All staff",
        owner: "IT Manager",
        contractRenewalDate: daysFromNow(220),
        supportStatus: "COMPLETE",
        currentSoftwareCost: 9600,
        currentMonthlyCost: 820,
        dataHeld: "Email, Teams data, SharePoint documents",
      },
      {
        clientId,
        softwareSystem: "Line of Business ERP",
        category: `${vertical} operations`,
        supplier: "Advanced",
        purpose: "Core operational workflow and reporting",
        deploymentModel: "ON_PREM",
        usersLicences: "18 named users",
        owner: "Operations Director",
        contractRenewalDate: daysFromNow(-14),
        supportStatus: "BLOCKED",
        currentSoftwareCost: 12500,
        currentSupportCost: 3600,
        currentMonthlyCost: 580,
        dataHeld: "Core client and transaction data",
        risksActions: "Support contract expired pending budget sign-off.",
      },
      {
        clientId,
        softwareSystem: "Veeam Backup & Replication",
        category: "Backup",
        supplier: "Veeam",
        purpose: "Backup for virtual estate",
        deploymentModel: "ON_PREM",
        usersLicences: "Socket licensing",
        owner: "Infrastructure Lead",
        contractRenewalDate: daysFromNow(70),
        supportStatus: "IN_PROGRESS",
        currentSoftwareCost: 3400,
        currentSupportCost: 900,
        currentMonthlyCost: 140,
        dataHeld: "Backup catalogues and configuration",
      },
      {
        clientId,
        softwareSystem: "Adobe Acrobat",
        category: "Productivity",
        supplier: "Adobe",
        purpose: "PDF creation and document review",
        deploymentModel: "CLOUD",
        usersLicences: "22 licences",
        owner: "Operations Manager",
        contractRenewalDate: daysFromNow(85),
        supportStatus: "IN_PROGRESS",
        currentSoftwareCost: 2900,
        currentMonthlyCost: 245,
      },
      {
        clientId,
        softwareSystem: "Endpoint Device Management",
        category: "Management",
        supplier: "Microsoft Intune",
        purpose: "Endpoint policy and software deployment",
        deploymentModel: "CLOUD",
        usersLicences: "Bundled with M365",
        owner: "IT Manager",
        contractRenewalDate: daysFromNow(220),
        supportStatus: "COMPLETE",
        currentMonthlyCost: 0,
      },
      {
        clientId,
        softwareSystem: "Legacy Reporting Database",
        category: "Reporting",
        supplier: "In-house",
        purpose: "Legacy reporting extracts",
        deploymentModel: "ON_PREM",
        usersLicences: "5 users",
        owner: "Finance Manager",
        contractRenewalDate: daysFromNow(35),
        supportStatus: "IN_PROGRESS",
        currentSoftwareCost: 1800,
        currentMonthlyCost: 110,
        risksActions: "Retention and ownership to be agreed before platform retirement.",
      },
    ],
  });

  await prisma.cyberControl.createMany({
    data: [
      {
        clientId,
        controlArea: "Endpoint Protection / EDR",
        installed: true,
        solutionSupplier: "Microsoft Defender for Business",
        coverage: "All laptops and desktops",
        mfaEnabled: true,
        adminOwner: "Infrastructure Lead",
        lastTestedReviewed: daysFromNow(-28),
        renewalExpiryDate: daysFromNow(220),
        status: "COMPLETE",
        riskRating: "LOW",
        currentSoftwareCost: 0,
        evidenceNotes: "Healthy portal telemetry across all managed devices.",
      },
      {
        clientId,
        controlArea: "Email Security Gateway",
        installed: false,
        solutionSupplier: null,
        coverage: "None",
        mfaEnabled: false,
        adminOwner: "IT Manager",
        status: "NOT_STARTED",
        riskRating: "HIGH",
        newSoftwareCost: 2800,
        newMonthlyCost: 180,
        evidenceNotes: "Only default mail filtering currently enabled.",
        actionsRequired: "Deploy a dedicated anti-phishing and impersonation control.",
      },
      {
        clientId,
        controlArea: "Remote Monitoring & Management",
        installed: true,
        solutionSupplier: "NinjaOne",
        coverage: "Servers and endpoints",
        mfaEnabled: true,
        adminOwner: "Service Desk Manager",
        lastTestedReviewed: daysFromNow(-21),
        renewalExpiryDate: daysFromNow(140),
        status: "COMPLETE",
        riskRating: "LOW",
        currentMonthlyCost: 260,
      },
      {
        clientId,
        controlArea: "Backup & Disaster Recovery",
        installed: true,
        solutionSupplier: "Veeam",
        coverage: "Servers only",
        mfaEnabled: false,
        adminOwner: "Infrastructure Lead",
        lastTestedReviewed: daysFromNow(-420),
        renewalExpiryDate: daysFromNow(20),
        status: "BLOCKED",
        riskRating: "CRITICAL",
        currentSoftwareCost: 3400,
        currentSupportCost: 900,
        evidenceNotes: "Restore testing is overdue and endpoint backup is absent.",
        actionsRequired: "Run a full restore test and extend coverage to Microsoft 365 and endpoints.",
      },
      {
        clientId,
        controlArea: "Multi-Factor Authentication",
        installed: true,
        solutionSupplier: "Microsoft Entra ID",
        coverage: "Privileged users only",
        mfaEnabled: true,
        adminOwner: "IT Manager",
        lastTestedReviewed: daysFromNow(-45),
        renewalExpiryDate: daysFromNow(300),
        status: "IN_PROGRESS",
        riskRating: "MEDIUM",
        actionsRequired: "Complete rollout to all users.",
      },
      {
        clientId,
        controlArea: "Security Awareness Training",
        installed: false,
        solutionSupplier: null,
        coverage: "No formal programme",
        mfaEnabled: false,
        adminOwner: "HR Manager",
        status: "NOT_STARTED",
        riskRating: "HIGH",
        newSoftwareCost: 1900,
        currentMonthlyCost: 0,
        evidenceNotes: "No scheduled phishing simulation or annual training.",
        actionsRequired: "Introduce annual awareness training and quarterly phishing tests.",
      },
      {
        clientId,
        controlArea: "Privileged Access Review",
        installed: true,
        solutionSupplier: "Internal process",
        coverage: "Admin accounts only",
        mfaEnabled: true,
        adminOwner: "IT Manager",
        lastTestedReviewed: daysFromNow(-130),
        renewalExpiryDate: daysFromNow(365),
        status: "IN_PROGRESS",
        riskRating: "MEDIUM",
      },
      {
        clientId,
        controlArea: "Microsoft 365 Backup",
        installed: false,
        solutionSupplier: null,
        coverage: "None",
        mfaEnabled: false,
        adminOwner: "Infrastructure Lead",
        status: "NOT_STARTED",
        riskRating: "HIGH",
        newSoftwareCost: 2200,
        newMonthlyCost: 95,
        actionsRequired: "Add SaaS backup for Exchange, SharePoint and OneDrive.",
      },
    ],
  });

  await prisma.migrationReadinessItem.createMany({
    data: [
      {
        clientId,
        area: "Identity",
        checkName: "AD cleanup and Entra ID alignment",
        sourcePlatform: "On-prem AD DS",
        requiredEvidence: "UPN review, dormant account cleanup",
        owner: "Infrastructure Lead",
        status: "ISSUE_FOUND",
        riskRating: "HIGH",
        issueFinding: "Legacy admin accounts and inconsistent UPN suffixes still present.",
        remediationRequired: "Complete directory cleanup before migration wave 1.",
        targetDate: daysFromNow(45),
      },
      {
        clientId,
        area: "Data",
        checkName: "File Share Permissions Remediation",
        sourcePlatform: `${code}-FILE-01`,
        requiredEvidence: "Permissions map and stale data report",
        owner: "IT Manager",
        status: "REMEDIATION_REQUIRED",
        riskRating: "HIGH",
        issueFinding: "Permissions inheritance is inconsistent across department shares.",
        remediationRequired: "Standardise NTFS and share permissions ahead of migration.",
        targetDate: daysFromNow(60),
      },
      {
        clientId,
        area: "Mail",
        checkName: "Shared mailbox and distribution group audit",
        sourcePlatform: "Exchange Online",
        requiredEvidence: "Mailbox inventory and ownership confirmation",
        owner: "Operations Manager",
        status: "READY",
        riskRating: "LOW",
        notes: "Ownership review completed.",
      },
      {
        clientId,
        area: "Applications",
        checkName: "LOB application compatibility",
        sourcePlatform: "Line of Business ERP",
        requiredEvidence: "Vendor roadmap and browser support statement",
        owner: "Operations Director",
        status: "ISSUE_FOUND",
        riskRating: "CRITICAL",
        issueFinding: "Current ERP thin client is unsupported in Azure Virtual Desktop.",
        remediationRequired: "Validate vendor upgrade path or plan application replacement.",
        targetDate: daysFromNow(35),
      },
      {
        clientId,
        area: "Devices",
        checkName: "Windows 11 readiness",
        sourcePlatform: "User Laptops",
        requiredEvidence: "CPU compatibility and TPM report",
        owner: "Service Desk Manager",
        status: "REMEDIATION_REQUIRED",
        riskRating: "HIGH",
        issueFinding: "Older laptop estate not suitable for Windows 11 upgrade.",
        remediationRequired: "Refresh ageing laptops before migration cutover.",
        targetDate: daysFromNow(75),
      },
      {
        clientId,
        area: "Security",
        checkName: "Conditional access policy baseline",
        sourcePlatform: "Microsoft Entra ID",
        requiredEvidence: "Policy design and break-glass review",
        owner: "Security Lead",
        status: "READY",
        riskRating: "MEDIUM",
        notes: "Draft policy set prepared for implementation.",
      },
    ],
  });
}

async function seedExpandedReportData(
  clientId: string,
  config: (typeof TEST_CLIENT_CONFIGS)[number],
  offset: number,
) {
  const { code, city, vertical, posture } = config;
  const isStrong = posture === "strong";
  const isRisk = posture === "risk";

  await prisma.dataInfraAsset.createMany({
    data: [
      ["DC-02", "Windows Server 2022", "Secondary domain controller", "VIRTUAL"],
      ["APP-02", "Windows Server 2019", `${vertical} workflow services`, "VIRTUAL"],
      ["WEB-01", "Ubuntu Server 22.04 LTS", "Customer portal and integration APIs", "VIRTUAL"],
      ["RDS-01", "Windows Server 2019", "Remote desktop services", "VIRTUAL"],
      ["MGMT-01", "Windows Server 2022", "Monitoring, patching and management", "VIRTUAL"],
      ["SQL-02", isRisk ? "Windows Server 2012 R2" : "Windows Server 2019", "Reporting and analytics database", "VIRTUAL"],
      ["PRINT-01", "Windows Server 2016", "Print and document services", "VIRTUAL"],
      ["SEC-01", "Ubuntu Server 20.04 LTS", "Security logging and vulnerability management", "VIRTUAL"],
    ].map(([suffix, osHypervisor, roleWorkload], index) => ({
      clientId,
      assetId: `${code}-SRV-${String(index + 7).padStart(2, "0")}`,
      serverName: `${code}-${suffix}`,
      physicalVirtual: PhysicalVirtual.VIRTUAL,
      manufacturer: "N/A",
      model: "Virtual Machine",
      serialNumber: "Virtual",
      osHypervisor,
      roleWorkload,
      sourceSection: "Server and virtual machine estate",
      capacityTb: 0.8 + index * 0.35,
      usedTb: 0.35 + index * 0.2,
      location: `${code}-HOST-01`,
      warrantyStatus: "UNKNOWN",
      currentSoftwareCost: 700 + index * 180,
      currentMonthlyCost: 90 + index * 22,
      currentQuantity: 1,
      newSoftwareCost: 850 + index * 200,
      newMonthlyCost: 105 + index * 24,
    })),
  });

  await prisma.dataInfraAsset.createMany({
    data: [
      {
        clientId,
        assetId: `${code}-STO-01`,
        serverName: `${code}-SAN-01`,
        physicalVirtual: "PHYSICAL",
        manufacturer: "Dell EMC",
        model: "PowerVault ME4024",
        serialNumber: `${code}ME4024A`,
        osHypervisor: "PowerVault Manager",
        roleWorkload: "Primary SAN storage",
        sourceSection: "SAN storage",
        capacityTb: 48,
        usedTb: 31 + offset * 3,
        location: `${city} server room`,
        warrantyStatus: isRisk ? "EXPIRED" : "IN_WARRANTY",
        warrantyExpiry: daysFromNow(isRisk ? -120 : 440),
        endOfSupport: daysFromNow(isRisk ? 60 : 800),
        endOfServiceLife: daysFromNow(isRisk ? 240 : 1300),
        currentHardwareCost: 32000,
        currentSupportCost: 4200,
        newHardwareCost: 39000,
        newSupportCost: 5200,
      },
      {
        clientId,
        assetId: `${code}-STO-02`,
        serverName: `${code}-SAN-02`,
        physicalVirtual: "PHYSICAL",
        manufacturer: "Dell EMC",
        model: "PowerVault ME4024",
        serialNumber: `${code}ME4024B`,
        osHypervisor: "PowerVault Manager",
        roleWorkload: "Secondary SAN and replication target",
        sourceSection: "SAN storage",
        capacityTb: 48,
        usedTb: 22 + offset * 2,
        location: `${city} recovery room`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(520),
        endOfSupport: daysFromNow(920),
        endOfServiceLife: daysFromNow(1450),
        currentHardwareCost: 32000,
        currentSupportCost: 4200,
        newHardwareCost: 39000,
        newSupportCost: 5200,
      },
      {
        clientId,
        assetId: `${code}-SRV-15`,
        serverName: `${code}-HOST-02`,
        physicalVirtual: "PHYSICAL",
        manufacturer: "Dell",
        model: "PowerEdge R750",
        serialNumber: `${code}PE75002`,
        osHypervisor: isRisk ? "VMware ESXi 7.0" : "VMware ESXi 8.0",
        roleWorkload: "Secondary virtualisation host",
        sourceSection: "Physical server estate",
        capacityTb: 8,
        usedTb: 5.2,
        location: `${city} recovery room`,
        warrantyStatus: isRisk ? "END_OF_SUPPORT" : "IN_WARRANTY",
        warrantyExpiry: daysFromNow(isRisk ? -45 : 760),
        endOfSupport: daysFromNow(isRisk ? 40 : 1100),
        endOfServiceLife: daysFromNow(isRisk ? 300 : 1600),
        currentHardwareCost: 19000,
        currentSupportCost: 3600,
        newHardwareCost: 23000,
        newSupportCost: 4200,
      },
    ],
  });

  const switchLocations = ["Ground floor", "First floor", "Second floor", "Warehouse", "Annex"];
  await prisma.networkAsset.createMany({
    data: [
      {
        clientId,
        assetId: `${code}-NET-10`,
        assetType: "CORE_SWITCH",
        name: `${code}-CORE-02`,
        manufacturer: "Cisco",
        model: "Catalyst 9300",
        serialNumber: `${code}CAT9300B`,
        firmwareVersion: "17.09.05",
        portCount: 48,
        poe: true,
        location: `${city} recovery room`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(580),
        endOfSupport: daysFromNow(1100),
        endOfServiceLife: daysFromNow(1700),
        currentHardwareCost: 7200,
        currentSupportCost: 1100,
        newHardwareCost: 8200,
      },
      {
        clientId,
        assetId: `${code}-NET-11`,
        assetType: "FIREWALL",
        name: `${code}-FW-02`,
        manufacturer: "Fortinet",
        model: "FortiGate 60F",
        serialNumber: `${code}FG60FB`,
        firmwareVersion: "7.2.8",
        portCount: 10,
        poe: false,
        location: `${city} recovery room`,
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(650),
        endOfSupport: daysFromNow(980),
        endOfServiceLife: daysFromNow(1500),
        currentHardwareCost: 1700,
        currentSupportCost: 950,
        newHardwareCost: 2800,
      },
      ...switchLocations.map((location, index) => ({
        clientId,
        assetId: `${code}-NET-${String(index + 12).padStart(2, "0")}`,
        assetType: "EDGE_SWITCH" as const,
        name: `${code}-EDGE-${String(index + 3).padStart(2, "0")}`,
        manufacturer: index === 4 && isRisk ? "Netgear" : "HPE Aruba",
        model: index === 4 && isRisk ? "GS748T" : index % 2 ? "2930F-48G-PoE+" : "6200F-48G",
        serialNumber: `${code}EDGE${index + 3}`,
        firmwareVersion: index === 4 && isRisk ? "6.3.1.43" : "WC.16.11.0016",
        portCount: 48,
        poe: index !== 4 || !isRisk,
        location: `${city} ${location.toLowerCase()}`,
        warrantyStatus: index === 4 && isRisk ? "END_OF_SERVICE_LIFE" as const : "IN_WARRANTY" as const,
        warrantyExpiry: daysFromNow(index === 4 && isRisk ? -500 : 360 + index * 80),
        endOfSupport: daysFromNow(index === 4 && isRisk ? -180 : 720 + index * 90),
        endOfServiceLife: daysFromNow(index === 4 && isRisk ? -30 : 1250 + index * 100),
        currentHardwareCost: 2400 + index * 180,
        newHardwareCost: 3600 + index * 200,
      })),
    ],
  });

  const wifiLocations = [
    "Reception", "Boardroom", "Open office north", "Open office south", "Training room",
    "Warehouse north", "Warehouse south", "Canteen", "Executive suite", "External meeting space",
  ];
  await prisma.networkAsset.createMany({
    data: wifiLocations.map((location, index) => {
      const legacy = isRisk && index >= 7;
      const wifi7 = isStrong && index >= 6;
      return {
        clientId,
        assetId: `${code}-WIFI-${String(index + 1).padStart(2, "0")}`,
        assetType: "WIFI_AP" as const,
        name: `${code}-AP-${String(index + 4).padStart(2, "0")}`,
        manufacturer: legacy ? "Cisco Meraki" : wifi7 ? "Ubiquiti" : "HPE Aruba",
        model: legacy ? "MR33" : wifi7 ? "U7 Pro" : "AP-515",
        serialNumber: `${code}WIFI${String(index + 1).padStart(2, "0")}`,
        firmwareVersion: legacy ? "MR 28.7.1" : wifi7 ? "7.0.66" : "10.6.0.2",
        wifiStandard: legacy ? "Wi-Fi 5" : wifi7 ? "Wi-Fi 7" : "Wi-Fi 6",
        portCount: 1,
        poe: true,
        location: `${city} ${location.toLowerCase()}`,
        warrantyStatus: legacy ? "END_OF_SUPPORT" as const : "IN_WARRANTY" as const,
        warrantyExpiry: daysFromNow(legacy ? -180 : 420 + index * 20),
        endOfSupport: daysFromNow(legacy ? -40 : 900 + index * 30),
        endOfServiceLife: daysFromNow(legacy ? 120 : 1450 + index * 40),
        currentHardwareCost: legacy ? 140 : wifi7 ? 240 : 210,
        newHardwareCost: 260,
      };
    }),
  });

  const computeGroups = [
    ["Windows 11 Laptops", "Dell", "Latitude 5440", "Windows 11 Pro", 18 + offset * 3, "Office users", "IN_WARRANTY", "LOW"],
    ["Windows 11 Desktops", "HP", "EliteDesk 800 G9", "Windows 11 Pro", 14 + offset * 4, "Operations", "IN_WARRANTY", "LOW"],
    ["Windows 10 Legacy Laptops", "Lenovo", "ThinkPad T470", "Windows 10 Pro", isStrong ? 4 : 14 + offset * 3, "Field users", "EXPIRED", "HIGH"],
    ["Apple iPads", "Apple", "iPad 10th generation", "iPadOS 18", 12 + offset * 2, "Mobile users", "IN_WARRANTY", "LOW"],
    ["Android Tablets", "Samsung", "Galaxy Tab Active4 Pro", "Android 14", 8 + offset * 2, "Field operations", "IN_WARRANTY", "MEDIUM"],
    ["Design Workstations", "Dell", "Precision 3680", "Windows 11 Pro", 5 + offset, "Design and analytics", "IN_WARRANTY", "LOW"],
    ["Thin Clients", "HP", "t640", "HP ThinPro", 10 + offset * 3, "Shared desks", isRisk ? "EXPIRED" : "IN_WARRANTY", isRisk ? "HIGH" : "MEDIUM"],
    ["Meeting Room Displays", "Samsung", "QM65B", "Tizen", 5 + offset, "Shared services", "IN_WARRANTY", "LOW"],
    ["Digital Signage Players", "BrightSign", "HD225", "BrightSign OS", 6 + offset, "Facilities", "IN_WARRANTY", "LOW"],
    ["Loan Devices", "Microsoft", "Surface Laptop 5", "Windows 11 Pro", 6 + offset, "Service desk", "IN_WARRANTY", "LOW"],
    ["Kiosk Devices", "Dell", "OptiPlex Micro", "Windows 10 IoT", 4 + offset, "Customer services", isRisk ? "UNKNOWN" : "IN_WARRANTY", isRisk ? "HIGH" : "MEDIUM"],
    ["Engineering Mac Studios", "Apple", "Mac Studio M2", "macOS 15", 3 + offset, "Engineering", "IN_WARRANTY", "LOW"],
  ] as const;
  await prisma.clientComputeAsset.createMany({
    data: computeGroups.map(([deviceCategory, manufacturer, model, operatingSystem, quantity, department, warrantyStatus, priority], index) => ({
      clientId,
      deviceCategory,
      manufacturer,
      model,
      operatingSystem,
      quantity,
      ownerDepartment: department,
      location: `${city} ${index % 3 === 0 ? "main office" : index % 3 === 1 ? "hybrid users" : "operations area"}`,
      assetTag: `${code}-CG-${String(index + 1).padStart(2, "0")}`,
      serialNumber: "Group register",
      warrantyStatus,
      warrantyExpiry: daysFromNow(warrantyStatus === "EXPIRED" ? -240 : warrantyStatus === "UNKNOWN" ? 0 : 300 + index * 45),
      replacementPriority: priority,
      currentHardwareCost: quantity * (manufacturer === "Apple" ? 1300 : 780),
      newHardwareCost: quantity * (manufacturer === "Apple" ? 1500 : 920),
      notes: `${department} device group with named ownership, lifecycle status and replacement planning evidence.`,
    })),
  });

  const softwareSystems = [
    ["Microsoft Dynamics 365", "CRM", "Microsoft", "CLOUD", "Customer relationship management", "COMPLETE"],
    ["Power BI Pro", "Analytics", "Microsoft", "CLOUD", "Management reporting and dashboards", "COMPLETE"],
    ["Microsoft Defender for Office 365", "Security", "Microsoft", "CLOUD", "Email threat protection", isRisk ? "IN_PROGRESS" : "COMPLETE"],
    ["Acronis Cyber Protect Cloud", "Backup and Security", "Acronis", "CLOUD", "Endpoint protection and recovery", isStrong ? "COMPLETE" : "IN_PROGRESS"],
    ["HR and Payroll Platform", "Human Resources", "MHR", "CLOUD", "Payroll and workforce records", "COMPLETE"],
    ["Finance and Accounting", "Finance", "Sage", "HYBRID", "Finance operations and statutory reporting", "IN_PROGRESS"],
    ["Service Desk Platform", "IT Operations", "HaloITSM", "CLOUD", "Incident, request and asset workflow", "COMPLETE"],
    ["Vulnerability Management", "Security", "Tenable", "CLOUD", "Authenticated vulnerability scanning", isRisk ? "NOT_STARTED" : "IN_PROGRESS"],
    ["Security Awareness Platform", "Security", "KnowBe4", "CLOUD", "Training and phishing simulation", isRisk ? "NOT_STARTED" : "COMPLETE"],
    ["Document Management", "Operations", "SharePoint Online", "CLOUD", "Controlled documents and collaboration", "COMPLETE"],
    ["Warehouse Management", `${vertical} operations`, "SAP", "ON_PREM", "Stock, fulfilment and operational workflow", isRisk ? "BLOCKED" : "IN_PROGRESS"],
    ["Remote Access Platform", "Connectivity", "Microsoft", "CLOUD", "Secure remote application access", "COMPLETE"],
    ["Telephony and Contact Centre", "Communications", "Gamma", "CLOUD", "Voice, queues and call recording", "COMPLETE"],
    ["Password Management", "Security", "1Password", "CLOUD", "Business password vault and sharing", isStrong ? "COMPLETE" : "IN_PROGRESS"],
  ] as const;
  await prisma.softwareAsset.createMany({
    data: softwareSystems.map(([softwareSystem, category, supplier, deploymentModel, purpose, supportStatus], index) => ({
      clientId,
      softwareSystem,
      category,
      supplier,
      purpose,
      deploymentModel,
      usersLicences: index % 3 === 0 ? `${config.users} users` : index % 3 === 1 ? "Department licence" : "Enterprise agreement",
      owner: ["IT Manager", "Operations Director", "Finance Director", "Security Lead"][index % 4],
      contractRenewalDate: daysFromNow((index % 4 === 0 && isRisk ? -20 : 80) + index * 28),
      supportStatus,
      currentSoftwareCost: 1800 + index * 620,
      currentSupportCost: 450 + index * 120,
      currentMonthlyCost: 120 + index * 55,
      newSoftwareCost: 2200 + index * 700,
      newSupportCost: 600 + index * 140,
      newMonthlyCost: 145 + index * 60,
      dataHeld: `${category} records, configuration and audit history`,
      integrationNotes: `Integrated with Microsoft 365, identity and the ${vertical.toLowerCase()} application estate.`,
      risksActions: supportStatus === "COMPLETE"
        ? "Maintain owner, contract and annual access review."
        : "Complete remediation, evidence review and commercial renewal action.",
    })),
  });

  const controls = [
    ["Secure Configuration Baseline", true, "Microsoft Intune", "All managed Windows and Apple devices", true],
    ["Patch Management", true, "NinjaOne and Intune", "Servers and managed endpoints", true],
    ["DNS and Web Filtering", true, "Cisco Umbrella", "All corporate networks and roaming users", true],
    ["Mobile Device Management", true, "Microsoft Intune", "Corporate mobile devices", true],
    ["Conditional Access", !isRisk, "Microsoft Entra ID P1", isRisk ? "Privileged users only" : "All users and cloud applications", true],
    ["Privileged Identity Management", isStrong, "Microsoft Entra ID P2", isStrong ? "All privileged roles" : "Not fully deployed", false],
    ["Data Loss Prevention", !isRisk, "Microsoft Purview", isRisk ? "Pilot only" : "Email, Teams and SharePoint", false],
    ["Information Classification", !isRisk, "Microsoft Purview", isRisk ? "No formal labelling" : "Priority information sets", false],
    ["Vulnerability Scanning", !isRisk, "Tenable", isRisk ? "External perimeter only" : "Authenticated internal and external scanning", false],
    ["Penetration Testing", isStrong, "Independent assessor", isStrong ? "Annual external and internal scope" : "Ad hoc external test", false],
    ["Security Awareness Training", !isRisk, "KnowBe4", isRisk ? "No current programme" : "All users with quarterly simulation", true],
    ["Incident Response Retainer", !isRisk, "Specialist response partner", isRisk ? "No retained provider" : "24x7 retained response", false],
    ["Immutable Backup Copy", !isRisk, "Acronis Cyber Protect Cloud", isRisk ? "Not configured" : "Critical servers and Microsoft 365", false],
    ["Off-site Backup Replication", true, "Acronis and Veeam", "Servers, databases and Microsoft 365", false],
    ["Quarterly Restore Testing", isStrong, "Internal governance", isStrong ? "Quarterly sampled restores" : "Annual or overdue testing", false],
    ["Business Continuity Exercise", !isRisk, "Internal governance", isRisk ? "No exercise in previous 12 months" : "Annual tabletop exercise", false],
    ["SIEM and Security Monitoring", isStrong, "Microsoft Sentinel", isStrong ? "Identity, endpoint, email and firewall logs" : "Limited log sources", false],
    ["Asset Discovery", true, "NinjaOne and network discovery", "Servers, endpoints and network infrastructure", true],
  ] as const;
  await prisma.cyberControl.createMany({
    data: controls.map(([controlArea, installed, solutionSupplier, coverage, brilliantBasic], index) => {
      const partial = !installed || (!isStrong && index % 5 === 0);
      return {
        clientId,
        controlArea,
        partOfBrilliantBasics: brilliantBasic,
        usesExistingMicrosoftLicensing: solutionSupplier.includes("Microsoft"),
        installed,
        solutionSupplier: installed ? solutionSupplier : null,
        coverage,
        mfaEnabled: installed && index % 4 !== 2,
        adminOwner: ["Security Lead", "IT Manager", "Infrastructure Lead", "Operations Director"][index % 4],
        lastTestedReviewed: installed ? daysFromNow(-20 - index * 7) : null,
        renewalExpiryDate: installed ? daysFromNow(150 + index * 22) : null,
        status: installed ? partial ? "IN_PROGRESS" as const : "COMPLETE" as const : "NOT_STARTED" as const,
        riskRating: installed ? partial ? "MEDIUM" as const : "LOW" as const : index % 3 === 0 ? "CRITICAL" as const : "HIGH" as const,
        currentSoftwareCost: installed ? 900 + index * 320 : null,
        currentSupportCost: installed ? 200 + index * 80 : null,
        currentMonthlyCost: installed ? 65 + index * 24 : null,
        newSoftwareCost: !installed || partial ? 1400 + index * 350 : null,
        newMonthlyCost: !installed || partial ? 90 + index * 28 : null,
        evidenceNotes: installed
          ? `${coverage}. Configuration evidence, named ownership and review records are available.`
          : `${coverage}. The gap is documented with an accountable remediation owner.`,
        actionsRequired: partial
          ? `Complete ${controlArea.toLowerCase()} coverage, test effectiveness and retain approval evidence.`
          : "Maintain the control through the normal quarterly governance cycle.",
      };
    }),
  });

  await prisma.migrationReadinessItem.createMany({
    data: [
      ["Identity", "Privileged role and break-glass review", "Microsoft Entra ID", "Role export, access review and emergency-account test"],
      ["Identity", "Guest and external user cleanup", "Microsoft 365", "Guest report, sponsor confirmation and expiry policy"],
      ["Data", "Stale data and retention analysis", "File shares and SharePoint", "Age analysis, retention decision and deletion approval"],
      ["Data", "Large file and path-length remediation", "Department file shares", "Scanner output and remediation log"],
      ["Applications", "Service account dependency mapping", "LOB applications", "Application owner and authentication dependency register"],
      ["Applications", "Integration and API inventory", "Cloud and on-prem integrations", "Interface catalogue, owner and test plan"],
      ["Devices", "Endpoint compliance and encryption", "Intune and device estate", "Compliance export and encryption evidence"],
      ["Mail", "SMTP relay and application mail review", "Exchange Online", "Relay inventory, connector review and owner approval"],
      ["Collaboration", "Teams, SharePoint and external sharing review", "Microsoft 365", "Workspace inventory and external-sharing decisions"],
      ["Security", "Migration logging and monitoring plan", "SIEM and Microsoft 365", "Log source plan, alert ownership and cutover monitoring"],
    ].map(([area, checkName, sourcePlatform, requiredEvidence], index) => {
      const ready = isStrong ? index % 5 !== 0 : posture === "mixed" ? index % 3 === 0 : index % 4 === 0;
      return {
        clientId,
        area,
        checkName,
        sourcePlatform,
        requiredEvidence,
        owner: ["Migration Lead", "Security Lead", "Application Owner", "Service Desk Manager"][index % 4],
        status: ready ? "READY" as const : index % 2 ? "IN_PROGRESS" as const : "REMEDIATION_REQUIRED" as const,
        riskRating: ready ? "LOW" as const : index % 2 ? "MEDIUM" as const : "HIGH" as const,
        issueFinding: ready
          ? "Evidence has been reviewed and accepted for migration planning."
          : `${checkName} has incomplete evidence or an unresolved dependency.`,
        remediationRequired: ready
          ? "Revalidate the evidence immediately before cutover."
          : `Complete the ${area.toLowerCase()} workbook, close priority findings and obtain owner approval.`,
        targetDate: daysFromNow(35 + index * 8),
        completedDate: ready ? daysFromNow(-12 - index) : null,
        notes: `Detailed ${area.toLowerCase()} evidence is available for the demonstration migration report.`,
      };
    }),
  });

  await prisma.migrationCriticalFinding.createMany({
    data: [
      ["Legacy authentication dependencies", "microsoft", isStrong ? "partial" : "fail", "Several services still use legacy or basic authentication.", "Move integrations to modern authentication and disable legacy protocols."],
      ["Oversized and stale data", "both", isRisk ? "fail" : "partial", "Stale, duplicate and oversized data requires business-owner decisions.", "Complete retention approval and remove redundant data before migration."],
      ["Unsupported endpoint population", "microsoft", isStrong ? "partial" : "fail", "A device cohort is not suitable for the target management and security baseline.", "Refresh or replace unsupported devices before the pilot wave."],
      ["External collaboration ownership", "both", "partial", "Guest access and externally shared workspaces need accountable sponsors.", "Confirm sponsors, expiry dates and external-sharing policy."],
      ["Application service accounts", "both", isRisk ? "fail" : "partial", "Service-account ownership and credential rotation are inconsistent.", "Assign owners, rotate credentials and document rollback procedures."],
      ["Cutover monitoring and rollback", "both", isStrong ? "pass" : "partial", "Monitoring and rollback criteria require final operational approval.", "Complete the cutover command plan and agree measurable rollback triggers."],
    ].map(([title, platform, status, detail, action], index) => ({
      clientId,
      scopeId: clientId,
      sortOrder: index + 4,
      platform,
      title,
      status,
      detail,
      action,
    })),
  });

  await prisma.runbook.createMany({
    data: [
      ["OTHER", "Microsoft 365 tenant administration standard"],
      ["OTHER", "Privileged access and emergency account procedure"],
      ["OTHER", "Patch and vulnerability management procedure"],
      ["OTHER", "Supplier security and contract review procedure"],
      ["OTHER", "Business continuity communications plan"],
      ["OTHER", "Cyber insurance evidence pack procedure"],
      ["OTHER", "Major change and rollback procedure"],
      ["OTHER", "Data retention and secure disposal procedure"],
    ].map(([category, title], index) => ({
      clientId,
      category: category as RunbookCategory,
      title,
      content: `# ${title}\n\n## Purpose\nDefines the controlled process for ${title.toLowerCase()}.\n\n## Ownership\nNamed accountable owner, deputy and escalation route.\n\n## Procedure\nPrerequisites, approval gates, detailed actions, validation checks, communications, evidence capture and rollback steps.\n\n## Review\nLessons learned, metrics and annual review requirements are recorded.`,
      owner: ["IT Manager", "Security Lead", "Operations Director", "Data Protection Lead"][index % 4],
      lastReviewed: daysFromNow(-15 - index * 11),
    })),
  });

  const programmeDefinitions = [
    ["Microsoft 365 Security Hardening", "Close tenant, identity, email and endpoint configuration gaps.", "CRITICAL", "ACTIVE", 18000, 420],
    ["Backup and Recovery Modernisation", "Deliver immutable backup, SaaS protection and tested recovery.", "CRITICAL", isRisk ? "PLANNED" : "ACTIVE", 24000, 780],
    ["Network and Wi-Fi Lifecycle Refresh", "Standardise switching, firewall and wireless infrastructure.", "HIGH", "PLANNED", 46000, 350],
    ["Application and Data Modernisation", "Retire unsupported applications and improve data governance.", "HIGH", "ACTIVE", 32000, 640],
    ["Copilot Adoption and AI Governance", "Prepare data, security, champions and measurable use cases.", "MEDIUM", isStrong ? "ACTIVE" : "PLANNED", 12000, 280],
  ] as const;
  for (const [index, [name, description, priority, status, capExCost, monthlyCost]] of programmeDefinitions.entries()) {
    await prisma.project.create({
      data: {
        clientId,
        name,
        description,
        priority,
        status,
        startDate: daysFromNow(index * 35 - 20),
        endDate: daysFromNow(120 + index * 70),
        capExCost: capExCost + offset * 2500,
        monthlyCost: monthlyCost + offset * 65,
        contractLengthMonths: index % 2 ? 36 : 12,
        tasks: {
          create: [
            {
              title: `${name} discovery and design`,
              description: "Confirm scope, owners, baseline evidence, dependencies and success measures.",
              groupName: "Discovery",
              assignee: "Fractional CTO",
              criticality: priority === "CRITICAL" ? "CRITICAL" : "STANDARD",
              status: status === "ACTIVE" ? "DONE" : "TODO",
              startDate: daysFromNow(index * 35 - 20),
              dueDate: daysFromNow(index * 35 + 15),
              completedAt: status === "ACTIVE" ? daysFromNow(-5) : null,
              order: 0,
              origin: "AUDIT",
            },
            {
              title: `${name} implementation`,
              description: "Implement the approved technical and governance workstream.",
              groupName: "Delivery",
              assignee: "Delivery Partner",
              criticality: priority === "CRITICAL" ? "CRITICAL" : "STANDARD",
              status: status === "ACTIVE" ? "IN_PROGRESS" : "TODO",
              startDate: daysFromNow(index * 35 + 16),
              dueDate: daysFromNow(80 + index * 55),
              order: 1,
              origin: "AUDIT",
            },
            {
              title: `${name} assurance and handover`,
              description: "Test outcomes, capture evidence, train owners and transfer into governance.",
              groupName: "Assurance",
              assignee: "Service Owner",
              criticality: "STANDARD",
              status: "TODO",
              startDate: daysFromNow(85 + index * 55),
              dueDate: daysFromNow(120 + index * 70),
              order: 2,
              origin: "AUDIT",
            },
          ],
        },
      },
    });
  }

  const [cyberRows, migrationRows, softwareRows, networkRows] = await Promise.all([
    prisma.cyberControl.findMany({ where: { clientId }, select: { id: true }, take: 8, orderBy: { controlArea: "asc" } }),
    prisma.migrationReadinessItem.findMany({ where: { clientId }, select: { id: true }, take: 6, orderBy: { checkName: "asc" } }),
    prisma.softwareAsset.findMany({ where: { clientId }, select: { id: true }, take: 4, orderBy: { softwareSystem: "asc" } }),
    prisma.networkAsset.findMany({ where: { clientId }, select: { id: true }, take: 4, orderBy: { name: "asc" } }),
  ]);
  const microsoftKeys = ["email-security", "anti-virus", "basic-hardening", "advanced-hardening", "byod", "dlp", "app-protection"] as const;
  await prisma.microsoftProjectAssignment.createMany({
    data: [
      ...cyberRows.slice(0, 5).map((row, index) => ({
        clientId, scopeId: clientId, sourceType: "CYBER_CONTROL", sourceId: row.id, projectKey: microsoftKeys[index],
      })),
      ...migrationRows.slice(0, 3).map((row, index) => ({
        clientId, scopeId: clientId, sourceType: "MIGRATION", sourceId: row.id, projectKey: microsoftKeys[index + 3],
      })),
      ...softwareRows.slice(0, 2).map((row, index) => ({
        clientId, scopeId: clientId, sourceType: "SOFTWARE", sourceId: row.id, projectKey: microsoftKeys[index + 5],
      })),
    ],
  });
  await prisma.acronisProjectAssignment.createMany({
    data: [
      ...cyberRows.slice(1, 7).map((row) => ({
        clientId, scopeId: clientId, sourceType: "CYBER_CONTROL", sourceId: row.id,
      })),
      ...networkRows.slice(0, 2).map((row) => ({
        clientId, scopeId: clientId, sourceType: "NETWORK", sourceId: row.id,
      })),
      ...migrationRows.slice(2, 5).map((row) => ({
        clientId, scopeId: clientId, sourceType: "MIGRATION", sourceId: row.id,
      })),
    ],
  });
}

async function createProjects(clientId: string, code: string) {
  const [host, firewall, laptops, emailSecurity, fileMigration] = await Promise.all([
    prisma.dataInfraAsset.findFirst({ where: { clientId, serverName: `${code}-HOST-01` }, select: { id: true } }),
    prisma.networkAsset.findFirst({ where: { clientId, name: `${code}-FW-01` }, select: { id: true } }),
    prisma.clientComputeAsset.findFirst({ where: { clientId, deviceCategory: "User Laptops" }, select: { id: true } }),
    prisma.cyberControl.findFirst({ where: { clientId, controlArea: "Email Security Gateway" }, select: { id: true } }),
    prisma.migrationReadinessItem.findFirst({ where: { clientId, checkName: "File Share Permissions Remediation" }, select: { id: true } }),
  ]);

  const estateProject = await prisma.project.create({
    data: {
      client: { connect: { id: clientId } },
      name: "Estate Stabilisation Programme",
      description: "Immediate remediation plan for the riskiest infrastructure and cyber findings.",
      priority: "HIGH",
      status: "ACTIVE",
      startDate: daysFromNow(-60),
      endDate: daysFromNow(90),
    },
  });

  const cyberProject = await prisma.project.create({
    data: {
      client: { connect: { id: clientId } },
      name: "Security Improvement Plan",
      description: "Close control gaps and improve resilience across the estate.",
      priority: "CRITICAL",
      status: "PLANNED",
      startDate: daysFromNow(15),
      endDate: daysFromNow(140),
    },
  });

  await prisma.projectTask.createMany({
    data: [
      {
        projectId: estateProject.id,
        title: "Replace primary host server",
        description: "Virtualisation host is out of warranty and past support.",
        status: "IN_PROGRESS",
        dueDate: daysFromNow(45),
        order: 0,
        sourceCategory: "DATA_INFRA",
        sourceItemId: host?.id ?? null,
      },
      {
        projectId: estateProject.id,
        title: "Refresh perimeter firewall",
        description: "Support has expired on the main firewall.",
        status: "TODO",
        dueDate: daysFromNow(30),
        order: 1,
        sourceCategory: "NETWORK",
        sourceItemId: firewall?.id ?? null,
      },
      {
        projectId: estateProject.id,
        title: "Plan Windows 11 laptop refresh",
        description: "High-priority end-user devices need replacement.",
        status: "TODO",
        dueDate: daysFromNow(60),
        order: 2,
        sourceCategory: "CLIENT_COMPUTE",
        sourceItemId: laptops?.id ?? null,
      },
      {
        projectId: cyberProject.id,
        title: "Deploy email security gateway",
        description: "No dedicated anti-phishing control is currently deployed.",
        status: "TODO",
        dueDate: daysFromNow(35),
        order: 0,
        sourceCategory: "CYBER",
        sourceItemId: emailSecurity?.id ?? null,
      },
      {
        projectId: cyberProject.id,
        title: "Remediate file share permissions",
        description: "Migration readiness issue requires permissions cleanup.",
        status: "TODO",
        dueDate: daysFromNow(50),
        order: 1,
        sourceCategory: "MIGRATION",
        sourceItemId: fileMigration?.id ?? null,
      },
    ],
  });
}

async function applyReviewState(clientId: string, code: string) {
  await prisma.dataInfraAsset.updateMany({
    where: { clientId, serverName: `${code}-HOST-01` },
    data: {
      warrantyStatus: "IN_WARRANTY",
      warrantyExpiry: daysFromNow(900),
      endOfSupport: daysFromNow(1200),
      endOfServiceLife: daysFromNow(1700),
      currentHardwareCost: 17000,
      currentSupportCost: 3200,
      osHypervisor: "VMware ESXi 8.0",
    },
  });

  await prisma.dataInfraAsset.updateMany({
    where: { clientId, serverName: `${code}-DC-01` },
    data: {
      warrantyStatus: "IN_WARRANTY",
      warrantyExpiry: daysFromNow(720),
      endOfSupport: daysFromNow(1100),
      endOfServiceLife: daysFromNow(1550),
      osHypervisor: "Windows Server 2022",
      currentHardwareCost: 9800,
    },
  });

  await prisma.networkAsset.updateMany({
    where: { clientId, name: `${code}-FW-01` },
    data: {
      warrantyStatus: "IN_WARRANTY",
      warrantyExpiry: daysFromNow(720),
      endOfSupport: daysFromNow(960),
      endOfServiceLife: daysFromNow(1500),
      currentHardwareCost: 2600,
      currentSupportCost: 900,
      firmwareVersion: "7.2.8",
    },
  });

  await prisma.clientComputeAsset.updateMany({
    where: { clientId, deviceCategory: "User Laptops" },
    data: {
      warrantyStatus: "IN_WARRANTY",
      warrantyExpiry: daysFromNow(680),
      replacementPriority: "MEDIUM",
      currentHardwareCost: 26000,
      notes: "Refresh completed; Windows 11 rollout in progress.",
    },
  });

  await prisma.softwareAsset.updateMany({
    where: { clientId, softwareSystem: "Line of Business ERP" },
    data: {
      contractRenewalDate: daysFromNow(320),
      supportStatus: "COMPLETE",
      risksActions: "Contract renewed and vendor support restored.",
      currentSupportCost: 4100,
    },
  });

  await prisma.cyberControl.updateMany({
    where: { clientId, controlArea: "Email Security Gateway" },
    data: {
      installed: true,
      solutionSupplier: "Mesh Security",
      coverage: "All inbound and outbound mail",
      mfaEnabled: true,
      lastTestedReviewed: daysFromNow(-14),
      renewalExpiryDate: daysFromNow(350),
      status: "COMPLETE",
      riskRating: "LOW",
      currentSoftwareCost: 2800,
      currentMonthlyCost: 180,
      evidenceNotes: "Gateway deployed with impersonation and link scanning policies.",
      actionsRequired: "Monitor false positives monthly.",
    },
  });

  await prisma.cyberControl.updateMany({
    where: { clientId, controlArea: "Backup & Disaster Recovery" },
    data: {
      mfaEnabled: true,
      lastTestedReviewed: daysFromNow(-10),
      renewalExpiryDate: daysFromNow(320),
      status: "COMPLETE",
      riskRating: "LOW",
      evidenceNotes: "Restore test passed and Microsoft 365 backup added.",
      actionsRequired: "Repeat restore validation quarterly.",
    },
  });

  await prisma.cyberControl.updateMany({
    where: { clientId, controlArea: "Microsoft 365 Backup" },
    data: {
      installed: true,
      solutionSupplier: "Dropsuite",
      coverage: "Exchange, SharePoint, OneDrive",
      mfaEnabled: true,
      lastTestedReviewed: daysFromNow(-8),
      renewalExpiryDate: daysFromNow(310),
      status: "COMPLETE",
      riskRating: "LOW",
      currentSoftwareCost: 2200,
      currentMonthlyCost: 95,
      actionsRequired: "Validate restore workflow twice yearly.",
    },
  });

  await prisma.migrationReadinessItem.updateMany({
    where: { clientId, checkName: "File Share Permissions Remediation" },
    data: {
      status: "READY",
      riskRating: "LOW",
      issueFinding: "Permissions model standardised.",
      remediationRequired: "Complete final sample validation.",
      completedDate: daysFromNow(-20),
      targetDate: daysFromNow(10),
    },
  });

  await prisma.project.updateMany({
    where: { clientId, name: "Estate Stabilisation Programme" },
    data: {
      status: "COMPLETE",
      endDate: daysFromNow(-25),
    },
  });

  const estateProject = await prisma.project.findFirst({
    where: { clientId, name: "Estate Stabilisation Programme" },
    select: { id: true },
  });
  if (estateProject) {
    await prisma.projectTask.updateMany({
      where: { projectId: estateProject.id },
      data: { status: "DONE" },
    });
  }

  await prisma.networkAsset.create({
    data: {
      clientId,
      assetId: `${code}-NET-09`,
      assetType: "WIFI_AP",
      name: `${code}-AP-LEGACY-01`,
      manufacturer: "Cisco Meraki",
      model: "MR18",
      serialNumber: `${code}MR18X`,
      firmwareVersion: "Old branch",
      portCount: 1,
      poe: true,
      location: "Overflow area",
      warrantyStatus: "END_OF_SUPPORT",
      warrantyExpiry: daysFromNow(-30),
      endOfSupport: daysFromNow(-10),
      endOfServiceLife: daysFromNow(120),
      currentHardwareCost: 120,
      newHardwareCost: 200,
    },
  });

  await prisma.softwareAsset.create({
    data: {
      clientId,
      softwareSystem: "Legacy PDF Archive",
      category: "Compliance",
      supplier: "ArchiveCo",
      purpose: "Historic document archive",
      deploymentModel: "ON_PREM",
      usersLicences: "6 users",
      owner: "Compliance Manager",
      contractRenewalDate: daysFromNow(-7),
      supportStatus: "BLOCKED",
      currentSoftwareCost: 2400,
      currentMonthlyCost: 90,
      dataHeld: "Historical invoices and quality records",
      risksActions: "Support renewal missed during contract ownership transition.",
    },
  });

  await prisma.cyberControl.create({
    data: {
      clientId,
      controlArea: "Vulnerability Scanning",
      installed: false,
      solutionSupplier: null,
      coverage: "No authenticated scanning",
      mfaEnabled: false,
      adminOwner: "Security Lead",
      status: "NOT_STARTED",
      riskRating: "HIGH",
      newSoftwareCost: 2600,
      newMonthlyCost: 160,
      evidenceNotes: "Patching is in place but vulnerability validation is absent.",
      actionsRequired: "Introduce internal and external authenticated vulnerability scans.",
    },
  });

  await prisma.migrationReadinessItem.create({
    data: {
      clientId,
      area: "Applications",
      checkName: "Reporting database decommission plan",
      sourcePlatform: "Legacy Reporting Database",
      requiredEvidence: "Retention sign-off and archive plan",
      owner: "Finance Manager",
      status: "REMEDIATION_REQUIRED",
      riskRating: "HIGH",
      issueFinding: "Owner approval for data retention still outstanding.",
      remediationRequired: "Agree retention period and archive strategy before cutover.",
      targetDate: daysFromNow(40),
    },
  });

  const [legacyWifi, vulnScan, archiveSoftware] = await Promise.all([
    prisma.networkAsset.findFirst({ where: { clientId, name: `${code}-AP-LEGACY-01` }, select: { id: true } }),
    prisma.cyberControl.findFirst({ where: { clientId, controlArea: "Vulnerability Scanning" }, select: { id: true } }),
    prisma.softwareAsset.findFirst({ where: { clientId, softwareSystem: "Legacy PDF Archive" }, select: { id: true } }),
  ]);

  const reviewProject = await prisma.project.create({
    data: {
      client: { connect: { id: clientId } },
      name: "2026 Cyber & Lifecycle Uplift",
      description: "Follow-on programme for remaining lifecycle and security risks.",
      priority: "HIGH",
      status: "ACTIVE",
      startDate: daysFromNow(-5),
      endDate: daysFromNow(120),
    },
  });

  await prisma.projectTask.createMany({
    data: [
      {
        projectId: reviewProject.id,
        title: "Replace legacy overflow Wi-Fi AP",
        description: "Recently identified legacy wireless unit now needs replacement.",
        status: "TODO",
        dueDate: daysFromNow(28),
        order: 0,
        sourceCategory: "NETWORK",
        sourceItemId: legacyWifi?.id ?? null,
      },
      {
        projectId: reviewProject.id,
        title: "Procure vulnerability scanning platform",
        description: "Close the new vulnerability validation gap.",
        status: "IN_PROGRESS",
        dueDate: daysFromNow(35),
        order: 1,
        sourceCategory: "CYBER",
        sourceItemId: vulnScan?.id ?? null,
      },
      {
        projectId: reviewProject.id,
        title: "Renew legacy archive support",
        description: "Restore support or retire the legacy archive platform.",
        status: "TODO",
        dueDate: daysFromNow(21),
        order: 2,
        sourceCategory: "SOFTWARE",
        sourceItemId: archiveSoftware?.id ?? null,
      },
    ],
  });
}

async function enrichTestClient(clientId: string, config: (typeof TEST_CLIENT_CONFIGS)[number], offset: number) {
  await resetClientData(clientId);

  await prisma.client.update({
    where: { id: clientId },
    data: {
      contact: `${config.vertical} IT Lead`,
      contactEmail: `${config.code.toLowerCase()}@projectalignment-demo.local`,
      contactPhone: `01${70 + offset} 555 01${10 + offset}`,
      address: `${10 + offset} ${config.vertical} House, ${config.city}`,
      userCount: config.users,
      mailboxCount: config.mailboxes,
      auditDate: daysFromNow(-380),
      auditor: "Example Auditor",
      notes: `${config.vertical} demo account enriched for reporting and before/after examples.`,
    },
  });

  await createBaselineAssets(clientId, config.code, config.vertical, config.city);
  await seedCompleteCoverage(clientId, config, offset);
  await seedExpandedReportData(clientId, config, offset);
  await createProjects(clientId, config.code);
  await seedQuestionnaire(clientId, config.posture, offset);
  await recomputeAllAssessments(clientId);

  if (config.posture === "strong") {
    await applyReviewState(clientId, config.code);
    await seedQuestionnaire(clientId, "strong", offset + 2);
    await recomputeAllAssessments(clientId);
  }
}

async function main() {
  const parent = await prisma.parentAccount.upsert({
    where: { name: "Test Parent" },
    update: {
      contact: "Demo Portfolio Owner",
      contactEmail: "test-parent@projectalignment-demo.local",
      notes: "Comprehensive demonstration portfolio for validating every report and service area.",
    },
    create: {
      name: "Test Parent",
      contact: "Demo Portfolio Owner",
      contactEmail: "test-parent@projectalignment-demo.local",
      notes: "Comprehensive demonstration portfolio for validating every report and service area.",
    },
  });

  for (const [index, config] of TEST_CLIENT_CONFIGS.entries()) {
    const existing = await prisma.client.findFirst({
      where: { parentAccountId: parent.id, name: config.name },
      select: { id: true },
    });
    const client = existing ?? await prisma.client.create({
      data: {
        name: config.name,
        parentAccountId: parent.id,
        isMultiSite: false,
      },
      select: { id: true },
    });
    await prisma.client.update({
      where: { id: client.id },
      data: { parentAccountId: parent.id, isMultiSite: false },
    });
    console.log(`Enriching ${config.name}...`);
    await enrichTestClient(client.id, config, index);
  }

  console.log("Demo enrichment complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
