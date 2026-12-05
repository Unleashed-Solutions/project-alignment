CREATE TABLE "MigrationPreviousExperience" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "teamsWithGuests" INTEGER,
    "classroomTeams" INTEGER,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "MigrationPreviousExperience_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "MigrationPreviousExperience_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "MigrationPreviousExperience_scopeId_key" ON "MigrationPreviousExperience"("scopeId");
CREATE INDEX "MigrationPreviousExperience_clientId_idx" ON "MigrationPreviousExperience"("clientId");
CREATE INDEX "MigrationPreviousExperience_siteId_idx" ON "MigrationPreviousExperience"("siteId");
