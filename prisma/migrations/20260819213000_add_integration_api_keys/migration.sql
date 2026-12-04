-- CreateTable
CREATE TABLE "IntegrationApiKey" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "tokenPrefix" TEXT NOT NULL,
    "scopes" TEXT NOT NULL DEFAULT 'clients:read,clients:write,assets:write,projects:read,projects:write,flagged:read,snapshots:read',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastUsedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "createdByProfileId" TEXT,
    CONSTRAINT "IntegrationApiKey_createdByProfileId_fkey" FOREIGN KEY ("createdByProfileId") REFERENCES "UserProfile" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "IntegrationApiKey_tokenHash_key" ON "IntegrationApiKey"("tokenHash");

-- CreateIndex
CREATE INDEX "IntegrationApiKey_active_idx" ON "IntegrationApiKey"("active");

-- CreateIndex
CREATE INDEX "IntegrationApiKey_createdByProfileId_idx" ON "IntegrationApiKey"("createdByProfileId");
