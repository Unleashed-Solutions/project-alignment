ALTER TABLE "ServiceTicket" ADD "supportLine" VARCHAR(6) CHECK ("supportLine" IN ('FIRST', 'SECOND', 'THIRD'));
