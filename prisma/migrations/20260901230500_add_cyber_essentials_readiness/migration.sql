-- CreateTable
CREATE TABLE "CyberEssentialsReadiness" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "scopeId" TEXT NOT NULL,
    "autoPlayDisabled" BOOLEAN,
    "bitLockerDiskEncryption" BOOLEAN,
    "standardUserAccounts" BOOLEAN,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "clientId" TEXT NOT NULL,
    "siteId" TEXT,
    CONSTRAINT "CyberEssentialsReadiness_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CyberEssentialsReadiness_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "Site" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "CyberEssentialsReadiness_scopeId_key" ON "CyberEssentialsReadiness"("scopeId");

-- CreateIndex
CREATE INDEX "CyberEssentialsReadiness_clientId_idx" ON "CyberEssentialsReadiness"("clientId");

-- CreateIndex
CREATE INDEX "CyberEssentialsReadiness_siteId_idx" ON "CyberEssentialsReadiness"("siteId");
