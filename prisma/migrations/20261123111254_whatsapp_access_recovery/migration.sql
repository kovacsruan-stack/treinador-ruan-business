-- CreateEnum
CREATE TYPE "WhatsAppAccessStatus" AS ENUM ('ACTIVE', 'LIMITED', 'RECOVERY', 'BLOCKED');

-- CreateEnum
CREATE TYPE "RecoveryMessageStatus" AS ENUM ('SCHEDULED', 'SENT', 'RESPONDED', 'STOPPED', 'CONVERTED');

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "whatsapp_marketing_consent_at" TIMESTAMPTZ(3),
ADD COLUMN     "whatsapp_marketing_opt_out_at" TIMESTAMPTZ(3);

-- CreateTable
CREATE TABLE "whatsapp_access" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "status" "WhatsAppAccessStatus" NOT NULL DEFAULT 'LIMITED',
    "support_expires_at" TIMESTAMPTZ(3),
    "recovery_started_at" TIMESTAMPTZ(3),
    "recovery_attempt_count" INTEGER NOT NULL DEFAULT 0,
    "last_recovery_at" TIMESTAMPTZ(3),
    "reason" VARCHAR(80),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "whatsapp_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whatsapp_recovery_messages" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "status" "RecoveryMessageStatus" NOT NULL DEFAULT 'SCHEDULED',
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "sent_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "provider_message_id" VARCHAR(160),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whatsapp_recovery_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_access_customer_id_key" ON "whatsapp_access"("customer_id");

-- CreateIndex
CREATE INDEX "whatsapp_access_status_support_expires_at_idx" ON "whatsapp_access"("status", "support_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_recovery_messages_provider_message_id_key" ON "whatsapp_recovery_messages"("provider_message_id");

-- CreateIndex
CREATE INDEX "whatsapp_recovery_messages_status_scheduled_at_idx" ON "whatsapp_recovery_messages"("status", "scheduled_at");

-- CreateIndex
CREATE UNIQUE INDEX "whatsapp_recovery_messages_customer_id_attempt_number_key" ON "whatsapp_recovery_messages"("customer_id", "attempt_number");

-- AddForeignKey
ALTER TABLE "whatsapp_access" ADD CONSTRAINT "whatsapp_access_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whatsapp_recovery_messages" ADD CONSTRAINT "whatsapp_recovery_messages_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
