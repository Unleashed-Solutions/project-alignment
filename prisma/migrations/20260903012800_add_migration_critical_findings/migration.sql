-- CreateTable
CREATE TABLE "MigrationCriticalFinding" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'both',
    "status" TEXT NOT NULL DEFAULT 'fail',
    "detail" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "MigrationCriticalFinding_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MigrationCriticalFinding_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "MigrationCriticalFinding_clientId_idx" ON "MigrationCriticalFinding"("clientId");

-- CreateIndex
CREATE INDEX "MigrationCriticalFinding_siteId_idx" ON "MigrationCriticalFinding"("siteId");

-- CreateIndex
CREATE INDEX "MigrationCriticalFinding_scopeId_idx" ON "MigrationCriticalFinding"("scopeId");

-- Rename existing automatically generated readiness projects to tenant migration projects.
UPDATE "Project"
SET "name" = 'Microsoft Tenant Migration',
    "description" = REPLACE(COALESCE("description", ''), 'Microsoft migration readiness', 'Microsoft tenant migration')
WHERE "name" IN ('Microsoft Migration Readiness Project', 'Microsoft Migration Readiness Project 2', 'Microsoft readiness project', 'Microsoft Readiness Project');

UPDATE "Project"
SET "name" = 'Google Tenant Migration',
    "description" = REPLACE(COALESCE("description", ''), 'Google migration readiness', 'Google tenant migration')
WHERE "name" IN ('Google Migration Readiness Project', 'Google Migration Readiness Project 2', 'Google readiness project', 'Google Readiness Project');
