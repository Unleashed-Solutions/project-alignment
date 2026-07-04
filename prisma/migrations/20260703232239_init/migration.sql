-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "auditDate" DATETIME,
    "auditor" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "DataInfraAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assetId" TEXT,
    "serverName" TEXT NOT NULL,
    "physicalVirtual" TEXT,
    "manufacturer" TEXT,
    "model" TEXT,
    "serialNumber" TEXT,
    "osHypervisor" TEXT,
    "roleWorkload" TEXT,
    "location" TEXT,
    "warrantyStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "warrantyExpiry" DATETIME,
    "endOfSupport" DATETIME,
    "endOfServiceLife" DATETIME,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "DataInfraAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "NetworkAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "assetId" TEXT,
    "assetType" TEXT NOT NULL DEFAULT 'EDGE_SWITCH',
    "name" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "serialNumber" TEXT,
    "firmwareVersion" TEXT,
    "portCount" INTEGER,
    "poe" BOOLEAN,
    "location" TEXT,
    "warrantyStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "warrantyExpiry" DATETIME,
    "endOfSupport" DATETIME,
    "endOfServiceLife" DATETIME,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "NetworkAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ClientComputeAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "deviceCategory" TEXT NOT NULL,
    "manufacturer" TEXT,
    "model" TEXT,
    "operatingSystem" TEXT,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "ownerDepartment" TEXT,
    "location" TEXT,
    "assetTag" TEXT,
    "serialNumber" TEXT,
    "warrantyStatus" TEXT NOT NULL DEFAULT 'UNKNOWN',
    "warrantyExpiry" DATETIME,
    "replacementPriority" TEXT NOT NULL DEFAULT 'LOW',
    "notes" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "ClientComputeAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SoftwareAsset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "softwareSystem" TEXT NOT NULL,
    "category" TEXT,
    "supplier" TEXT,
    "purpose" TEXT,
    "deploymentModel" TEXT NOT NULL DEFAULT 'ON_PREM',
    "usersLicences" TEXT,
    "owner" TEXT,
    "contractRenewalDate" DATETIME,
    "supportStatus" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "dataHeld" TEXT,
    "integrationNotes" TEXT,
    "risksActions" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "SoftwareAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CyberControl" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "controlArea" TEXT NOT NULL,
    "installed" BOOLEAN NOT NULL DEFAULT false,
    "solutionSupplier" TEXT,
    "coverage" TEXT,
    "mfaEnabled" BOOLEAN,
    "adminOwner" TEXT,
    "lastTestedReviewed" DATETIME,
    "renewalExpiryDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    "riskRating" TEXT NOT NULL DEFAULT 'NA',
    "evidenceNotes" TEXT,
    "actionsRequired" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "CyberControl_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MigrationReadinessItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "area" TEXT NOT NULL,
    "checkName" TEXT,
    "sourcePlatform" TEXT,
    "requiredEvidence" TEXT,
    "owner" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NOT_CHECKED',
    "riskRating" TEXT NOT NULL DEFAULT 'NA',
    "issueFinding" TEXT,
    "remediationRequired" TEXT,
    "targetDate" DATETIME,
    "completedDate" DATETIME,
    "notes" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "MigrationReadinessItem_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT,
    CONSTRAINT "Project_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "startDate" DATETIME,
    "dueDate" DATETIME,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "sourceCategory" TEXT,
    "sourceItemId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "ProjectTask_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
