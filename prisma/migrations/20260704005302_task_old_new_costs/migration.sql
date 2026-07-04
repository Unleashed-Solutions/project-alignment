/*
  Warnings:

  - You are about to drop the column `hardwareCost` on the `ProjectTask` table. All the data in the column will be lost.
  - You are about to drop the column `monthlyCost` on the `ProjectTask` table. All the data in the column will be lost.
  - You are about to drop the column `softwareCost` on the `ProjectTask` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ProjectTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'TODO',
    "startDate" DATETIME,
    "dueDate" DATETIME,
    "notes" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "oldHardwareCost" REAL,
    "oldSoftwareCost" REAL,
    "oldMonthlyCost" REAL,
    "newHardwareCost" REAL,
    "newSoftwareCost" REAL,
    "newMonthlyCost" REAL,
    "sourceCategory" TEXT,
    "sourceItemId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "projectId" TEXT NOT NULL,
    CONSTRAINT "ProjectTask_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_ProjectTask" ("createdAt", "description", "dueDate", "id", "notes", "order", "projectId", "sourceCategory", "sourceItemId", "startDate", "status", "title", "updatedAt") SELECT "createdAt", "description", "dueDate", "id", "notes", "order", "projectId", "sourceCategory", "sourceItemId", "startDate", "status", "title", "updatedAt" FROM "ProjectTask";
DROP TABLE "ProjectTask";
ALTER TABLE "new_ProjectTask" RENAME TO "ProjectTask";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
