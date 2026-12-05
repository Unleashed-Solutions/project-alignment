ALTER TABLE "Project" ADD COLUMN "parentAccountId" TEXT
  REFERENCES "ParentAccount"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "Project_parentAccountId_idx" ON "Project"("parentAccountId");
CREATE INDEX "Project_clientId_idx" ON "Project"("clientId");
CREATE INDEX "Project_siteId_idx" ON "Project"("siteId");
