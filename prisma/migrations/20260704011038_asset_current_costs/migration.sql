-- AlterTable
ALTER TABLE "ClientComputeAsset" ADD COLUMN "currentHardwareCost" REAL;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "currentMonthlyCost" REAL;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "currentSoftwareCost" REAL;

-- AlterTable
ALTER TABLE "CyberControl" ADD COLUMN "currentHardwareCost" REAL;
ALTER TABLE "CyberControl" ADD COLUMN "currentMonthlyCost" REAL;
ALTER TABLE "CyberControl" ADD COLUMN "currentSoftwareCost" REAL;

-- AlterTable
ALTER TABLE "DataInfraAsset" ADD COLUMN "currentHardwareCost" REAL;
ALTER TABLE "DataInfraAsset" ADD COLUMN "currentMonthlyCost" REAL;
ALTER TABLE "DataInfraAsset" ADD COLUMN "currentSoftwareCost" REAL;

-- AlterTable
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "currentHardwareCost" REAL;
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "currentMonthlyCost" REAL;
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "currentSoftwareCost" REAL;

-- AlterTable
ALTER TABLE "NetworkAsset" ADD COLUMN "currentHardwareCost" REAL;
ALTER TABLE "NetworkAsset" ADD COLUMN "currentMonthlyCost" REAL;
ALTER TABLE "NetworkAsset" ADD COLUMN "currentSoftwareCost" REAL;

-- AlterTable
ALTER TABLE "SoftwareAsset" ADD COLUMN "currentHardwareCost" REAL;
ALTER TABLE "SoftwareAsset" ADD COLUMN "currentMonthlyCost" REAL;
ALTER TABLE "SoftwareAsset" ADD COLUMN "currentSoftwareCost" REAL;
