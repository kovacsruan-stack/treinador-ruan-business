CREATE TYPE "EssentialTriageStatus" AS ENUM ('AWAITING_PROTOCOL', 'MATCHED');
CREATE TABLE "essential_triage_submissions" (
  "id" UUID NOT NULL,
  "order_id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "answers" JSONB NOT NULL,
  "status" "EssentialTriageStatus" NOT NULL DEFAULT 'AWAITING_PROTOCOL',
  "selected_protocol_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "essential_triage_submissions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "essential_triage_submissions_order_id_key" UNIQUE ("order_id"),
  CONSTRAINT "essential_triage_submissions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "essential_triage_submissions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "essential_triage_submissions_selected_protocol_id_fkey" FOREIGN KEY ("selected_protocol_id") REFERENCES "protocols"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "essential_triage_submissions_customer_id_created_at_idx" ON "essential_triage_submissions"("customer_id", "created_at");
CREATE INDEX "essential_triage_submissions_status_created_at_idx" ON "essential_triage_submissions"("status", "created_at");
