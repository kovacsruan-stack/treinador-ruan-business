ALTER TYPE "ConsentAction" ADD VALUE IF NOT EXISTS 'DECLINED';
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "email_canonical" VARCHAR(254);
UPDATE "leads" SET "email_canonical" = lower(trim("email")) WHERE "email" IS NOT NULL AND "email_canonical" IS NULL;
CREATE INDEX IF NOT EXISTS "leads_email_canonical_created_at_idx" ON "leads"("email_canonical", "created_at");
ALTER TABLE "lead_consent_events" ADD COLUMN IF NOT EXISTS "evidence_hash" CHAR(64);
ALTER TABLE "lead_consent_events" ADD COLUMN IF NOT EXISTS "ip_hash" CHAR(64);
ALTER TABLE "lead_consent_events" ADD COLUMN IF NOT EXISTS "user_agent" VARCHAR(300);
CREATE TABLE IF NOT EXISTS "lead_delivery_outbox" (
  "id" UUID NOT NULL, "submission_key" VARCHAR(36) NOT NULL, "channel" VARCHAR(40) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING', "idempotency_key" VARCHAR(120) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0, "last_error" VARCHAR(200), "sent_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "lead_delivery_outbox_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "lead_delivery_outbox_idempotency_key_key" ON "lead_delivery_outbox"("idempotency_key");
CREATE UNIQUE INDEX IF NOT EXISTS "lead_delivery_outbox_submission_key_channel_key" ON "lead_delivery_outbox"("submission_key", "channel");
CREATE INDEX IF NOT EXISTS "lead_delivery_outbox_status_created_at_idx" ON "lead_delivery_outbox"("status", "created_at");
ALTER TABLE "lead_delivery_outbox" ADD CONSTRAINT "lead_delivery_outbox_submission_key_fkey" FOREIGN KEY ("submission_key") REFERENCES "lead_submissions"("submission_key") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE TABLE IF NOT EXISTS "lead_identity_conflicts" (
  "id" UUID NOT NULL, "submission_key" VARCHAR(36) NOT NULL, "email_hash" CHAR(64) NOT NULL,
  "phone_hash" CHAR(64), "lead_ids" JSONB NOT NULL, "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_identity_conflicts_pkey" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "lead_identity_conflicts_status_created_at_idx" ON "lead_identity_conflicts"("status", "created_at");
CREATE INDEX IF NOT EXISTS "lead_identity_conflicts_submission_key_idx" ON "lead_identity_conflicts"("submission_key");
CREATE TABLE IF NOT EXISTS "lead_webhook_nonces" (
  "nonce" VARCHAR(64) NOT NULL, "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_webhook_nonces_pkey" PRIMARY KEY ("nonce"));
CREATE INDEX IF NOT EXISTS "lead_webhook_nonces_created_at_idx" ON "lead_webhook_nonces"("created_at");
