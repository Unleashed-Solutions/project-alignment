-- CreateTable
CREATE TABLE "ParentAccount" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- AlterTable
ALTER TABLE "Client" ADD COLUMN "parentAccountId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ParentAccount_name_key" ON "ParentAccount"("name");

-- CreateIndex
CREATE INDEX "Client_parentAccountId_idx" ON "Client"("parentAccountId");

-- Preserve every existing customer row and group the current WeST school estate.
INSERT INTO "ParentAccount" ("id", "name", "createdAt", "updatedAt") VALUES
    ('west-country-school-trust', 'West Country School Trust', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('ion', 'ION', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('twam', 'TWAM', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('david-james', 'David James', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('tall-oaks', 'Tall Oaks', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

UPDATE "Client"
SET "parentAccountId" = 'west-country-school-trust'
WHERE "parentAccountId" IS NULL;
