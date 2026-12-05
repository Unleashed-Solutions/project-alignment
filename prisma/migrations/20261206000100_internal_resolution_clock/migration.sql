CREATE TABLE "ServiceResolutionClock" (
    "ticketId" TEXT NOT NULL PRIMARY KEY,
    "clientId" TEXT NOT NULL,
    "triagedAt" DATETIME NOT NULL,
    "targetMinutes" INTEGER NOT NULL,
    "pauses" TEXT NOT NULL DEFAULT '[]',
    "breachedAt" DATETIME
);

CREATE INDEX "ServiceResolutionClock_clientId_idx" ON "ServiceResolutionClock"("clientId");
