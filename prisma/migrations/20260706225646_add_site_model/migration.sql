-- CreateTable
CREATE TABLE "Site" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "address" TEXT,
    "contact" TEXT,
    "auditDate" DATETIME,
    "auditor" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    CONSTRAINT "Site_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ClientComputeAsset" (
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
    "currentHardwareCost" REAL,
    "currentSoftwareCost" REAL,
    "currentSupportCost" REAL,
    "currentMonthlyCost" REAL,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" INTEGER DEFAULT 1,
    "notes" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "ClientComputeAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ClientComputeAsset_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ClientComputeAsset" ("assetTag", "clientId", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentSoftwareCost", "currentSupportCost", "deviceCategory", "flagReasons", "flagged", "id", "location", "manufacturer", "model", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "notes", "operatingSystem", "ownerDepartment", "quantity", "replacementPriority", "serialNumber", "updatedAt", "warrantyExpiry", "warrantyStatus") SELECT "assetTag", "clientId", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentSoftwareCost", "currentSupportCost", "deviceCategory", "flagReasons", "flagged", "id", "location", "manufacturer", "model", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "notes", "operatingSystem", "ownerDepartment", "quantity", "replacementPriority", "serialNumber", "updatedAt", "warrantyExpiry", "warrantyStatus" FROM "ClientComputeAsset";
DROP TABLE "ClientComputeAsset";
ALTER TABLE "new_ClientComputeAsset" RENAME TO "ClientComputeAsset";
CREATE TABLE "new_CyberControl" (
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
    "currentHardwareCost" REAL,
    "currentSoftwareCost" REAL,
    "currentSupportCost" REAL,
    "currentMonthlyCost" REAL,
    "currentQuantity" INTEGER DEFAULT 1,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" INTEGER DEFAULT 1,
    "evidenceNotes" TEXT,
    "actionsRequired" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "CyberControl_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CyberControl_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_CyberControl" ("actionsRequired", "adminOwner", "clientId", "controlArea", "coverage", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "evidenceNotes", "flagReasons", "flagged", "id", "installed", "lastTestedReviewed", "mfaEnabled", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "renewalExpiryDate", "riskRating", "solutionSupplier", "status", "updatedAt") SELECT "actionsRequired", "adminOwner", "clientId", "controlArea", "coverage", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "evidenceNotes", "flagReasons", "flagged", "id", "installed", "lastTestedReviewed", "mfaEnabled", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "renewalExpiryDate", "riskRating", "solutionSupplier", "status", "updatedAt" FROM "CyberControl";
DROP TABLE "CyberControl";
ALTER TABLE "new_CyberControl" RENAME TO "CyberControl";
CREATE TABLE "new_DataInfraAsset" (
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
    "currentHardwareCost" REAL,
    "currentSoftwareCost" REAL,
    "currentSupportCost" REAL,
    "currentMonthlyCost" REAL,
    "currentQuantity" INTEGER DEFAULT 1,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" INTEGER DEFAULT 1,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "DataInfraAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DataInfraAsset_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DataInfraAsset" ("assetId", "clientId", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "endOfServiceLife", "endOfSupport", "flagReasons", "flagged", "id", "location", "manufacturer", "model", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "osHypervisor", "physicalVirtual", "roleWorkload", "serialNumber", "serverName", "updatedAt", "warrantyExpiry", "warrantyStatus") SELECT "assetId", "clientId", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "endOfServiceLife", "endOfSupport", "flagReasons", "flagged", "id", "location", "manufacturer", "model", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "osHypervisor", "physicalVirtual", "roleWorkload", "serialNumber", "serverName", "updatedAt", "warrantyExpiry", "warrantyStatus" FROM "DataInfraAsset";
DROP TABLE "DataInfraAsset";
ALTER TABLE "new_DataInfraAsset" RENAME TO "DataInfraAsset";
CREATE TABLE "new_MigrationReadinessItem" (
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
    "currentHardwareCost" REAL,
    "currentSoftwareCost" REAL,
    "currentSupportCost" REAL,
    "currentMonthlyCost" REAL,
    "currentQuantity" INTEGER DEFAULT 1,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" INTEGER DEFAULT 1,
    "notes" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "MigrationReadinessItem_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MigrationReadinessItem_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_MigrationReadinessItem" ("area", "checkName", "clientId", "completedDate", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "flagReasons", "flagged", "id", "issueFinding", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "notes", "owner", "remediationRequired", "requiredEvidence", "riskRating", "sourcePlatform", "status", "targetDate", "updatedAt") SELECT "area", "checkName", "clientId", "completedDate", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "flagReasons", "flagged", "id", "issueFinding", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "notes", "owner", "remediationRequired", "requiredEvidence", "riskRating", "sourcePlatform", "status", "targetDate", "updatedAt" FROM "MigrationReadinessItem";
DROP TABLE "MigrationReadinessItem";
ALTER TABLE "new_MigrationReadinessItem" RENAME TO "MigrationReadinessItem";
CREATE TABLE "new_NetworkAsset" (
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
    "currentHardwareCost" REAL,
    "currentSoftwareCost" REAL,
    "currentSupportCost" REAL,
    "currentMonthlyCost" REAL,
    "currentQuantity" INTEGER DEFAULT 1,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" INTEGER DEFAULT 1,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "NetworkAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "NetworkAsset_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_NetworkAsset" ("assetId", "assetType", "clientId", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "endOfServiceLife", "endOfSupport", "firmwareVersion", "flagReasons", "flagged", "id", "location", "manufacturer", "model", "name", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "poe", "portCount", "serialNumber", "updatedAt", "warrantyExpiry", "warrantyStatus") SELECT "assetId", "assetType", "clientId", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "endOfServiceLife", "endOfSupport", "firmwareVersion", "flagReasons", "flagged", "id", "location", "manufacturer", "model", "name", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "poe", "portCount", "serialNumber", "updatedAt", "warrantyExpiry", "warrantyStatus" FROM "NetworkAsset";
DROP TABLE "NetworkAsset";
ALTER TABLE "new_NetworkAsset" RENAME TO "NetworkAsset";
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "status" TEXT NOT NULL DEFAULT 'PLANNED',
    "startDate" DATETIME,
    "endDate" DATETIME,
    "capExCost" REAL,
    "monthlyCost" REAL,
    "contractLengthMonths" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT,
    "siteId" TEXT,
    CONSTRAINT "Project_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Project_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Project" ("capExCost", "clientId", "contractLengthMonths", "createdAt", "description", "endDate", "id", "monthlyCost", "name", "priority", "startDate", "status", "updatedAt") SELECT "capExCost", "clientId", "contractLengthMonths", "createdAt", "description", "endDate", "id", "monthlyCost", "name", "priority", "startDate", "status", "updatedAt" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE TABLE "new_SoftwareAsset" (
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
    "currentHardwareCost" REAL,
    "currentSoftwareCost" REAL,
    "currentSupportCost" REAL,
    "currentMonthlyCost" REAL,
    "currentQuantity" INTEGER DEFAULT 1,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" INTEGER DEFAULT 1,
    "dataHeld" TEXT,
    "integrationNotes" TEXT,
    "risksActions" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "flagReasons" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "SoftwareAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SoftwareAsset_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SoftwareAsset" ("category", "clientId", "contractRenewalDate", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "dataHeld", "deploymentModel", "flagReasons", "flagged", "id", "integrationNotes", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "owner", "purpose", "risksActions", "softwareSystem", "supplier", "supportStatus", "updatedAt", "usersLicences") SELECT "category", "clientId", "contractRenewalDate", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "dataHeld", "deploymentModel", "flagReasons", "flagged", "id", "integrationNotes", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "owner", "purpose", "risksActions", "softwareSystem", "supplier", "supportStatus", "updatedAt", "usersLicences" FROM "SoftwareAsset";
DROP TABLE "SoftwareAsset";
ALTER TABLE "new_SoftwareAsset" RENAME TO "SoftwareAsset";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
