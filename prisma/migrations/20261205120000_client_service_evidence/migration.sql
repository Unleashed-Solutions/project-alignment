ALTER TABLE "ClientService" ADD "presenceOverride" INTEGER NULL CHECK ("presenceOverride" IN (0, 1));
ALTER TABLE "ClientService" ADD "providedByUnleashed" INTEGER NULL CHECK ("providedByUnleashed" IN (0, 1));
