CREATE TABLE "MarketingDraft" (
    "id" VARCHAR(191) NOT NULL PRIMARY KEY,
    "toolKey" VARCHAR(40) NOT NULL,
    "title" NVARCHAR(200) NOT NULL,
    "content" NTEXT NOT NULL,
    "clientId" VARCHAR(191),
    "projectId" VARCHAR(191),
    "clientLabel" NVARCHAR(255),
    "projectLabel" NVARCHAR(255),
    "ownerLabel" NVARCHAR(120),
    "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK ("status" IN ('DRAFT', 'FINALISED')),
    "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
    "basedOnId" VARCHAR(191),
    "finalisedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "MarketingDraft_toolKey_updatedAt_idx" ON "MarketingDraft"("toolKey", "updatedAt");
CREATE INDEX "MarketingDraft_clientId_updatedAt_idx" ON "MarketingDraft"("clientId", "updatedAt");
CREATE INDEX "MarketingDraft_basedOnId_idx" ON "MarketingDraft"("basedOnId");
