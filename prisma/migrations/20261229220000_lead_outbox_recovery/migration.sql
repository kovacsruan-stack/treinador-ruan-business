ALTER TABLE "lead_submissions" ADD COLUMN "delivery_payload" JSONB;
ALTER TABLE "lead_delivery_outbox" ADD COLUMN "next_attempt_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "lead_delivery_outbox" ADD COLUMN "claimed_fencing_token" INTEGER;
UPDATE "lead_delivery_outbox" SET "next_attempt_at" = "created_at";
CREATE INDEX "lead_delivery_outbox_status_next_attempt_at_idx" ON "lead_delivery_outbox"("status", "next_attempt_at");
DELETE FROM "lead_identity_conflicts" a USING "lead_identity_conflicts" b WHERE a."submission_key" = b."submission_key" AND a."created_at" > b."created_at";
CREATE UNIQUE INDEX "lead_identity_conflicts_submission_key_key" ON "lead_identity_conflicts"("submission_key");
