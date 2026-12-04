-- CreateTable
CREATE TABLE "CyberAssessmentAnswer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "questionKey" TEXT NOT NULL,
    "score" INTEGER,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "CyberAssessmentAnswer_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CyberAssessmentAnswer_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CyberAssessmentAnswer_clientId_idx" ON "CyberAssessmentAnswer"("clientId");

-- CreateIndex
CREATE INDEX "CyberAssessmentAnswer_siteId_idx" ON "CyberAssessmentAnswer"("siteId");

-- CreateIndex
CREATE UNIQUE INDEX "CyberAssessmentAnswer_scopeId_questionKey_key" ON "CyberAssessmentAnswer"("scopeId", "questionKey");
