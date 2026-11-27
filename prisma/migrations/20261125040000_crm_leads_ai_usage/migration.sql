CREATE TABLE "leads" (
  "id" UUID NOT NULL,
  "submission_key" VARCHAR(36) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "email" VARCHAR(254),
  "phone_e164" VARCHAR(20),
  "source" VARCHAR(60) NOT NULL DEFAULT 'landing_page',
  "campaign" VARCHAR(255),
  "medium" VARCHAR(255),
  "content" VARCHAR(255),
  "term" VARCHAR(255),
  "landing_path" VARCHAR(500),
  "fbclid" VARCHAR(512),
  "marketing_consent_at" TIMESTAMPTZ(3),
  "status" VARCHAR(30) NOT NULL DEFAULT 'NEW',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "leads_submission_key_key" ON "leads"("submission_key");
CREATE INDEX "leads_email_created_at_idx" ON "leads"("email", "created_at");
CREATE INDEX "leads_phone_e164_created_at_idx" ON "leads"("phone_e164", "created_at");
CREATE INDEX "leads_status_created_at_idx" ON "leads"("status", "created_at");

CREATE TABLE "ai_usage_records" (
  "id" UUID NOT NULL,
  "conversation_id" UUID,
  "provider" VARCHAR(30) NOT NULL,
  "model" VARCHAR(120) NOT NULL,
  "input_tokens" INTEGER NOT NULL,
  "output_tokens" INTEGER NOT NULL,
  "latency_ms" INTEGER NOT NULL,
  "estimated_cost_usd" DECIMAL(12,8),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ai_usage_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ai_usage_records_conversation_id_fkey"
    FOREIGN KEY ("conversation_id") REFERENCES "whatsapp_conversations"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "ai_usage_records_provider_created_at_idx" ON "ai_usage_records"("provider", "created_at");
CREATE INDEX "ai_usage_records_conversation_id_created_at_idx" ON "ai_usage_records"("conversation_id", "created_at");
ALTER TABLE "leads" ADD COLUMN "utm_source" VARCHAR(255);
ALTER TABLE "orders" ADD COLUMN "lead_id" UUID;
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_lead_id_fkey"
  FOREIGN KEY ("lead_id") REFERENCES "leads"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "orders_lead_id_idx" ON "orders"("lead_id");
