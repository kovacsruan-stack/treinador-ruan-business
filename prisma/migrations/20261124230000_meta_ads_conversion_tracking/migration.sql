ALTER TABLE "orders"
  ADD COLUMN "meta_marketing_consent" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "meta_fbp" VARCHAR(255),
  ADD COLUMN "meta_fbc" VARCHAR(255),
  ADD COLUMN "meta_client_user_agent" VARCHAR(512),
  ADD COLUMN "meta_purchase_event_id" VARCHAR(64),
  ADD COLUMN "meta_purchase_sent_at" TIMESTAMPTZ(3),
  ADD COLUMN "meta_purchase_attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "meta_purchase_last_error" VARCHAR(500);

CREATE UNIQUE INDEX "orders_meta_purchase_event_id_key"
  ON "orders"("meta_purchase_event_id");
