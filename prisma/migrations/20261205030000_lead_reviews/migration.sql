CREATE TABLE "LeadReview" (
    "profileId" NVARCHAR(191) NOT NULL,
    "recordKey" NVARCHAR(191) NOT NULL,
    "sourceKind" NVARCHAR(32) NOT NULL,
    "organisationName" NVARCHAR(300) NOT NULL,
    "companyNumber" NVARCHAR(8),
    "title" NVARCHAR(300),
    "role" NVARCHAR(20),
    "reference" NVARCHAR(150),
    "jurisdiction" NVARCHAR(2),
    "purposes" NVARCHAR(2000),
    "eventDate" DATETIME,
    "dateBasis" NVARCHAR(30) NOT NULL,
    "effectiveDate" DATETIME,
    "sourceUrl" NVARCHAR(2048),
    "checkedOn" DATETIME,
    "status" NVARCHAR(30) NOT NULL,
    "deadlineDate" DATETIME,
    "publishedValue" NVARCHAR(24),
    "headcountKind" NVARCHAR(10) NOT NULL DEFAULT 'UNKNOWN',
    "headcountMin" INTEGER,
    "headcountMax" INTEGER,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LeadReview_pkey" PRIMARY KEY ("profileId", "recordKey"),
    CONSTRAINT "LeadReview_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "UserProfile" ("id") ON DELETE CASCADE
);

CREATE INDEX "LeadReview_profileId_updatedAt_idx" ON "LeadReview" ("profileId", "updatedAt");
