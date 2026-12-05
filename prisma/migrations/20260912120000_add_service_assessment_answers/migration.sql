-- CreateTable
CREATE TABLE "ServiceAssessmentAnswer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "assessmentKey" TEXT NOT NULL,
    "questionKey" TEXT NOT NULL,
    "answer" TEXT,
    "score" INTEGER,
    "status" TEXT,
    "evidence" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "ServiceAssessmentAnswer_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ServiceAssessmentAnswer_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "ServiceAssessmentAnswer_clientId_idx" ON "ServiceAssessmentAnswer"("clientId");

-- CreateIndex
CREATE INDEX "ServiceAssessmentAnswer_siteId_idx" ON "ServiceAssessmentAnswer"("siteId");

-- CreateIndex
CREATE INDEX "ServiceAssessmentAnswer_assessmentKey_idx" ON "ServiceAssessmentAnswer"("assessmentKey");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceAssessmentAnswer_scopeId_assessmentKey_questionKey_key" ON "ServiceAssessmentAnswer"("scopeId", "assessmentKey", "questionKey");
