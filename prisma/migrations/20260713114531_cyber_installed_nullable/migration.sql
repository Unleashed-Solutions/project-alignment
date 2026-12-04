-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CyberControl" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "controlArea" TEXT NOT NULL,
    "installed" BOOLEAN,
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
INSERT INTO "new_CyberControl" ("actionsRequired", "adminOwner", "clientId", "controlArea", "coverage", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "evidenceNotes", "flagReasons", "flagged", "id", "installed", "lastTestedReviewed", "mfaEnabled", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "renewalExpiryDate", "riskRating", "siteId", "solutionSupplier", "status", "updatedAt") SELECT "actionsRequired", "adminOwner", "clientId", "controlArea", "coverage", "createdAt", "currentHardwareCost", "currentMonthlyCost", "currentQuantity", "currentSoftwareCost", "currentSupportCost", "evidenceNotes", "flagReasons", "flagged", "id", "installed", "lastTestedReviewed", "mfaEnabled", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "renewalExpiryDate", "riskRating", "siteId", "solutionSupplier", "status", "updatedAt" FROM "CyberControl";
DROP TABLE "CyberControl";
ALTER TABLE "new_CyberControl" RENAME TO "CyberControl";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
