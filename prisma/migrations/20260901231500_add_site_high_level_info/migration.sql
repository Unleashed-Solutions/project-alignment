-- AlterTable
ALTER TABLE "Client" ADD COLUMN "staffCount" INTEGER;
ALTER TABLE "Client" ADD COLUMN "studentCount" INTEGER;
ALTER TABLE "Client" ADD COLUMN "deviceCount" INTEGER;

ALTER TABLE "Site" ADD COLUMN "contactEmail" TEXT;
ALTER TABLE "Site" ADD COLUMN "contactPhone" TEXT;
ALTER TABLE "Site" ADD COLUMN "staffCount" INTEGER;
ALTER TABLE "Site" ADD COLUMN "studentCount" INTEGER;
ALTER TABLE "Site" ADD COLUMN "deviceCount" INTEGER;
