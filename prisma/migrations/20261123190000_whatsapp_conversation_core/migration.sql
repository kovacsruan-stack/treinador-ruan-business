CREATE TYPE "ConversationStatus" AS ENUM ('BOT_ACTIVE', 'HUMAN_PENDING', 'HUMAN_ACTIVE', 'BOT_PAUSED', 'CLOSED');
CREATE TYPE "ConversationMessageDirection" AS ENUM ('INBOUND', 'OUTBOUND');
CREATE TYPE "ConversationMessageStatus" AS ENUM ('RECEIVED', 'QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED');

CREATE TABLE "whatsapp_conversations" (
  "id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "status" "ConversationStatus" NOT NULL DEFAULT 'BOT_ACTIVE',
  "automation_enabled" BOOLEAN NOT NULL DEFAULT true,
  "human_assigned_to" VARCHAR(120),
  "human_taken_over_at" TIMESTAMPTZ(3),
  "last_inbound_at" TIMESTAMPTZ(3),
  "last_outbound_at" TIMESTAMPTZ(3),
  "last_message_at" TIMESTAMPTZ(3),
  "last_intent" VARCHAR(60),
  "last_question_key" VARCHAR(80),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "whatsapp_conversations_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "whatsapp_conversations_customer_id_key" ON "whatsapp_conversations"("customer_id");
CREATE INDEX "whatsapp_conversations_status_last_message_at_idx" ON "whatsapp_conversations"("status", "last_message_at");
ALTER TABLE "whatsapp_conversations" ADD CONSTRAINT "whatsapp_conversations_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "whatsapp_conversation_messages" (
  "id" UUID NOT NULL,
  "conversation_id" UUID NOT NULL,
  "provider_message_id" VARCHAR(180),
  "direction" "ConversationMessageDirection" NOT NULL,
  "status" "ConversationMessageStatus" NOT NULL DEFAULT 'RECEIVED',
  "body" TEXT NOT NULL,
  "intent" VARCHAR(60),
  "metadata" JSONB,
  "occurred_at" TIMESTAMPTZ(3) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "whatsapp_conversation_messages_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "whatsapp_conversation_messages_provider_message_id_key" ON "whatsapp_conversation_messages"("provider_message_id");
CREATE INDEX "whatsapp_conversation_messages_conversation_id_occurred_at_idx" ON "whatsapp_conversation_messages"("conversation_id", "occurred_at");
CREATE INDEX "whatsapp_conversation_messages_status_created_at_idx" ON "whatsapp_conversation_messages"("status", "created_at");
ALTER TABLE "whatsapp_conversation_messages" ADD CONSTRAINT "whatsapp_conversation_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "whatsapp_conversations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
