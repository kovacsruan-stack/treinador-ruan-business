CREATE TYPE "LeadContactChannel" AS ENUM ('EMAIL', 'WHATSAPP');
CREATE TYPE "LeadFollowUpStatus" AS ENUM ('PENDING', 'COMPLETED', 'CANCELED');
CREATE TYPE "ConsentPurpose" AS ENUM ('MARKETING_COMMUNICATION', 'TRANSACTIONAL_WHATSAPP', 'AD_TRACKING');
CREATE TYPE "ConsentChannel" AS ENUM ('EMAIL', 'WHATSAPP', 'META_PIXEL', 'UNSPECIFIED');
CREATE TYPE "ConsentAction" AS ENUM ('GRANTED', 'REVOKED');

ALTER TABLE "leads"
  ADD COLUMN "contact_channel" "LeadContactChannel",
  ADD COLUMN "contact_requested_at" TIMESTAMPTZ(3);

CREATE TABLE "lead_follow_ups" (
  "id" UUID NOT NULL,
  "lead_id" UUID NOT NULL,
  "sequence" INTEGER NOT NULL DEFAULT 1,
  "channel" "LeadContactChannel" NOT NULL,
  "status" "LeadFollowUpStatus" NOT NULL DEFAULT 'PENDING',
  "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
  "completed_at" TIMESTAMPTZ(3),
  "canceled_at" TIMESTAMPTZ(3),
  "note" VARCHAR(500),
  "idempotency_key" VARCHAR(180) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "lead_follow_ups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lead_follow_ups_idempotency_key_key" UNIQUE ("idempotency_key"),
  CONSTRAINT "lead_follow_ups_lead_id_sequence_key" UNIQUE ("lead_id", "sequence"),
  CONSTRAINT "lead_follow_ups_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "lead_follow_ups_status_scheduled_at_idx"
  ON "lead_follow_ups"("status", "scheduled_at");
CREATE INDEX "lead_follow_ups_lead_id_status_scheduled_at_idx"
  ON "lead_follow_ups"("lead_id", "status", "scheduled_at");

CREATE TABLE "lead_consent_events" (
  "id" UUID NOT NULL,
  "lead_id" UUID NOT NULL,
  "purpose" "ConsentPurpose" NOT NULL,
  "channel" "ConsentChannel" NOT NULL,
  "action" "ConsentAction" NOT NULL,
  "source" VARCHAR(60) NOT NULL,
  "policy_version" VARCHAR(40) NOT NULL,
  "consent_text" VARCHAR(1000),
  "idempotency_key" VARCHAR(180) NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "lead_consent_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "lead_consent_events_idempotency_key_key" UNIQUE ("idempotency_key"),
  CONSTRAINT "lead_consent_events_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "lead_consent_events_lead_id_purpose_occurred_at_idx"
  ON "lead_consent_events"("lead_id", "purpose", "occurred_at");

CREATE TABLE "customer_consent_events" (
  "id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "purpose" "ConsentPurpose" NOT NULL,
  "channel" "ConsentChannel" NOT NULL,
  "action" "ConsentAction" NOT NULL,
  "source" VARCHAR(60) NOT NULL,
  "policy_version" VARCHAR(40) NOT NULL,
  "consent_text" VARCHAR(1000),
  "idempotency_key" VARCHAR(180) NOT NULL,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "customer_consent_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "customer_consent_events_idempotency_key_key" UNIQUE ("idempotency_key"),
  CONSTRAINT "customer_consent_events_customer_id_fkey"
    FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "customer_consent_events_customer_id_purpose_occurred_at_idx"
  ON "customer_consent_events"("customer_id", "purpose", "occurred_at");

-- Preserve existing explicit consent timestamps as historical evidence.
INSERT INTO "lead_consent_events"
  ("id", "lead_id", "purpose", "channel", "action", "source", "policy_version", "idempotency_key", "occurred_at")
SELECT
  gen_random_uuid(), "id", 'MARKETING_COMMUNICATION', 'UNSPECIFIED', 'GRANTED',
  'legacy_timestamp', 'legacy-v1', 'legacy:lead:' || "id" || ':marketing:grant',
  "marketing_consent_at"
FROM "leads"
WHERE "marketing_consent_at" IS NOT NULL
ON CONFLICT ("idempotency_key") DO NOTHING;

INSERT INTO "customer_consent_events"
  ("id", "customer_id", "purpose", "channel", "action", "source", "policy_version", "idempotency_key", "occurred_at")
SELECT
  gen_random_uuid(), "id", 'TRANSACTIONAL_WHATSAPP', 'WHATSAPP', 'GRANTED',
  'legacy_timestamp', 'legacy-v1', 'legacy:customer:' || "id" || ':transactional-whatsapp:grant',
  "whatsapp_opt_in_at"
FROM "customers"
WHERE "whatsapp_opt_in_at" IS NOT NULL
ON CONFLICT ("idempotency_key") DO NOTHING;

INSERT INTO "customer_consent_events"
  ("id", "customer_id", "purpose", "channel", "action", "source", "policy_version", "idempotency_key", "occurred_at")
SELECT
  gen_random_uuid(), "id", 'MARKETING_COMMUNICATION', 'WHATSAPP', 'GRANTED',
  'legacy_timestamp', 'legacy-v1', 'legacy:customer:' || "id" || ':whatsapp-marketing:grant',
  "whatsapp_marketing_consent_at"
FROM "customers"
WHERE "whatsapp_marketing_consent_at" IS NOT NULL
ON CONFLICT ("idempotency_key") DO NOTHING;

INSERT INTO "customer_consent_events"
  ("id", "customer_id", "purpose", "channel", "action", "source", "policy_version", "idempotency_key", "occurred_at")
SELECT
  gen_random_uuid(), "id", 'MARKETING_COMMUNICATION', 'WHATSAPP', 'REVOKED',
  'legacy_timestamp', 'legacy-v1', 'legacy:customer:' || "id" || ':whatsapp-marketing:revoke',
  "whatsapp_marketing_opt_out_at"
FROM "customers"
WHERE "whatsapp_marketing_opt_out_at" IS NOT NULL
ON CONFLICT ("idempotency_key") DO NOTHING;

INSERT INTO "customer_consent_events"
  ("id", "customer_id", "purpose", "channel", "action", "source", "policy_version", "idempotency_key", "occurred_at")
SELECT
  gen_random_uuid(), "id", 'AD_TRACKING', 'META_PIXEL', 'GRANTED',
  'legacy_timestamp', 'legacy-v1', 'legacy:customer:' || "id" || ':meta-tracking:grant',
  "meta_marketing_consent_at"
FROM "customers"
WHERE "meta_marketing_consent_at" IS NOT NULL
ON CONFLICT ("idempotency_key") DO NOTHING;

INSERT INTO "customer_consent_events"
  ("id", "customer_id", "purpose", "channel", "action", "source", "policy_version", "idempotency_key", "occurred_at")
SELECT
  gen_random_uuid(), "id", 'AD_TRACKING', 'META_PIXEL', 'REVOKED',
  'legacy_timestamp', 'legacy-v1', 'legacy:customer:' || "id" || ':meta-tracking:revoke',
  "meta_marketing_opt_out_at"
FROM "customers"
WHERE "meta_marketing_opt_out_at" IS NOT NULL
ON CONFLICT ("idempotency_key") DO NOTHING;
