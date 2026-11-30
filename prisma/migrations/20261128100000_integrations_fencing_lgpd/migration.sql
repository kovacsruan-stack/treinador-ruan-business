-- Add persisted UUID lease and fencing token for Meta Lead Events
ALTER TABLE "meta_lead_events"
  ADD COLUMN IF NOT EXISTS "lease_token" UUID;

-- Centralized integration configuration and encrypted credentials
CREATE TABLE IF NOT EXISTS "integration_configurations" (
  "id" UUID NOT NULL,
  "tenant_id" VARCHAR(64) NOT NULL DEFAULT 'default',
  "category" VARCHAR(40) NOT NULL,
  "provider_key" VARCHAR(80) NOT NULL,
  "display_name" VARCHAR(160) NOT NULL,
  "adapter_type" VARCHAR(60) NOT NULL,
  "config" JSONB NOT NULL DEFAULT '{}',
  "operational_params" JSONB NOT NULL DEFAULT '{}',
  "encrypted_secrets" JSONB NOT NULL DEFAULT '{}',
  "secret_masks" JSONB NOT NULL DEFAULT '{}',
  "key_version" VARCHAR(20),
  "is_enabled" BOOLEAN NOT NULL DEFAULT false,
  "is_primary" BOOLEAN NOT NULL DEFAULT false,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "lifecycle_status" VARCHAR(40) NOT NULL DEFAULT 'NOT_CONFIGURED',
  "last_tested_at" TIMESTAMPTZ(3),
  "last_test_status" VARCHAR(30),
  "last_test_latency_ms" INTEGER,
  "last_test_message" VARCHAR(500),
  "last_synced_at" TIMESTAMPTZ(3),
  "version" INTEGER NOT NULL DEFAULT 1,
  "updated_by" VARCHAR(120) NOT NULL DEFAULT 'system',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "integration_configurations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "integration_configurations_tenant_id_category_provider_key_key"
    UNIQUE ("tenant_id", "category", "provider_key")
);

CREATE INDEX IF NOT EXISTS "integration_configurations_tenant_id_category_priority_idx"
  ON "integration_configurations"("tenant_id", "category", "priority");
CREATE INDEX IF NOT EXISTS "integration_configurations_tenant_id_lifecycle_status_idx"
  ON "integration_configurations"("tenant_id", "lifecycle_status");

CREATE TABLE IF NOT EXISTS "integration_configuration_revisions" (
  "id" UUID NOT NULL,
  "configuration_id" UUID NOT NULL,
  "tenant_id" VARCHAR(64) NOT NULL,
  "version" INTEGER NOT NULL,
  "config" JSONB NOT NULL DEFAULT '{}',
  "operational_params" JSONB NOT NULL DEFAULT '{}',
  "encrypted_secrets" JSONB NOT NULL DEFAULT '{}',
  "secret_masks" JSONB NOT NULL DEFAULT '{}',
  "key_version" VARCHAR(20),
  "is_enabled" BOOLEAN NOT NULL,
  "is_primary" BOOLEAN NOT NULL,
  "priority" INTEGER NOT NULL,
  "lifecycle_status" VARCHAR(40) NOT NULL,
  "change_reason" VARCHAR(300),
  "changed_by" VARCHAR(120) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "integration_configuration_revisions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "integration_configuration_revisions_configuration_id_versio_key"
    UNIQUE ("configuration_id", "version"),
  CONSTRAINT "integration_configuration_revisions_configuration_id_fkey"
    FOREIGN KEY ("configuration_id") REFERENCES "integration_configurations"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "integration_configuration_revisions_tenant_id_configuratio_idx"
  ON "integration_configuration_revisions"("tenant_id", "configuration_id", "version");
