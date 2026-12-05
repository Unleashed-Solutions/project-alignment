import { PrismaClient } from "@prisma/client";
import { CYBER_QUESTIONNAIRE } from "../lib/cyber-questionnaire";
import { SERVICE_ASSESSMENTS } from "../lib/service-assessments";
import { SERVICES, STAGE_PROBABILITY } from "../lib/platform-constants";
import { parseLeadPrediction, parseQuoteContent, requireOfficialQuote } from "../lib/commercial";
import { parseActualFacts, parseRenewalFacts } from "../lib/renewals-profitability";
import { parseScopeContent, assertScopeHandover } from "../lib/scopes-of-work";
import { businessMinutesBetween, responseDueAt } from "../lib/service-calendar";
import { RESOLUTION_TARGETS } from "../lib/service-resolution";
import { parseWorkspacePeople } from "../lib/workspace-identity";
import { MARKETING_TOOLS } from "../lib/workspace-structures";

const clientId = "align-iq-master-test";
const marker = "ALIGN_IQ_MASTER_TEST_V1";
const demo = "DEMO: fictional test data only. No real contact, contract, certification, communication or financial posting.";
const actor = "DEMO fixture author";
const id = (suffix: string) => `${clientId}-${suffix}`;
const date = (value: string) => new Date(`${value}T00:00:00Z`);
const missing = <T extends { id: string }>(rows: T[], existing: { id: string }[]) => {
  const ids = new Set(existing.map(row => row.id));
  return rows.filter(row => !ids.has(row.id));
};

async function main() {
  if (process.argv[2] !== "--create-master-test" || !process.env.DATABASE_URL?.startsWith("file:")) {
    throw new Error("Opt-in --create-master-test and an explicit local DATABASE_URL are required. No records were written.");
  }
  const people = parseWorkspacePeople(process.env.ALIGN_IQ_WORKSPACE_PEOPLE ?? "");
  const engineerKeys: unknown = JSON.parse(process.env.MASTER_TEST_ENGINEER_KEYS ?? "{}");
  if (!engineerKeys || typeof engineerKeys !== "object" || Array.isArray(engineerKeys)) throw new Error("Explicit demo engineer keys are required.");
  const engineers = ["FIRST", "SECOND", "THIRD"].map(line => {
    const key = (engineerKeys as Record<string, unknown>)[line];
    const person = people.find(p => p.key === key);
    if (!person) throw new Error(`A configured display-only engineer is required for ${line}.`);
    return person;
  });
  const db = new PrismaClient();
  try {
    await db.$transaction(async tx => {
      const parent = await tx.parentAccount.findUnique({ where: { name: "Test Parent" }, select: { id: true, isMultiSite: true } });
      if (!parent?.isMultiSite) throw new Error("The existing multi-site Test Parent is required; no Parent will be created or changed.");
      const matches = await tx.client.findMany({ where: { OR: [{ id: clientId }, { name: "MASTER TEST" }] }, select: { id: true, name: true, notes: true, parentAccountId: true } });
      if (matches.length && (matches.length !== 1 || matches[0].id !== clientId || matches[0].name !== "MASTER TEST" || !matches[0].notes?.includes(marker) || matches[0].parentAccountId !== parent.id)) {
        throw new Error("An unknown or manually associated MASTER TEST already exists. Nothing has been changed.");
      }
      if (!matches.length) await tx.client.create({ data: {
        id: clientId, name: "MASTER TEST", parentAccountId: parent.id, isMultiSite: true,
        contact: "DEMO Test Contact", contactEmail: "demo@master-test.example", address: "DEMO premises - not a real address",
        userCount: 40, mailboxCount: 36, staffCount: 40, deviceCount: 45, totalLocalDataTb: 2.5,
        auditDate: date("2026-12-04"), auditor: actor, notes: `${marker}\n${demo}\nUse only this Client for testing. Its values are illustrative, not commitments.`,
      } });
      const sites = ["hq", "branch"].map((key, n) => ({
        id: id(`site-${key}`), clientId, name: n ? "DEMO Branch" : "DEMO Headquarters",
        address: "DEMO fictional location", contactEmail: `site-${key}@master-test.example`,
        staffCount: n ? 15 : 25, deviceCount: n ? 15 : 30, auditDate: date("2026-12-04"), auditor: actor, notes: demo,
      }));
      await tx.site.createMany({ data: missing(sites, await tx.site.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.contact.createMany({ data: missing(["Primary", "Technical", "Finance"].map((role, n) => ({
        id: id(`contact-${n}`), clientId, firstName: "DEMO", lastName: `${role} Contact`,
        email: `${role.toLowerCase()}@master-test.example`, jobTitle: `DEMO ${role} contact`, isPrimary: n === 0, marketingOptIn: false, notes: demo,
      })), await tx.contact.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.dataInfraAsset.createMany({ data: missing(sites.map((site, n) => ({
        id: id(`server-${n}`), clientId, siteId: site.id, serverName: `DEMO Server ${n + 1}`, physicalVirtual: n ? "VIRTUAL" as const : "PHYSICAL" as const,
        manufacturer: "DEMO supplier", model: "DEMO model", osHypervisor: n ? "DEMO supported platform" : "DEMO legacy platform",
        roleWorkload: "DEMO application hosting", capacityTb: 3, usedTb: 1.5, currentQuantity: 1,
        warrantyStatus: n ? "IN_WARRANTY" as const : "EXPIRED" as const, warrantyExpiry: date(n ? "2027-12-01" : "2026-01-01"),
        flagged: !n, flagReasons: n ? null : `${demo} Illustrative expired warranty.`,
      })), await tx.dataInfraAsset.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.networkAsset.createMany({ data: missing(sites.flatMap((site, n) => (["FIREWALL", "EDGE_SWITCH", "WIFI_AP"] as const).map((assetType, a) => ({
        id: id(`network-${n}-${a}`), clientId, siteId: site.id, name: `DEMO ${assetType} ${n + 1}`, assetType,
        manufacturer: "DEMO network supplier", firmwareVersion: n ? null : "DEMO reviewed", wifiStandard: assetType === "WIFI_AP" ? (n ? "Wi-Fi 5" : "Wi-Fi 6") : null,
        currentQuantity: 1, flagged: n === 1 && a === 0, flagReasons: n === 1 && a === 0 ? `${demo} Firmware evidence missing.` : null,
      }))), await tx.networkAsset.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.clientComputeAsset.createMany({ data: missing(sites.flatMap((site, n) => ["Laptop", "Desktop"].map((deviceCategory, a) => ({
        id: id(`compute-${n}-${a}`), clientId, siteId: site.id, deviceCategory, manufacturer: "DEMO device supplier", model: "DEMO device model",
        operatingSystem: n ? "DEMO legacy OS" : "Windows 11", quantity: n ? 7 : 15, ownerDepartment: "DEMO department",
        replacementPriority: n ? "HIGH" as const : "LOW" as const, notes: demo, flagged: n === 1, flagReasons: n ? `${demo} Illustrative replacement need.` : null,
      }))), await tx.clientComputeAsset.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.softwareAsset.createMany({ data: missing(["Finance", "Operations", "Collaboration"].map((name, n) => ({
        id: id(`software-${n}`), clientId, siteId: sites[n % 2].id, softwareSystem: `DEMO ${name}`, supplier: "DEMO software supplier",
        deploymentModel: n ? "CLOUD" as const : "ON_PREM" as const, usersLicences: "DEMO 20 users", contractRenewalDate: n ? date("2027-02-01") : null,
        supportStatus: n ? "COMPLETE" as const : "IN_PROGRESS" as const, risksActions: demo,
      })), await tx.softwareAsset.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.cyberControl.createMany({ data: missing(sites.flatMap((site, n) => ["MFA", "EDR", "Email Security", "Local Backup", "Cloud Backup", "Disaster Recovery"].map((controlArea, a) => ({
        id: id(`control-${n}-${a}`), clientId, siteId: site.id, controlArea, partOfBrilliantBasics: true,
        installed: a === 5 ? null : n ? a % 2 === 0 : true, mfaEnabled: a === 0 ? !n : null,
        solutionSupplier: "DEMO security supplier", coverage: n ? "DEMO partial scope" : "DEMO all devices",
        status: a === 5 ? "NOT_STARTED" as const : n ? "IN_PROGRESS" as const : "COMPLETE" as const,
        riskRating: n ? "HIGH" as const : "LOW" as const, evidenceNotes: demo, actionsRequired: n ? "DEMO review coverage." : null,
      }))), await tx.cyberControl.findMany({ where: { clientId }, select: { id: true } })) });
      const questionnaires = sites.flatMap((site, n) => CYBER_QUESTIONNAIRE.filter((_, q) => !n || q % 2 === 0).map((q, i) => ({
        id: id(`question-${n}-${i}`), clientId, siteId: site.id, scopeId: site.id, questionKey: q.key, score: 1 + (i % 5), notes: demo,
      })));
      await tx.cyberAssessmentAnswer.createMany({ data: missing(questionnaires, await tx.cyberAssessmentAnswer.findMany({ where: { clientId }, select: { id: true } })) });
      const assessments = sites.flatMap((site, n) => Object.values(SERVICE_ASSESSMENTS).flatMap(def => def.questions.slice(0, n ? 2 : 8).map((q, a) => ({
        id: id(`assessment-${n}-${def.id}-${a}`), clientId, siteId: site.id, scopeId: site.id, assessmentKey: def.id, questionKey: q.id,
        score: 1 + a % 5, status: ["excellent", "pass", "review", "fail"][a % 4], answer: demo, evidence: demo, notes: demo,
      }))));
      await tx.serviceAssessmentAnswer.createMany({ data: missing(assessments, await tx.serviceAssessmentAnswer.findMany({ where: { clientId }, select: { id: true } })) });
      const catalogue = sites.map((site, n) => ({
        id: id(`bcdr-${n}`), clientId, siteId: site.id, scopeId: site.id, assessmentKey: "backup-business-continuity", questionKey: "__catalogue__",
        answer: JSON.stringify({
          benchmarks: Object.fromEntries(["Critical", "Standard", "Non-critical"].map((category, a) => [category, { locRto: String(2 + a * 2), locRpo: "1", cldRto: String(4 + a * 4), cldRpo: "4", drRto: String(4 + a * 4), drRpo: "4" }])),
          applications: ["Critical", "Standard", "Non-critical"].map((category, a) => ({
            id: id(`bcdr-app-${n}-${a}`), name: `DEMO ${category} application`, description: demo, category, hostModel: a ? "SaaS" : "On-premises",
            critical: a ? "No" : "Yes", unavailable: "DEMO interruption of a fictional business process.", bkProtected: n ? "Partially" : "Yes",
            locAvail: "Yes", cldAvail: n ? "No" : "Yes", drAvail: n ? "No" : "Yes", locTested: "Yes", cldTested: n ? "No" : "Yes",
            drTested: n ? "No" : "Yes", locAchievedRto: n ? "8" : "2", locAchievedRpo: "1", cldAchievedRto: n ? "" : "4", cldAchievedRpo: n ? "" : "4",
            drAchievedRto: n ? "" : "4", drAchievedRpo: n ? "" : "4", tsNotes: demo, findings: demo, recommendations: "DEMO validate fictional recovery exercise.",
          })),
        }), notes: demo,
      }));
      await tx.serviceAssessmentAnswer.createMany({ data: missing(catalogue, await tx.serviceAssessmentAnswer.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.clientService.createMany({ data: missing(SERVICES.map((service, n) => ({
        id: id(`service-${service.key}`), clientId, category: service.category, serviceKey: service.key,
        status: service.category === "MANAGED_IT" ? ["PRESENT", "ABSENT", "UNKNOWN"][n % 3] : ["PLANNED", "IN_PROGRESS", "COMPLETE"][n % 3],
        presenceOverride: service.category === "MANAGED_IT" ? [1, 0, null][n % 3] : null,
        providedByUnleashed: [1, 0, null][n % 3], vendor: "DEMO supplier", product: "DEMO product",
        renewalDate: n % 3 === 0 ? date("2027-01-31") : null, notes: demo,
      })), await tx.clientService.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.clientLicence.createMany({ data: missing(["MICROSOFT", "GOOGLE"].map((platform, n) => ({
        id: id(`licence-${n}`), clientId, platform, licenceType: `DEMO ${platform} licence`, quantity: n ? 5 : 36,
        monthlyCost: n ? null : 0, renewalDate: n ? null : date("2027-03-31"), notes: demo,
      })), await tx.clientLicence.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.runbook.createMany({ data: missing((["BACKUP_RECOVERY", "INCIDENT_RESPONSE", "JOINER_MOVER_LEAVER"] as const).map((category, n) => ({
        id: id(`runbook-${n}`), clientId, category, title: `DEMO ${category}`, owner: actor, lastReviewed: date("2026-12-04"),
        content: `${demo}\n\nIllustrative exercise: record the issue, verify the agreed scope, test with fictional data and capture the outcome. This is not a production procedure.`,
      })), await tx.runbook.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.migrationReadinessItem.createMany({ data: missing(sites.map((site, n) => ({
        id: id(`migration-${n}`), clientId, siteId: site.id, area: "DEMO Microsoft migration", checkName: "DEMO identity readiness",
        status: n ? "REMEDIATION_REQUIRED" as const : "READY" as const, riskRating: n ? "HIGH" as const : "LOW" as const,
        issueFinding: demo, remediationRequired: "DEMO validate test identity configuration.", notes: demo,
      })), await tx.migrationReadinessItem.findMany({ where: { clientId }, select: { id: true } })) });
      const stages = ["FLAGGED", "LIVE_PROJECT", "QUOTING", "FORECAST", "WON", "CLOSED_LOST"];
      const projects = stages.map((pipelineStage, n) => ({
        id: id(`project-${n}`), clientId, siteId: sites[n % 2].id, name: `DEMO ${pipelineStage} project`,
        description: demo, pipelineStage, probability: STAGE_PROBABILITY[pipelineStage], source: "MANUAL",
        status: n === 4 ? "ACTIVE" as const : "PLANNED" as const, owner: actor,
        startDate: date("2026-12-07"), endDate: date("2027-01-29"), expectedClose: date("2026-12-18"),
        closedAt: n > 3 ? date("2026-12-04") : null, contractLengthMonths: 12,
        predictedCommercial: JSON.stringify(parseLeadPrediction({ offering: n % 2 ? "FRACTIONAL_CTO" : "ENGINEERING", termMonths: "12", monthlyCost: n === 0 ? "" : "100", monthlySell: n === 5 ? "50" : "200", upfrontCost: "100", upfrontSell: "250", taxNote: demo })),
      }));
      // Official content is inserted with the new project only, never applied to an existing project on a rerun.
      const official = parseQuoteContent({ termMonths: "12", taxNote: demo, lines: [
        { offering: "ENGINEERING", description: "DEMO one-off project delivery", billing: "UPFRONT", quantity: "1", unitCost: "100", unitSell: "250" },
        { offering: "MANAGED_SERVICE", description: "DEMO monthly support", billing: "MONTHLY", quantity: "1", unitCost: "100", unitSell: "200" },
      ] });
      requireOfficialQuote(official);
      const newProjects = missing(projects, await tx.project.findMany({ where: { clientId }, select: { id: true } }));
      await tx.project.createMany({ data: newProjects.map(project => ({
        ...project, ...(["QUOTING", "FORECAST", "WON"].includes(project.pipelineStage) ? { officialQuoteId: id(`quote-${project.pipelineStage}`), officialCommercial: JSON.stringify(official), commercialRevision: 2 } : {}),
      })) });
      const quoteRows = ["QUOTING", "FORECAST", "WON"].map(stage => ({
        id: id(`quote-${stage}`), projectId: projects.find(p => p.pipelineStage === stage)!.id, clientId, clientLabel: "MASTER TEST",
        title: `DEMO official ${stage} quote`, content: JSON.stringify(official), status: "OFFICIAL", createdBy: actor, appliedAt: date("2026-12-04"),
      }));
      await tx.opportunityQuote.createMany({ data: missing(quoteRows, await tx.opportunityQuote.findMany({ where: { clientId }, select: { id: true } })) });
      const draft = parseQuoteContent({ termMonths: "", taxNote: demo, lines: [{ offering: "ENGINEERING", description: "DEMO blank editable pricing", billing: "UPFRONT", quantity: "1", unitCost: "", unitSell: "" }] });
      await tx.opportunityQuote.createMany({ data: missing([{ id: id("quote-draft"), projectId: projects[1].id, clientId, clientLabel: "MASTER TEST", title: "DEMO incomplete draft quote", content: JSON.stringify(draft), status: "DRAFT", createdBy: actor }], await tx.opportunityQuote.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.opportunityQuote.createMany({ data: missing([{
        id: id("quote-working-revision"), projectId: projects[4].id, clientId, clientLabel: "MASTER TEST",
        title: "DEMO draft revision of official quote", content: JSON.stringify(official), status: "DRAFT", createdBy: actor, previousQuoteId: id("quote-WON"),
      }], await tx.opportunityQuote.findMany({ where: { clientId }, select: { id: true } })) });
      const tasks = projects.flatMap((project, n) => [0, 1, 2].map(a => ({
        id: id(`task-${n}-${a}`), projectId: project.id, title: `DEMO ${a === 2 ? "Unscheduled" : a === 1 ? "Validate" : "Plan"} task`,
        description: demo, groupName: "DEMO delivery", assignee: a === 2 ? null : engineers[a].name, plannedHours: a === 2 ? null : 4 + a * 4,
        status: a === 1 ? "IN_PROGRESS" as const : "TODO" as const, origin: "PRESALES" as const, order: a,
        startDate: a === 2 ? null : date(a === 0 ? "2026-12-07" : "2026-12-09"), dueDate: a === 2 ? null : date(a === 0 ? "2026-12-08" : "2026-12-11"), notes: demo,
      })));
      await tx.projectTask.createMany({ data: missing(tasks, await tx.projectTask.findMany({ where: { projectId: { in: projects.map(p => p.id) } }, select: { id: true } })) });
      const scope = parseScopeContent({ description: demo, deliverables: "DEMO test plan and validation notes.", assumptions: "Fictional isolated test data only.", exclusions: "No real deployment, supplier contract or customer commitment.", pricing: "", tasks: [{ title: "DEMO scope validation", description: demo, hours: 4, engineerKey: engineers[0].key }] });
      assertScopeHandover(scope, clientId);
      await tx.scopeOfWork.createMany({ data: missing([
        { id: id("scope-draft"), clientId, clientLabel: "MASTER TEST", title: "DEMO editable pre-sales scope", content: JSON.stringify(scope), ownerLabel: actor },
        { id: id("scope-handed-over"), clientId, clientLabel: "MASTER TEST", title: "DEMO handed-over scope snapshot", content: JSON.stringify(scope), ownerLabel: actor, opportunityId: projects[4].id, projectId: projects[4].id, status: "HANDED_OVER", revision: 2, handedOverAt: date("2026-12-04") },
      ], await tx.scopeOfWork.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.projectTask.createMany({ data: missing([{
        id: id("scope-task"), projectId: projects[4].id, title: scope.tasks[0].title, description: demo, plannedHours: scope.tasks[0].hours,
        assignee: engineers[0].name, groupName: "Scope of Works: DEMO handed-over scope snapshot", origin: "PRESALES" as const, sourceItemId: id("scope-handed-over"), order: 3,
      }], await tx.projectTask.findMany({ where: { projectId: projects[4].id }, select: { id: true } })) });
      await tx.serviceProblem.createMany({ data: missing([{ id: id("problem-email"), clientId, clientLabel: "MASTER TEST", title: "DEMO recurring email issue", description: demo, createdBy: actor }], await tx.serviceProblem.findMany({ where: { clientId }, select: { id: true } })) });
      const tickets = [
        { suffix: "new", subject: "DEMO New ticket - not triaged", priority: null, kind: "INCIDENT", line: null, start: null, response: null },
        { suffix: "p1", subject: "DEMO P1 overdue email issue", priority: "P1", kind: "INCIDENT", line: "FIRST", start: "2026-12-04T10:00:00Z", response: null },
        { suffix: "p2", subject: "DEMO P2 paused countdown - resumes Monday", priority: "P2", kind: "INCIDENT", line: "SECOND", start: "2026-12-04T17:25:00Z", response: null },
        { suffix: "p3", subject: "DEMO P3 on-time human response", priority: "P3", kind: "INCIDENT", line: "THIRD", start: "2026-12-04T09:00:00Z", response: "2026-12-04T09:30:00Z" },
        { suffix: "p4", subject: "DEMO P4 waiting for response", priority: "P4", kind: "INCIDENT", line: "FIRST", start: "2026-12-04T16:00:00Z", response: null },
        { suffix: "late", subject: "DEMO closed ticket with retained late response", priority: "P1", kind: "INCIDENT", line: "THIRD", start: "2026-12-04T09:00:00Z", response: "2026-12-04T09:30:00Z" },
        { suffix: "change", subject: "DEMO Change - not a support line", priority: "P3", kind: "CHANGE", line: null, start: "2026-12-04T17:00:00Z", response: null },
      ];
      const targets: Record<string, number> = { P1: 15, P2: 60, P3: 240, P4: 1440 };
      const ticketRows = tickets.map(t => {
        const triagedAt = t.start ? new Date(t.start) : null, firstResponseAt = t.response ? new Date(t.response) : null;
        const slaTargetMinutes = t.priority ? targets[t.priority] : null;
        const person = t.line ? engineers[["FIRST", "SECOND", "THIRD"].indexOf(t.line)] : null;
        const due = triagedAt && slaTargetMinutes ? responseDueAt(triagedAt, slaTargetMinutes) : null;
        return {
          id: id(`ticket-${t.suffix}`), clientId, clientLabel: "MASTER TEST", subject: t.subject, description: demo,
          contactName: "DEMO Technical Contact", contactEmail: "technical@master-test.example", kind: t.kind, supportLine: t.line, priority: t.priority,
          status: t.suffix === "late" ? "CLOSED" : firstResponseAt ? "CUSTOMER_CONTACTED" : triagedAt ? "TRIAGED" : "UNTRIAGED",
          engineerKey: person?.key ?? null, engineerLabel: person?.name ?? null, triagedAt, firstResponseAt, slaTargetMinutes,
          responseMinutes: triagedAt && firstResponseAt ? businessMinutesBetween(triagedAt, firstResponseAt) : null,
          breachedAt: due && (firstResponseAt ?? new Date()) > due ? due : null, problemId: ["p1", "p2"].includes(t.suffix) ? id("problem-email") : null,
          createdAt: new Date("2026-12-04T08:45:00Z"),
        };
      });
      await tx.serviceTicket.createMany({ data: missing(ticketRows, await tx.serviceTicket.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.serviceTicketEvent.createMany({ data: missing(ticketRows.flatMap(t => [
        { id: `${t.id}-created`, clientId, ticketId: t.id, type: "CREATED", text: `${demo} Synthetic ticket created for testing. No message was received or sent.`, actor, createdAt: t.createdAt },
        ...(t.triagedAt ? [{ id: `${t.id}-triage`, clientId, ticketId: t.id, type: "TRIAGE", text: `${demo} Synthetic ${t.priority} triage.`, actor, createdAt: t.triagedAt }] : []),
        ...(t.firstResponseAt ? [{ id: `${t.id}-response`, clientId, ticketId: t.id, type: "CUSTOMER_COMMUNICATION", text: `${demo} Synthetic historical diagnostic response - no email sent.`, actor, createdAt: t.firstResponseAt }] : []),
      ]), await tx.serviceTicketEvent.findMany({ where: { clientId }, select: { id: true } })) });
      const currentTickets = await tx.serviceTicket.findMany({ where: { clientId, id: { in: ticketRows.filter(t => t.status !== "CLOSED").map(t => t.id) }, status: { not: "CLOSED" } } });
      const closureEvents = await tx.serviceTicketEvent.findMany({ where: { clientId, type: "STATUS", text: { contains: "CLOSED" } }, select: { ticketId: true } });
      const unknownClosure = new Set(closureEvents.map(event => event.ticketId));
      const clockRows = currentTickets.flatMap(ticket => {
        if (!ticket.triagedAt || !ticket.priority || !(ticket.priority in RESOLUTION_TARGETS) || unknownClosure.has(ticket.id)) return [];
        return [{ ticketId: ticket.id, clientId, triagedAt: ticket.triagedAt, targetMinutes: RESOLUTION_TARGETS[ticket.priority as keyof typeof RESOLUTION_TARGETS], pauses: "[]" }];
      });
      const existingClocks = new Set((await tx.serviceResolutionClock.findMany({ where: { clientId }, select: { ticketId: true } })).map(clock => clock.ticketId));
      await tx.serviceResolutionClock.createMany({ data: clockRows.filter(clock => !existingClocks.has(clock.ticketId)) });
      const resolutionTickets = ["closed", "reopened"].map((state, n) => ({
        id: id(`ticket-resolution-${state}`), clientId, clientLabel: "MASTER TEST", subject: `DEMO internal resolution missed / ${state}`,
        description: demo, kind: "INCIDENT", supportLine: "THIRD", priority: "P1", status: n ? "IN_PROGRESS" : "CLOSED",
        engineerKey: engineers[2].key, engineerLabel: engineers[2].name, triagedAt: new Date("2026-12-04T09:00:00Z"),
        slaTargetMinutes: 15, firstResponseAt: new Date("2026-12-04T09:05:00Z"), responseMinutes: 5,
      }));
      const newResolutionTickets = missing(resolutionTickets, await tx.serviceTicket.findMany({ where: { clientId }, select: { id: true } }));
      await tx.serviceTicket.createMany({ data: newResolutionTickets });
      await tx.serviceResolutionClock.createMany({ data: newResolutionTickets.map(ticket => ({
        ticketId: ticket.id, clientId, triagedAt: ticket.triagedAt, targetMinutes: 60, breachedAt: new Date("2026-12-04T10:00:00Z"),
        pauses: JSON.stringify([{ closedAt: "2026-12-04T10:05:00.000Z", reopenedAt: ticket.status === "CLOSED" ? null : "2026-12-04T14:00:00.000Z" }]),
      })) });
      await tx.serviceTicketEvent.createMany({ data: newResolutionTickets.flatMap(ticket => [
        { id: `${ticket.id}-triaged`, clientId, ticketId: ticket.id, type: "TRIAGE", text: `${demo} Synthetic P1 triage; response 15 minutes, INTERNAL resolution 60 minutes.`, actor, createdAt: ticket.triagedAt },
        { id: `${ticket.id}-responded`, clientId, ticketId: ticket.id, type: "CUSTOMER_COMMUNICATION", text: `${demo} Synthetic on-time response; no email sent.`, actor, createdAt: ticket.firstResponseAt },
        { id: `${ticket.id}-closed`, clientId, ticketId: ticket.id, type: "STATUS", text: `${demo} Synthetic closure with missed internal target; response remains on time.`, actor, createdAt: new Date("2026-12-04T10:05:00Z") },
        ...(ticket.status !== "CLOSED" ? [{ id: `${ticket.id}-reopened`, clientId, ticketId: ticket.id, type: "REOPEN_REASON", text: `${demo} Synthetic recurrence; closed time excluded, prior 65 minutes/breach retained.`, actor, createdAt: new Date("2026-12-04T14:00:00Z") }] : []),
      ]) });
      await tx.activity.createMany({ data: missing([{ id: id("activity-note"), clientId, contactId: id("contact-0"), type: "NOTE", subject: "DEMO test account guide", body: demo, owner: actor }, { id: id("activity-task"), clientId, projectId: projects[4].id, type: "TASK", subject: "DEMO review next milestone", body: demo, dueAt: date("2026-12-11"), owner: actor }], await tx.activity.findMany({ where: { clientId }, select: { id: true } })) });
      await tx.marketingDraft.createMany({ data: missing(MARKETING_TOOLS.map(tool => ({
        id: id(`marketing-${tool.key}`), clientId, clientLabel: "MASTER TEST", toolKey: tool.key, title: `DEMO ${tool.title}`, ownerLabel: actor,
        content: JSON.stringify(Object.fromEntries(tool.sections.flatMap(section => section.fields.map(field => [field.key, `${demo}\nEditable ${field.label.toLowerCase()} for this test Client.`])))),
      })), await tx.marketingDraft.findMany({ where: { clientId }, select: { id: true } })) });
      const proposal = MARKETING_TOOLS.find(tool => tool.key === "proposals")!;
      const proposalContent = JSON.stringify(Object.fromEntries(proposal.sections.flatMap(section => section.fields.map(field => [field.key, `${demo}\nDEMO finalised ${field.label.toLowerCase()}.`]))));
      await tx.marketingDraft.createMany({ data: missing([
        { id: id("proposal-final"), clientId, clientLabel: "MASTER TEST", toolKey: "proposals", title: "DEMO immutable final proposal", ownerLabel: actor, content: proposalContent, status: "FINALISED", finalisedAt: date("2026-12-04") },
        { id: id("proposal-revision"), clientId, clientLabel: "MASTER TEST", toolKey: "proposals", title: "DEMO proposal working revision", ownerLabel: actor, content: proposalContent, status: "DRAFT", basedOnId: id("proposal-final") },
      ], await tx.marketingDraft.findMany({ where: { clientId }, select: { id: true } })) });
      const profile = await tx.userProfile.findFirst({ where: { role: "CEO" }, orderBy: { createdAt: "asc" }, select: { id: true } }) ?? await tx.userProfile.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
      if (!profile) throw new Error("The existing current-profile display record is required; no staff user will be created.");
      const recordKey = id("manual-lead");
      if (!await tx.leadReview.findUnique({ where: { profileId_recordKey: { profileId: profile.id, recordKey } } })) {
        await tx.leadReview.create({ data: {
          profileId: profile.id, recordKey, sourceKind: "COMPANY", organisationName: "MASTER TEST - DEMO manually recorded lead", title: demo,
          dateBasis: "DEMO manual fixture, not a retrieved Companies House/LinkedIn/tender result", status: "REVIEWED", checkedOn: date("2026-12-04"),
          predictedCommercial: projects[1].predictedCommercial, opportunityId: projects[1].id, convertedAt: date("2026-12-04"),
        } });
      }
      const renewalFacts = parseRenewalFacts({ name: "DEMO licence expiry and notice", endDate: "2027-03-31", noticeValue: "1", noticeUnit: "MONTHS", owner: actor, nextAction: "DEMO review notice before 28 February.", source: demo });
      await tx.renewalPlanSnapshot.createMany({ data: missing([{ id: id("renewal-1"), clientId, sourceKey: `licence:${id("licence-0")}`, revision: 1, content: JSON.stringify(renewalFacts), actor }], await tx.renewalPlanSnapshot.findMany({ where: { clientId }, select: { id: true } })) });
      const actualRows = [
        parseActualFacts({ basis: "UPFRONT", periodKey: "", asOfDate: "2026-12-05", labourCost: "80", supplierCost: "40", otherCost: "", revenue: "250", source: demo }),
        parseActualFacts({ basis: "UPFRONT", periodKey: "", asOfDate: "2026-12-05", labourCost: "80", supplierCost: "40", otherCost: "0", revenue: "250", source: demo }),
        parseActualFacts({ basis: "MONTHLY", periodKey: "2026-12", asOfDate: "2026-12-05", labourCost: "100", supplierCost: "150", otherCost: "0", revenue: "200", source: demo }),
        parseActualFacts({ basis: "DELIVERY_TO_DATE", periodKey: "", asOfDate: "2026-12-05", labourCost: "180", supplierCost: "190", otherCost: "0", revenue: "450", source: demo }),
      ].map((content, n) => ({ id: id(`actual-${n}`), clientId, projectId: projects[4].id, basis: content.basis, periodKey: content.periodKey, revision: n === 1 ? 2 : 1, content: JSON.stringify(content), quoteSnapshot: JSON.stringify(official), quoteId: id("quote-WON"), actor }));
      await tx.projectActualSnapshot.createMany({ data: missing(actualRows, await tx.projectActualSnapshot.findMany({ where: { clientId }, select: { id: true } })) });
    }, { maxWait: 10000, timeout: 60000 });
    console.log(JSON.stringify({ clientId, name: "MASTER TEST", synthetic: true, additionsOnly: true, contactsOperational: false, externalActivity: false }));
  } finally {
    await db.$disconnect();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
