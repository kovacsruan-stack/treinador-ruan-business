CREATE TYPE "WhatsAppOutboxStatus" AS ENUM ('PENDING', 'PROCESSING', 'SENT', 'FAILED', 'DEAD');
CREATE TABLE "whatsapp_outbox" (
  "id" UUID NOT NULL,
  "conversation_id" UUID NOT NULL,
  "idempotency_key" VARCHAR(180) NOT NULL,
  "recipient_e164" VARCHAR(20) NOT NULL,
  "body" TEXT NOT NULL,
  "status" "WhatsAppOutboxStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "next_attempt_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "locked_at" TIMESTAMPTZ(3),
  "provider_message_id" VARCHAR(180),
  "last_error" VARCHAR(500),
  "sent_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "whatsapp_outbox_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "whatsapp_outbox_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "whatsapp_conversations"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "whatsapp_outbox_idempotency_key_key" ON "whatsapp_outbox"("idempotency_key");
CREATE INDEX "whatsapp_outbox_status_next_attempt_at_idx" ON "whatsapp_outbox"("status", "next_attempt_at");
