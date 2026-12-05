/**
 * Demo data for the Align IQ client record: contacts, current services,
 * licensing, activity, service-reporting readings and pipeline stages.
 *
 * Only touches the invented demo clients created by seed.ts and
 * enrich-demo-data.ts. Never run against real client data.
 *
 *   npm run demo:platform
 */
import { PrismaClient } from "@prisma/client";
import { assessHealth } from "../lib/integrations/health";
import type { VendorKey, VendorMetrics } from "../lib/integrations/types";
import { STAGE_PROBABILITY } from "../lib/platform-constants";

const prisma = new PrismaClient();

type Posture = "strong" | "mixed" | "risk";

const DEMO_CLIENTS: Record<string, { posture: Posture; domain: string; people: [string, string, string][] }> = {
  "Acme Manufacturing Ltd": {
    posture: "mixed",
    domain: "acme.local",
    people: [["Jane", "Cooper", "IT Manager"], ["Marcus", "Bell", "Finance Director"], ["Priya", "Shah", "Operations Director"]],
  },
  "Contoso Retail Group": {
    posture: "risk",
    domain: "contoso.local",
    people: [["Alex", "Rivera", "Ops Director"], ["Sam", "Okafor", "Head of IT"], ["Lena", "Fischer", "CFO"]],
  },
  "Test Child 1": {
    posture: "strong",
    domain: "testchild1.local",
    people: [["Olivia", "Grant", "Managing Partner"], ["Tom", "Hughes", "Practice Manager"], ["Ruth", "Adeyemi", "IT Lead"]],
  },
  "Test Child 2": {
    posture: "mixed",
    domain: "testchild2.local",
    people: [["Daniel", "Price", "Manufacturing IT Lead"], ["Sophie", "Turner", "Managing Director"], ["Kieran", "Walsh", "Finance Manager"], ["Amira", "Haddad", "HR Manager"]],
  },
  "Test Child 3": {
    posture: "risk",
    domain: "testchild3.local",
    people: [["Helen", "Moss", "Practice Director"], ["Raj", "Patel", "IT Coordinator"], ["Chloe", "Evans", "Compliance Lead"]],
  },
};

// Deterministic pseudo-random so the demo looks the same every run.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const between = (a: number, b: number) => Math.round(a + rand() * (b - a));
const daysFromNow = (d: number) => new Date(Date.now() + d * 864e5);

const SERVICE_PLANS: Record<Posture, Record<string, [string, string?, string?]>> = {
  strong: {
    "ai-copilot-adoption": ["COMPLETE"], "ai-data-readiness": ["COMPLETE"], "backup-business-continuity": ["COMPLETE"], "msp-it-services-evaluation": ["IN_PROGRESS"],
    "cto-foundations": ["COMPLETE"], "cyber-essentials-full": ["COMPLETE"], "cyber-essentials-plus": ["IN_PROGRESS"], "m365-hardening": ["COMPLETE"], "core-it-policy": ["PLANNED"],
    "core-it-support": ["UNLEASHED"], rmm: ["UNLEASHED", "NinjaOne"], "m365-backup": ["UNLEASHED", "Acronis", "Cyber Protect Cloud"], edr: ["UNLEASHED", "Microsoft", "Defender for Business"],
    "email-security": ["UNLEASHED", "Microsoft", "Defender for Office 365"], ispm: ["UNLEASHED", "Acronis"], xdr: ["THIRD_PARTY", "SentinelOne"], mdr: ["NONE"],
    "security-awareness-training": ["UNLEASHED", "CyberSmart"], "local-backup": ["UNLEASHED", "Acronis"], "cloud-backup": ["UNLEASHED", "Acronis"], "disaster-recovery": ["THIRD_PARTY", "Datto"],
  },
  mixed: {
    "ai-copilot-adoption": ["IN_PROGRESS"], "backup-business-continuity": ["COMPLETE"], "msp-it-services-evaluation": ["PLANNED"],
    "cto-foundations": ["COMPLETE"], "cyber-essentials-full": ["IN_PROGRESS"], "m365-hardening": ["PLANNED"],
    "core-it-support": ["UNLEASHED"], rmm: ["UNLEASHED", "NinjaOne"], "m365-backup": ["THIRD_PARTY", "Veeam", "Backup for M365"], edr: ["THIRD_PARTY", "Sophos", "Intercept X"],
    "email-security": ["THIRD_PARTY", "Mimecast"], ispm: ["NONE"], xdr: ["NONE"], mdr: ["NONE"],
    "security-awareness-training": ["NONE"], "local-backup": ["IN_HOUSE", "Synology"], "cloud-backup": ["UNLEASHED", "Acronis"], "disaster-recovery": ["NONE"],
  },
  risk: {
    "msp-it-services-evaluation": ["IN_PROGRESS"], "cto-foundations": ["IN_PROGRESS"],
    "core-it-support": ["THIRD_PARTY", "Local MSP"], rmm: ["THIRD_PARTY", "Datto RMM"], "m365-backup": ["NONE"], edr: ["IN_HOUSE", "Windows Defender (free)"],
    "email-security": ["NONE"], ispm: ["NONE"], xdr: ["NONE"], mdr: ["NONE"],
    "security-awareness-training": ["NONE"], "local-backup": ["IN_HOUSE", "USB drives"], "cloud-backup": ["NONE"], "disaster-recovery": ["NONE"],
  },
};

const CATEGORY: Record<string, string> = {
  "ai-copilot-adoption": "FRACTIONAL_CTO", "ai-data-readiness": "FRACTIONAL_CTO", "backup-business-continuity": "FRACTIONAL_CTO", "msp-it-services-evaluation": "FRACTIONAL_CTO",
  "cto-foundations": "FRACTIONAL_CISO", "cyber-essentials-full": "FRACTIONAL_CISO", "cyber-essentials-plus": "FRACTIONAL_CISO", "iso-27001": "FRACTIONAL_CISO", "m365-hardening": "FRACTIONAL_CISO", "core-it-policy": "FRACTIONAL_CISO",
};

const LICENCES: Record<Posture, [string, string, number, number][]> = {
  strong: [["MICROSOFT", "Microsoft 365 Business Premium", 48, 18.1], ["MICROSOFT", "Microsoft 365 Copilot", 10, 25.1], ["MICROSOFT", "Exchange Online Plan 1", 6, 3.3]],
  mixed: [["MICROSOFT", "Microsoft 365 Business Standard", 62, 10.3], ["MICROSOFT", "Microsoft 365 Business Basic", 11, 5], ["MICROSOFT", "Intune Plan 1", 20, 6.6]],
  risk: [["GOOGLE", "Google Workspace Business Standard", 85, 11], ["MICROSOFT", "Office 365 E1", 22, 8.3]],
};

function metricsFor(vendor: VendorKey, posture: Posture, day: number): VendorMetrics[VendorKey] {
  // Gentle improvement over 90 days (day 0 = oldest) with some noise.
  const drift = (day / 90) * (posture === "risk" ? 6 : 10);
  const n = () => between(-3, 3);
  const base = { strong: 1, mixed: 0.5, risk: 0 }[posture];
  switch (vendor) {
    case "DEFENDER": {
      const total = between(60, 130);
      return {
        secureScorePct: Math.min(95, Math.round(42 + base * 34 + drift + n())),
        activeIncidents: posture === "risk" ? between(1, 3) : posture === "mixed" ? between(0, 1) : 0,
        highSeverityAlerts: posture === "risk" ? between(3, 8) : between(0, 2),
        devicesOnboarded: Math.round(total * (0.75 + base * 0.24)),
        devicesTotal: total,
        criticalVulnerabilities: posture === "risk" ? between(6, 14) : between(0, 4),
      };
    }
    case "ACRONIS": {
      const total = between(12, 40);
      return {
        protectedWorkloads: Math.round(total * (0.7 + base * 0.3)),
        totalWorkloads: total,
        backupSuccessRatePct: Math.min(100, Math.round(78 + base * 21 + drift / 3 + n())),
        failedJobs24h: posture === "strong" ? 0 : between(1, 4),
        hoursSinceLastGoodBackup: posture === "risk" ? between(30, 70) : between(2, 14),
        storageUsedTb: Number((between(20, 120) / 10).toFixed(1)),
      };
    }
    case "CYBERSMART": {
      const total = between(40, 120);
      return {
        ceStatus: posture === "strong" ? "CERTIFIED" : posture === "mixed" ? "IN_PROGRESS" : "EXPIRED",
        ceExpiry: posture === "strong" ? daysFromNow(210).toISOString() : posture === "risk" ? daysFromNow(-40).toISOString() : null,
        compliantDevices: Math.round(total * Math.min(0.99, 0.6 + base * 0.35 + drift / 200)),
        totalDevices: total,
        policiesAcceptedPct: Math.round(55 + base * 40),
        outstandingActions: posture === "strong" ? between(0, 3) : between(6, 18),
      };
    }
    case "HALOPSA":
      return {
        openTickets: posture === "risk" ? between(22, 40) : between(4, 16),
        slaBreaches30d: posture === "risk" ? between(4, 7) : posture === "mixed" ? between(0, 2) : 0,
        avgResolutionHours: posture === "risk" ? between(18, 30) : between(4, 10),
        csatPct: Math.round(78 + base * 18 + n()),
      };
  }
}

const STAGE_CYCLE = ["FLAGGED", "LIVE_PROJECT", "QUOTING", "FORECAST", "WON", "LIVE_PROJECT", "QUOTING", "CLOSED_LOST", "FORECAST"];

async function main() {
  const clients = await prisma.client.findMany({ where: { name: { in: Object.keys(DEMO_CLIENTS) } } });
  if (!clients.length) throw new Error("No demo clients found. Run the seed and demo:enrich first.");
  const ids = clients.map((c) => c.id);
  const owners = (await prisma.userProfile.findMany({ select: { name: true } })).map((p) => p.name);

  await prisma.$transaction([
    prisma.activity.deleteMany({ where: { clientId: { in: ids } } }),
    prisma.contact.deleteMany({ where: { clientId: { in: ids } } }),
    prisma.clientService.deleteMany({ where: { clientId: { in: ids } } }),
    prisma.clientLicence.deleteMany({ where: { clientId: { in: ids } } }),
    prisma.integrationSnapshot.deleteMany({ where: { clientId: { in: ids } } }),
    prisma.integrationConnection.deleteMany({ where: { clientId: { in: ids } } }),
    prisma.project.deleteMany({ where: { clientId: { in: ids }, source: "SERVICE_GAP" } }),
  ]);

  for (const client of clients) {
    const cfg = DEMO_CLIENTS[client.name];
    console.log(`Demo platform data for ${client.name}...`);

    const contacts = [];
    for (const [i, [first, last, title]] of cfg.people.entries()) {
      contacts.push(
        await prisma.contact.create({
          data: {
            clientId: client.id,
            firstName: first,
            lastName: last,
            jobTitle: title,
            email: `${first}.${last}@${cfg.domain}`.toLowerCase(),
            phone: `01${between(100, 999)} ${between(100, 999)} ${between(1000, 9999)}`,
            isPrimary: i === 0,
            marketingOptIn: i !== 2,
          },
        })
      );
    }

    for (const [key, [status, vendor, product]] of Object.entries(SERVICE_PLANS[cfg.posture])) {
      await prisma.clientService.create({
        data: {
          clientId: client.id,
          serviceKey: key,
          category: CATEGORY[key] ?? "MANAGED_IT",
          status,
          vendor: vendor ?? null,
          product: product ?? null,
          renewalDate: CATEGORY[key] ? null : status === "THIRD_PARTY" ? daysFromNow(between(30, 300)) : null,
        },
      });
    }

    for (const [platform, licenceType, quantity, monthlyCost] of LICENCES[cfg.posture]) {
      await prisma.clientLicence.create({
        data: { clientId: client.id, platform, licenceType, quantity, monthlyCost, renewalDate: daysFromNow(between(20, 320)) },
      });
    }

    const notes: [string, string, number, boolean?][] = [
      ["MEETING", "Quarterly account review", -6],
      ["CALL", "Discussed backup gaps raised in the BCDR workshop", -12],
      ["EMAIL", "Sent Cyber Essentials readiness summary", -20],
      ["NOTE", "Finance want budget figures before April board meeting", -27],
      ["TASK", "Send quote for EDR consolidation", 7, false],
      ["TASK", "Book M365 hardening workshop", -2, true],
    ];
    for (const [type, subject, days, completed] of notes) {
      await prisma.activity.create({
        data: {
          clientId: client.id,
          type,
          subject,
          owner: owners[between(0, owners.length - 1)] ?? null,
          contactId: contacts[between(0, contacts.length - 1)].id,
          occurredAt: daysFromNow(Math.min(0, days)),
          dueAt: type === "TASK" ? daysFromNow(days) : null,
          completed: completed ?? false,
        },
      });
    }

    for (const vendor of ["DEFENDER", "ACRONIS", "CYBERSMART", "HALOPSA"] as VendorKey[]) {
      await prisma.integrationConnection.create({
        data: { clientId: client.id, vendor, externalId: `demo-${vendor.toLowerCase()}-${client.id.slice(-6)}`, lastSyncAt: new Date(), lastSyncStatus: "Demo data" },
      });
      for (let day = 0; day <= 90; day += 3) {
        const metrics = metricsFor(vendor, cfg.posture, day);
        const health = assessHealth(vendor, metrics);
        await prisma.integrationSnapshot.create({
          data: {
            clientId: client.id,
            vendor,
            capturedAt: daysFromNow(day - 90),
            status: health.status,
            score: health.score,
            metrics: JSON.stringify(metrics),
            isDemo: true,
          },
        });
      }
    }

    const projects = await prisma.project.findMany({ where: { clientId: client.id }, orderBy: { createdAt: "asc" } });
    for (const [i, p] of projects.entries()) {
      const stage = STAGE_CYCLE[(i + client.name.length) % STAGE_CYCLE.length];
      await prisma.project.update({
        where: { id: p.id },
        data: {
          pipelineStage: stage,
          probability: STAGE_PROBABILITY[stage],
          expectedClose: daysFromNow(between(10, 150)),
          owner: owners[between(0, owners.length - 1)] ?? null,
          source: p.source === "MANUAL" ? (i % 3 === 0 ? "MANUAL" : "ASSESSMENT") : p.source,
          closedAt: stage === "WON" || stage === "CLOSED_LOST" ? daysFromNow(-between(5, 60)) : null,
          capExCost: p.capExCost ?? between(4, 60) * 500,
          monthlyCost: p.monthlyCost ?? (i % 2 ? between(2, 30) * 25 : null),
        },
      });
    }

    // A couple of service-gap opportunities so the source shows up.
    const gaps = Object.entries(SERVICE_PLANS[cfg.posture]).filter(([k, [s]]) => !CATEGORY[k] && s !== "UNLEASHED").slice(0, 2);
    for (const [j, [key, [status, vendor]]] of gaps.entries()) {
      const label = key.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).replace("M365", "365").replace("Edr", "EDR").replace("Rmm", "RMM");
      const stage = j === 0 ? "QUOTING" : "FLAGGED";
      await prisma.project.create({
        data: {
          clientId: client.id,
          parentAccountId: client.parentAccountId,
          name: status === "THIRD_PARTY" ? `Move ${label} to Unleashed` : `Introduce ${label}`,
          description: vendor ? `Currently with ${vendor}.` : `No ${label} in place today.`,
          pipelineStage: stage,
          probability: STAGE_PROBABILITY[stage],
          source: "SERVICE_GAP",
          expectedClose: daysFromNow(between(20, 90)),
          owner: owners[0] ?? null,
          capExCost: between(2, 10) * 250,
          monthlyCost: between(4, 20) * 30,
        },
      });
    }
  }
  console.log("Demo platform data complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
