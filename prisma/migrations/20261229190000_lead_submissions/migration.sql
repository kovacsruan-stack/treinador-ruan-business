CREATE TABLE "lead_submissions" (
  "submission_key" VARCHAR(36) NOT NULL,
  "payload_hash" CHAR(64) NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'PROCESSING',
  "lease_token" VARCHAR(36),
  "lease_expires_at" TIMESTAMPTZ(3),
  "attempts" INTEGER NOT NULL DEFAULT 1,
  "lead_id" UUID,
  "delivery" JSONB,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  "completed_at" TIMESTAMPTZ(3),
  CONSTRAINT "lead_submissions_pkey" PRIMARY KEY ("submission_key")
);
CREATE UNIQUE INDEX "lead_submissions_lead_id_key" ON "lead_submissions"("lead_id");
CREATE INDEX "lead_submissions_status_lease_expires_at_idx" ON "lead_submissions"("status", "lease_expires_at");
ALTER TABLE "lead_submissions" ADD CONSTRAINT "lead_submissions_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
