-- Add lifecycle dates to Client Compute so endpoint, import, UI and reports
-- apply the same support/service-life rules as Data Infrastructure.
ALTER TABLE "ClientComputeAsset" ADD COLUMN "endOfSupport" DATETIME;
ALTER TABLE "ClientComputeAsset" ADD COLUMN "endOfServiceLife" DATETIME;
