-- AlterTable
ALTER TABLE "CyberControl" ADD COLUMN "currentQuantity" INTEGER DEFAULT 1;

-- AlterTable
ALTER TABLE "DataInfraAsset" ADD COLUMN "currentQuantity" INTEGER DEFAULT 1;

-- AlterTable
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "currentQuantity" INTEGER DEFAULT 1;

-- AlterTable
ALTER TABLE "NetworkAsset" ADD COLUMN "currentQuantity" INTEGER DEFAULT 1;

-- AlterTable
ALTER TABLE "SoftwareAsset" ADD COLUMN "currentQuantity" INTEGER DEFAULT 1;
