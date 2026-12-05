ALTER TABLE "ProjectTask" ADD COLUMN "plannedHours" FLOAT;

CREATE TABLE "ServiceTicket" (
  "id" VARCHAR(191) NOT NULL PRIMARY KEY, "clientId" VARCHAR(191) NOT NULL,
  "clientLabel" NVARCHAR(500) NOT NULL, "subject" NVARCHAR(200) NOT NULL,
  "description" NTEXT NOT NULL, "contactName" NVARCHAR(200), "contactEmail" NVARCHAR(254),
  "kind" VARCHAR(30) NOT NULL DEFAULT 'INCIDENT' CHECK ("kind" IN ('INCIDENT','CHANGE')),
  "status" VARCHAR(40) NOT NULL DEFAULT 'UNTRIAGED' CHECK ("status" IN ('UNTRIAGED','TRIAGED','CUSTOMER_CONTACTED','IN_PROGRESS','WAITING_CLIENT_INFO','CLOSED')),
  "priority" VARCHAR(2) CHECK ("priority" IN ('P1','P2','P3','P4')),
  "engineerKey" VARCHAR(191), "engineerLabel" NVARCHAR(500), "problemId" VARCHAR(191),
  "triagedAt" DATETIME, "slaTargetMinutes" INTEGER, "firstResponseAt" DATETIME,
  "responseMinutes" FLOAT, "breachedAt" DATETIME,
  "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ServiceTicket_clientId_status_idx" ON "ServiceTicket" ("clientId","status");
CREATE INDEX "ServiceTicket_problemId_idx" ON "ServiceTicket" ("problemId");

CREATE TABLE "ServiceTicketEvent" (
  "id" VARCHAR(191) NOT NULL PRIMARY KEY, "clientId" VARCHAR(191) NOT NULL,
  "ticketId" VARCHAR(191) NOT NULL, "type" VARCHAR(50) NOT NULL,
  "text" NTEXT NOT NULL, "actor" NVARCHAR(500) NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ServiceTicketEvent_clientId_ticketId_createdAt_idx" ON "ServiceTicketEvent" ("clientId","ticketId","createdAt");

CREATE TABLE "ServiceProblem" (
  "id" VARCHAR(191) NOT NULL PRIMARY KEY, "clientId" VARCHAR(191) NOT NULL,
  "clientLabel" NVARCHAR(500) NOT NULL, "title" NVARCHAR(200) NOT NULL,
  "description" NTEXT NOT NULL, "createdBy" NVARCHAR(500) NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ServiceProblem_clientId_idx" ON "ServiceProblem" ("clientId");

CREATE TABLE "ScopeOfWork" (
  "id" VARCHAR(191) NOT NULL PRIMARY KEY, "title" NVARCHAR(200) NOT NULL,
  "clientId" VARCHAR(191), "clientLabel" NVARCHAR(500), "opportunityId" VARCHAR(191),
  "content" NTEXT NOT NULL, "ownerLabel" NVARCHAR(500) NOT NULL,
  "revision" INTEGER NOT NULL DEFAULT 1 CHECK ("revision" > 0),
  "status" VARCHAR(30) NOT NULL DEFAULT 'DRAFT' CHECK ("status" IN ('DRAFT','HANDED_OVER')),
  "projectId" VARCHAR(191), "handedOverAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "ScopeOfWork_clientId_updatedAt_idx" ON "ScopeOfWork" ("clientId","updatedAt");
