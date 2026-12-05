ALTER TABLE "LeadReview" ADD "predictedCommercial" TEXT;
ALTER TABLE "LeadReview" ADD "commercialRevision" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "LeadReview" ADD "opportunityId" VARCHAR(191);
ALTER TABLE "LeadReview" ADD "convertedAt" DATETIME;
ALTER TABLE "Project" ADD "predictedCommercial" TEXT;
ALTER TABLE "Project" ADD "officialCommercial" TEXT;
ALTER TABLE "Project" ADD "officialQuoteId" VARCHAR(191);
ALTER TABLE "Project" ADD "commercialRevision" INTEGER NOT NULL DEFAULT 1;
CREATE TABLE "OpportunityQuote" (
  "id" VARCHAR(191) NOT NULL PRIMARY KEY,
  "projectId" VARCHAR(191) NOT NULL,
  "clientId" VARCHAR(191) NOT NULL,
  "clientLabel" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT' CHECK ("status" IN ('DRAFT', 'OFFICIAL')),
  "revision" INTEGER NOT NULL DEFAULT 1,
  "previousQuoteId" VARCHAR(191),
  "createdBy" TEXT NOT NULL,
  "appliedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "OpportunityQuote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE NO ACTION ON UPDATE NO ACTION
);
CREATE INDEX "OpportunityQuote_projectId_createdAt_idx" ON "OpportunityQuote" ("projectId", "createdAt");
CREATE INDEX "OpportunityQuote_clientId_idx" ON "OpportunityQuote" ("clientId");
