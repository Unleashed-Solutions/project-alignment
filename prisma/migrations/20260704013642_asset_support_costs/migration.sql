-- AlterTable
ALTER TABLE "ClientComputeAsset" ADD COLUMN "currentSupportCost" REAL;

-- AlterTable
ALTER TABLE "CyberControl" ADD COLUMN "currentSupportCost" REAL;

-- AlterTable
ALTER TABLE "DataInfraAsset" ADD COLUMN "currentSupportCost" REAL;

-- AlterTable
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "currentSupportCost" REAL;

-- AlterTable
ALTER TABLE "NetworkAsset" ADD COLUMN "currentSupportCost" REAL;

-- AlterTable
ALTER TABLE "ProjectTask" ADD COLUMN "newSupportCost" REAL;
ALTER TABLE "ProjectTask" ADD COLUMN "oldSupportCost" REAL;

-- AlterTable
ALTER TABLE "SoftwareAsset" ADD COLUMN "currentSupportCost" REAL;
