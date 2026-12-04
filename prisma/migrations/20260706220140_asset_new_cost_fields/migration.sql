-- AlterTable
ALTER TABLE "ClientComputeAsset" ADD COLUMN "newHardwareCost" REAL;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "newMonthlyCost" REAL;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "newQuantity" INTEGER DEFAULT 1;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "newSoftwareCost" REAL;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "newSupportCost" REAL;

-- AlterTable
ALTER TABLE "CyberControl" ADD COLUMN "newHardwareCost" REAL;
ALTER TABLE "CyberControl" ADD COLUMN "newMonthlyCost" REAL;
ALTER TABLE "CyberControl" ADD COLUMN "newQuantity" INTEGER DEFAULT 1;
ALTER TABLE "CyberControl" ADD COLUMN "newSoftwareCost" REAL;
ALTER TABLE "CyberControl" ADD COLUMN "newSupportCost" REAL;

-- AlterTable
ALTER TABLE "DataInfraAsset" ADD COLUMN "newHardwareCost" REAL;
ALTER TABLE "DataInfraAsset" ADD COLUMN "newMonthlyCost" REAL;
ALTER TABLE "DataInfraAsset" ADD COLUMN "newQuantity" INTEGER DEFAULT 1;
ALTER TABLE "DataInfraAsset" ADD COLUMN "newSoftwareCost" REAL;
ALTER TABLE "DataInfraAsset" ADD COLUMN "newSupportCost" REAL;

-- AlterTable
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "newHardwareCost" REAL;
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "newMonthlyCost" REAL;
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "newQuantity" INTEGER DEFAULT 1;
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "newSoftwareCost" REAL;
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "newSupportCost" REAL;

-- AlterTable
ALTER TABLE "NetworkAsset" ADD COLUMN "newHardwareCost" REAL;
ALTER TABLE "NetworkAsset" ADD COLUMN "newMonthlyCost" REAL;
ALTER TABLE "NetworkAsset" ADD COLUMN "newQuantity" INTEGER DEFAULT 1;
ALTER TABLE "NetworkAsset" ADD COLUMN "newSoftwareCost" REAL;
ALTER TABLE "NetworkAsset" ADD COLUMN "newSupportCost" REAL;

-- AlterTable
ALTER TABLE "SoftwareAsset" ADD COLUMN "newHardwareCost" REAL;
ALTER TABLE "SoftwareAsset" ADD COLUMN "newMonthlyCost" REAL;
ALTER TABLE "SoftwareAsset" ADD COLUMN "newQuantity" INTEGER DEFAULT 1;
ALTER TABLE "SoftwareAsset" ADD COLUMN "newSoftwareCost" REAL;
ALTER TABLE "SoftwareAsset" ADD COLUMN "newSupportCost" REAL;
