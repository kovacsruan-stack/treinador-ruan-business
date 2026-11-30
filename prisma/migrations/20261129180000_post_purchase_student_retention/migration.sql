-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "CheckInStatus" AS ENUM ('SCHEDULED', 'READY', 'SENT', 'RESPONDED', 'COMPLETED', 'CANCELED', 'SKIPPED', 'FAILED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "CheckInType" AS ENUM ('DAY_7_ONBOARDING', 'DAY_15_SATISFACTION', 'DAY_30_RETENTION', 'DAY_45_PROGRESS', 'DAY_60_PROGRESS', 'DAY_90_RENEWAL');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "CheckInFeedbackCategory" AS ENUM ('SATISFIED', 'NEEDS_SUPPORT', 'ACCESS_ISSUE', 'TRAINING_QUESTION', 'LOW_ENGAGEMENT', 'DISSATISFIED', 'REFUND_REQUEST', 'CANCEL_REQUEST', 'HUMAN_REQUEST', 'UNKNOWN');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "student_check_ins" (
    "id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "journey_id" UUID NOT NULL,
    "type" "CheckInType" NOT NULL,
    "status" "CheckInStatus" NOT NULL DEFAULT 'SCHEDULED',
    "channel" "LeadContactChannel" NOT NULL DEFAULT 'WHATSAPP',
    "scheduled_for" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_attempt_at" TIMESTAMPTZ(3),
    "sent_at" TIMESTAMPTZ(3),
    "responded_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "feedback_category" "CheckInFeedbackCategory",
    "feedback_summary" TEXT,
    "internal_notes" TEXT,
    "idempotency_key" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_check_ins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "student_check_ins_idempotency_key_key" ON "student_check_ins"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "student_check_ins_journey_id_type_key" ON "student_check_ins"("journey_id", "type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_check_ins_status_scheduled_for_idx" ON "student_check_ins"("status", "scheduled_for");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_check_ins_customer_id_status_idx" ON "student_check_ins"("customer_id", "status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_check_ins_order_id_idx" ON "student_check_ins"("order_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "student_check_ins_feedback_category_idx" ON "student_check_ins"("feedback_category");

-- AddForeignKey
DO $$ BEGIN
    ALTER TABLE "student_check_ins" ADD CONSTRAINT "student_check_ins_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "student_check_ins" ADD CONSTRAINT "student_check_ins_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "student_check_ins" ADD CONSTRAINT "student_check_ins_journey_id_fkey" FOREIGN KEY ("journey_id") REFERENCES "journeys"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
