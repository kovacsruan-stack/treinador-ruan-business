CREATE TABLE "whatsapp_inbound_jobs" (
  "id" UUID NOT NULL,
  "message_id" UUID NOT NULL,
  "conversation_id" UUID NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "next_attempt_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "locked_at" TIMESTAMPTZ(3),
  "last_error" VARCHAR(500),
  "completed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "whatsapp_inbound_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "whatsapp_inbound_jobs_message_id_key" UNIQUE ("message_id"),
  CONSTRAINT "whatsapp_inbound_jobs_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "whatsapp_conversation_messages"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "whatsapp_inbound_jobs_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "whatsapp_conversations"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "whatsapp_inbound_jobs_status_next_attempt_at_created_at_idx" ON "whatsapp_inbound_jobs"("status", "next_attempt_at", "created_at");
CREATE INDEX "whatsapp_inbound_jobs_conversation_id_status_created_at_idx" ON "whatsapp_inbound_jobs"("conversation_id", "status", "created_at");
