ALTER TYPE "ConsentPurpose" ADD VALUE IF NOT EXISTS 'PRIVACY_TERMS';
ALTER TABLE "lead_submissions" ADD COLUMN IF NOT EXISTS "fencing_token" INTEGER NOT NULL DEFAULT 1;
UPDATE "lead_submissions" SET "fencing_token" = GREATEST("attempts", 1);
