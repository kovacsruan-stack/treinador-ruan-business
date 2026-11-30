-- CAS-001 source PDF 16 is ABCDE (five distinct sessions).
-- The original classification migration incorrectly persisted ABC.
-- This correction is intentionally additive and idempotent.
BEGIN;

UPDATE "protocols"
SET "training_split" = 'ABCDE'::"TrainingSplit"
WHERE "code" = 'CAS-001'
  AND "training_split" IS DISTINCT FROM 'ABCDE'::"TrainingSplit";

UPDATE "protocol_series"
SET "training_split" = 'ABCDE'::"TrainingSplit"
WHERE "code" = 'CAS-001'
  AND "training_split" IS DISTINCT FROM 'ABCDE'::"TrainingSplit";

COMMIT;
