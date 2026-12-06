import { PrismaClient } from "@prisma/client";
import { recomputeAllAssessments } from "../lib/assessment";

const prisma = new PrismaClient();

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main() {
  console.log("Seeding database...");

  // Clean slate for repeatable seeding
  await prisma.projectTask.deleteMany();
  await prisma.project.deleteMany();
  await prisma.migrationReadinessItem.deleteMany();
  await prisma.cyberControl.deleteMany();
  await prisma.softwareAsset.deleteMany();
  await prisma.clientComputeAsset.deleteMany();
  await prisma.networkAsset.deleteMany();
  await prisma.dataInfraAsset.deleteMany();
  await prisma.client.deleteMany();
  await prisma.userProfile.deleteMany();

  await prisma.userProfile.create({
    data: {
      name: "Example Executive",
      email: "ceo@projectalignment.local",
      role: "CEO",
    },
  });

  const alyshaProfile = await prisma.userProfile.create({
    data: {
      name: "Alysha FH",
      email: "alysha.fh@projectalignment.local",
      role: "ACCOUNT_MANAGER",
    },
  });

  const richardProfile = await prisma.userProfile.create({
    data: {
      name: "Richard W",
      email: "richard.w@projectalignment.local",
      role: "ACCOUNT_MANAGER",
    },
  });

  await prisma.userProfile.create({
    data: {
      name: "Jason B",
      email: "jason.b@projectalignment.local",
      role: "ACCOUNT_MANAGER",
    },
  });

  const acme = await prisma.client.create({
    data: {
      name: "Acme Manufacturing Ltd",
      contact: "Jane Cooper (IT Manager)",
      contactEmail: "jane.cooper@acme.local",
      contactPhone: "0161 555 0148",
      address: "Unit 4, Greystone Industrial Estate, Manchester, M23 8AB",
      userCount: 86,
      mailboxCount: 94,
      auditDate: daysFromNow(-14),
      auditor: "R. Simmons",
      notes: "Initial full-scope IT audit ahead of planned cloud migration.",
      accountManagerId: alyshaProfile.id,
    },
  });

  const contoso = await prisma.client.create({
    data: {
      name: "Contoso Retail Group",
      contact: "Alex Rivera (Ops Director)",
      contactEmail: "alex.rivera@contoso.local",
      contactPhone: "0113 555 0182",
      address: "47 Wellington Street, Leeds, LS1 4DL",
      userCount: 132,
      mailboxCount: 147,
      auditDate: daysFromNow(-3),
      auditor: "R. Simmons",
      notes: "Follow-up audit after Q2 security incident.",
      accountManagerId: richardProfile.id,
    },
  });

  // ---------- Data Infrastructure ----------
  await prisma.dataInfraAsset.createMany({
    data: [
      {
        clientId: acme.id,
        assetId: "SRV-001",
        serverName: "ACME-DC01",
        physicalVirtual: "PHYSICAL",
        manufacturer: "Dell",
        model: "PowerEdge R740",
        serialNumber: "DL7401234",
        osHypervisor: "Windows Server 2019",
        roleWorkload: "Domain Controller / DNS",
        location: "HQ Server Room",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(400),
        endOfSupport: daysFromNow(900),
        endOfServiceLife: daysFromNow(1200),
      },
      {
        clientId: acme.id,
        assetId: "SRV-002",
        serverName: "ACME-HYP01",
        physicalVirtual: "PHYSICAL",
        manufacturer: "HPE",
        model: "ProLiant DL380 Gen9",
        serialNumber: "HP9988771",
        osHypervisor: "VMware ESXi 6.5",
        roleWorkload: "Virtualization Host",
        location: "HQ Server Room",
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-120),
        endOfSupport: daysFromNow(-30),
        endOfServiceLife: daysFromNow(200),
      },
      {
        clientId: acme.id,
        assetId: "SRV-003",
        serverName: "ACME-FILE01",
        physicalVirtual: "VIRTUAL",
        manufacturer: "N/A",
        model: "VM",
        serialNumber: "N/A",
        osHypervisor: "Windows Server 2022",
        roleWorkload: "File & Print Server",
        location: "ACME-HYP01",
        warrantyStatus: "UNKNOWN",
        endOfSupport: daysFromNow(1400),
      },
      {
        clientId: contoso.id,
        assetId: "SRV-101",
        serverName: "CTS-SQL01",
        physicalVirtual: "PHYSICAL",
        manufacturer: "Dell",
        model: "PowerEdge R640",
        serialNumber: "DL6401111",
        osHypervisor: "Windows Server 2016",
        roleWorkload: "SQL Server - EPOS DB",
        location: "Distribution Centre",
        warrantyStatus: "END_OF_SUPPORT",
        warrantyExpiry: daysFromNow(-10),
        endOfSupport: daysFromNow(-5),
        endOfServiceLife: daysFromNow(365),
      },
    ],
  });

  // ---------- Network & WiFi ----------
  await prisma.networkAsset.createMany({
    data: [
      {
        clientId: acme.id,
        assetId: "NET-001",
        assetType: "CORE_SWITCH",
        name: "ACME-CORE-SW01",
        manufacturer: "Cisco",
        model: "Catalyst 9300",
        serialNumber: "CS9300001",
        firmwareVersion: "17.6.4",
        portCount: 48,
        poe: true,
        location: "HQ Comms Room",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(600),
        endOfSupport: daysFromNow(1500),
        endOfServiceLife: daysFromNow(1800),
      },
      {
        clientId: acme.id,
        assetId: "NET-002",
        assetType: "FIREWALL",
        name: "ACME-FW01",
        manufacturer: "Fortinet",
        model: "FortiGate 60F",
        serialNumber: "FG60F5522",
        firmwareVersion: "6.4.2",
        portCount: 10,
        poe: false,
        location: "HQ Comms Room",
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-60),
        endOfSupport: daysFromNow(-60),
        endOfServiceLife: daysFromNow(90),
      },
      {
        clientId: acme.id,
        assetId: "NET-003",
        assetType: "WIFI_AP",
        name: "ACME-AP-FLOOR1",
        manufacturer: "Ubiquiti",
        model: "UniFi U6-Pro",
        serialNumber: "UB6PRO0091",
        firmwareVersion: "6.5.55",
        portCount: 1,
        poe: true,
        location: "1st Floor Office",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(700),
      },
      {
        clientId: contoso.id,
        assetId: "NET-101",
        assetType: "EDGE_SWITCH",
        name: "CTS-EDGE-SW01",
        manufacturer: "Netgear",
        model: "GS724T",
        serialNumber: "NG724T778",
        firmwareVersion: "6.0.1",
        portCount: 24,
        poe: true,
        location: "Distribution Centre",
        warrantyStatus: "END_OF_SERVICE_LIFE",
        endOfServiceLife: daysFromNow(-200),
      },
    ],
  });

  // ---------- Client Compute ----------
  await prisma.clientComputeAsset.createMany({
    data: [
      {
        clientId: acme.id,
        deviceCategory: "Desktop",
        manufacturer: "Dell",
        model: "OptiPlex 7090",
        operatingSystem: "Windows 11 Pro",
        quantity: 24,
        ownerDepartment: "Manufacturing Floor",
        location: "HQ",
        assetTag: "ACME-DSK-001..024",
        serialNumber: "Various",
        warrantyStatus: "IN_WARRANTY",
        warrantyExpiry: daysFromNow(500),
        replacementPriority: "LOW",
        notes: "Recently refreshed fleet.",
      },
      {
        clientId: acme.id,
        deviceCategory: "Laptop",
        manufacturer: "Lenovo",
        model: "ThinkPad T480",
        operatingSystem: "Windows 10 Pro",
        quantity: 12,
        ownerDepartment: "Sales & Admin",
        location: "HQ / Remote",
        assetTag: "ACME-LAP-001..012",
        serialNumber: "Various",
        warrantyStatus: "EXPIRED",
        warrantyExpiry: daysFromNow(-90),
        replacementPriority: "HIGH",
        notes: "Windows 10 EOL approaching; recommend refresh to Windows 11 devices.",
      },
      {
        clientId: contoso.id,
        deviceCategory: "POS Terminal",
        manufacturer: "Toshiba",
        model: "TCx 700",
        operatingSystem: "Windows 10 IoT",
        quantity: 18,
        ownerDepartment: "Retail Stores",
        location: "All Stores",
        assetTag: "CTS-POS-001..018",
        serialNumber: "Various",
        warrantyStatus: "END_OF_SUPPORT",
        replacementPriority: "CRITICAL",
        notes: "Vendor has announced end of support; urgent replacement plan needed.",
      },
    ],
  });

  // ---------- Software ----------
  await prisma.softwareAsset.createMany({
    data: [
      {
        clientId: acme.id,
        softwareSystem: "Microsoft 365",
        category: "Productivity",
        supplier: "Microsoft",
        purpose: "Email, collaboration, file storage",
        deploymentModel: "CLOUD",
        usersLicences: "40 x Business Premium",
        owner: "IT Manager",
        contractRenewalDate: daysFromNow(200),
        supportStatus: "COMPLETE",
        dataHeld: "Email, documents, Teams chats",
      },
      {
        clientId: acme.id,
        softwareSystem: "Sage 200 ERP",
        category: "Finance/ERP",
        supplier: "Sage",
        purpose: "Finance, stock, manufacturing MRP",
        deploymentModel: "ON_PREM",
        usersLicences: "15 named users",
        owner: "Finance Director",
        contractRenewalDate: daysFromNow(45),
        supportStatus: "IN_PROGRESS",
        dataHeld: "Financial records, customer/supplier data",
        risksActions: "Renewal due within 90 days; confirm budget approval.",
      },
      {
        clientId: contoso.id,
        softwareSystem: "Legacy EPOS System",
        category: "Retail/POS",
        supplier: "RetailTech Ltd",
        purpose: "Point of sale, inventory",
        deploymentModel: "ON_PREM",
        usersLicences: "18 terminal licences",
        owner: "Ops Director",
        contractRenewalDate: daysFromNow(-15),
        supportStatus: "BLOCKED",
        dataHeld: "Transaction data, customer loyalty data",
        risksActions: "Vendor contract lapsed; renewal blocked pending vendor negotiation.",
      },
    ],
  });

  // ---------- Cyber Security Controls ----------
  await prisma.cyberControl.createMany({
    data: [
      {
        clientId: acme.id,
        controlArea: "Endpoint Protection / EDR",
        installed: true,
        solutionSupplier: "Microsoft Defender for Business",
        coverage: "All endpoints",
        mfaEnabled: true,
        adminOwner: "IT Manager",
        lastTestedReviewed: daysFromNow(-30),
        renewalExpiryDate: daysFromNow(200),
        status: "COMPLETE",
        riskRating: "LOW",
        evidenceNotes: "Deployed via Intune, verified reporting active.",
      },
      {
        clientId: acme.id,
        controlArea: "Email Security / Anti-Phishing",
        installed: false,
        solutionSupplier: null,
        coverage: "None",
        mfaEnabled: false,
        adminOwner: "IT Manager",
        status: "NOT_STARTED",
        riskRating: "HIGH",
        evidenceNotes: "No dedicated email security gateway beyond default M365 filtering.",
        actionsRequired: "Implement dedicated anti-phishing/impersonation protection.",
      },
      {
        clientId: acme.id,
        controlArea: "Backup & Disaster Recovery",
        installed: true,
        solutionSupplier: "Veeam",
        coverage: "Servers only (no endpoint backup)",
        mfaEnabled: false,
        adminOwner: "IT Manager",
        lastTestedReviewed: daysFromNow(-400),
        status: "BLOCKED",
        riskRating: "CRITICAL",
        evidenceNotes: "Backup restore test overdue by over a year.",
        actionsRequired: "Perform restore test immediately; extend coverage to endpoints.",
      },
      {
        clientId: contoso.id,
        controlArea: "Multi-Factor Authentication",
        installed: true,
        solutionSupplier: "Microsoft Entra ID",
        coverage: "Admins only",
        mfaEnabled: true,
        adminOwner: "Ops Director",
        lastTestedReviewed: daysFromNow(-60),
        status: "IN_PROGRESS",
        riskRating: "MEDIUM",
        evidenceNotes: "MFA enforced for admins; standard users not yet enrolled.",
        actionsRequired: "Roll out MFA to all staff accounts.",
      },
    ],
  });

  // ---------- Migration Readiness ----------
  await prisma.migrationReadinessItem.createMany({
    data: [
      {
        clientId: acme.id,
        area: "Identity",
        checkName: "Active Directory to Entra ID sync readiness",
        sourcePlatform: "On-prem AD DS",
        requiredEvidence: "AD health check report, UPN alignment",
        owner: "IT Manager",
        status: "READY",
        riskRating: "LOW",
        notes: "AD Connect prerequisites verified.",
      },
      {
        clientId: acme.id,
        area: "Data",
        checkName: "File server data migration to SharePoint/OneDrive",
        sourcePlatform: "ACME-FILE01",
        requiredEvidence: "Data volume report, permissions mapping",
        owner: "IT Manager",
        status: "ISSUE_FOUND",
        riskRating: "HIGH",
        issueFinding: "Deeply nested folder structures exceed path length limits.",
        remediationRequired: "Flatten folder structure prior to migration.",
        targetDate: daysFromNow(60),
      },
      {
        clientId: contoso.id,
        area: "Applications",
        checkName: "Legacy EPOS cloud compatibility assessment",
        sourcePlatform: "Legacy EPOS System",
        requiredEvidence: "Vendor roadmap, API documentation",
        owner: "Ops Director",
        status: "REMEDIATION_REQUIRED",
        riskRating: "CRITICAL",
        issueFinding: "Vendor has no cloud migration path; system nearing EOL.",
        remediationRequired: "Evaluate replacement EPOS platform.",
        targetDate: daysFromNow(-5),
      },
    ],
  });

  // ---------- Sample project to show conversion workflow ----------
  const project = await prisma.project.create({
    data: {
      name: "Acme Server & Network Refresh",
      description: "Address expired warranties and end-of-support infrastructure identified in the audit.",
      priority: "HIGH",
      status: "ACTIVE",
      startDate: daysFromNow(0),
      endDate: daysFromNow(120),
      clientId: acme.id,
    },
  });

  await prisma.projectTask.createMany({
    data: [
      {
        projectId: project.id,
        title: "Replace ACME-HYP01 virtualization host",
        description: "Warranty expired and end of support has passed.",
        status: "TODO",
        dueDate: daysFromNow(60),
        order: 0,
        sourceCategory: "DATA_INFRA",
      },
      {
        projectId: project.id,
        title: "Replace ACME-FW01 firewall",
        description: "Firewall warranty and support expired; security risk.",
        status: "IN_PROGRESS",
        dueDate: daysFromNow(30),
        order: 1,
        sourceCategory: "NETWORK",
      },
    ],
  });

  await recomputeAllAssessments();

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
