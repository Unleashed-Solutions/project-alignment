-- AlterTable
ALTER TABLE "ClientComputeAsset" ADD COLUMN "warnReasons" TEXT;

-- AlterTable
ALTER TABLE "CyberControl" ADD COLUMN "warnReasons" TEXT;

-- AlterTable
ALTER TABLE "DataInfraAsset" ADD COLUMN "warnReasons" TEXT;

-- AlterTable
ALTER TABLE "MigrationReadinessItem" ADD COLUMN "warnReasons" TEXT;

-- AlterTable
ALTER TABLE "NetworkAsset" ADD COLUMN "warnReasons" TEXT;

-- AlterTable
ALTER TABLE "SoftwareAsset" ADD COLUMN "warnReasons" TEXT;
