ALTER TABLE "webhook_events"
  ADD COLUMN "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "next_attempt_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "locked_at" TIMESTAMPTZ(3),
  ADD COLUMN "lease_token" VARCHAR(36),
  ADD COLUMN "last_error" VARCHAR(500);

-- Preserve historical idempotency: previously processed rows must never be replayed by the new worker.
UPDATE "webhook_events" SET "status" = 'COMPLETED' WHERE "processed_at" IS NOT NULL;

CREATE INDEX "webhook_events_provider_status_next_attempt_at_created_at_idx"
  ON "webhook_events"("provider", "status", "next_attempt_at", "created_at");

ALTER TABLE "webhook_events" ADD CONSTRAINT "webhook_events_status_check"
  CHECK ("status" IN ('PENDING', 'PROCESSING', 'RETRY', 'COMPLETED', 'DEAD'));
