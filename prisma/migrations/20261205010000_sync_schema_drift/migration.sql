-- Brings the migration history in line with schema.prisma: these tables and
-- columns were in the schema but had no migration (likely added with db push).

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "role" TEXT NOT NULL DEFAULT 'ACCOUNT_MANAGER',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_email_key" ON "UserProfile"("email");

-- CreateTable
CREATE TABLE "MicrosoftProjectAssignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "projectKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "MicrosoftProjectAssignment_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MicrosoftProjectAssignment_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MicrosoftProjectAssignment_clientId_idx" ON "MicrosoftProjectAssignment"("clientId");

-- CreateIndex
CREATE INDEX "MicrosoftProjectAssignment_siteId_idx" ON "MicrosoftProjectAssignment"("siteId");

-- CreateIndex
CREATE INDEX "MicrosoftProjectAssignment_projectKey_idx" ON "MicrosoftProjectAssignment"("projectKey");

-- CreateIndex
CREATE UNIQUE INDEX "MicrosoftProjectAssignment_scopeId_sourceType_sourceId_key" ON "MicrosoftProjectAssignment"("scopeId", "sourceType", "sourceId");

-- CreateTable
CREATE TABLE "AcronisProjectAssignment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "AcronisProjectAssignment_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AcronisProjectAssignment_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "AcronisProjectAssignment_clientId_idx" ON "AcronisProjectAssignment"("clientId");

-- CreateIndex
CREATE INDEX "AcronisProjectAssignment_siteId_idx" ON "AcronisProjectAssignment"("siteId");

-- CreateIndex
CREATE UNIQUE INDEX "AcronisProjectAssignment_scopeId_sourceType_sourceId_key" ON "AcronisProjectAssignment"("scopeId", "sourceType", "sourceId");

-- AlterTable
ALTER TABLE "ParentAccount" ADD COLUMN "isMultiSite" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "contactEmail" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "contactPhone" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "address" TEXT;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "userCount" INTEGER;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "mailboxCount" INTEGER;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "accountManagerId" TEXT REFERENCES "UserProfile" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "isParentRecord" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "NetworkAsset" ADD COLUMN "wifiStandard" TEXT;

