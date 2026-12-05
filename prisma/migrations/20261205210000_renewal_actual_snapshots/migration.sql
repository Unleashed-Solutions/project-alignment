CREATE TABLE "RenewalPlanSnapshot" (
    "id" VARCHAR(191) NOT NULL PRIMARY KEY,
    "clientId" VARCHAR(191) NOT NULL,
    "sourceKey" VARCHAR(191) NOT NULL,
    "revision" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "RenewalPlanSnapshot_clientId_sourceKey_revision_key" ON "RenewalPlanSnapshot"("clientId", "sourceKey", "revision");
CREATE INDEX "RenewalPlanSnapshot_clientId_idx" ON "RenewalPlanSnapshot"("clientId");

CREATE TABLE "ProjectActualSnapshot" (
    "id" VARCHAR(191) NOT NULL PRIMARY KEY,
    "projectId" VARCHAR(191) NOT NULL,
    "clientId" VARCHAR(191),
    "parentAccountId" VARCHAR(191),
    "basis" VARCHAR(32) NOT NULL,
    "periodKey" VARCHAR(32) NOT NULL,
    "revision" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "quoteSnapshot" TEXT,
    "quoteId" VARCHAR(191),
    "actor" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "ProjectActualSnapshot_projectId_basis_periodKey_revision_key" ON "ProjectActualSnapshot"("projectId", "basis", "periodKey", "revision");
CREATE INDEX "ProjectActualSnapshot_clientId_projectId_idx" ON "ProjectActualSnapshot"("clientId", "projectId");
