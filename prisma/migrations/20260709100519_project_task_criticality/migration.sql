-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ProjectTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "groupName" TEXT,
    "assignee" TEXT,
    "criticality" TEXT NOT NULL DEFAULT 'STANDARD',
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "startDate" DATETIME,
    "dueDate" DATETIME,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "oldHardwareCost" REAL,
    "oldSoftwareCost" REAL,
    "oldSupportCost" REAL,
    "oldMonthlyCost" REAL,
    "oldQuantity" REAL,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newSupportCost" REAL,
    "newMonthlyCost" REAL,
    "newQuantity" REAL,
    "contractStartDate" DATETIME,
    "contractEndDate" DATETIME,
    "sourceCategory" TEXT,
    "sourceItemId" TEXT,
    "origin" TEXT NOT NULL DEFAULT 'AUDIT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "ProjectTask_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ProjectTask" ("assignee", "contractEndDate", "contractStartDate", "createdAt", "description", "dueDate", "groupName", "id", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "notes", "oldHardwareCost", "oldMonthlyCost", "oldQuantity", "oldSoftwareCost", "oldSupportCost", "order", "origin", "projectId", "sourceCategory", "sourceItemId", "startDate", "status", "title", "updatedAt") SELECT "assignee", "contractEndDate", "contractStartDate", "createdAt", "description", "dueDate", "groupName", "id", "newHardwareCost", "newMonthlyCost", "newQuantity", "newSoftwareCost", "newSupportCost", "notes", "oldHardwareCost", "oldMonthlyCost", "oldQuantity", "oldSoftwareCost", "oldSupportCost", "order", "origin", "projectId", "sourceCategory", "sourceItemId", "startDate", "status", "title", "updatedAt" FROM "ProjectTask";
DROP TABLE "ProjectTask";
ALTER TABLE "new_ProjectTask" RENAME TO "ProjectTask";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
