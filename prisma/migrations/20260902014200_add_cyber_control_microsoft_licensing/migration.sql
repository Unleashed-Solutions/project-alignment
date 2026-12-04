-- Tracks Cyber Control findings that will be remediated using incumbent Microsoft licensing
-- rather than remaining in the Cyber Control Project task list.
ALTER TABLE "CyberControl" ADD COLUMN "usesExistingMicrosoftLicensing" BOOLEAN NOT NULL DEFAULT false;
