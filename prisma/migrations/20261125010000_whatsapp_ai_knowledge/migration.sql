CREATE TYPE "WhatsAppKnowledgeStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

CREATE TABLE "whatsapp_knowledge_entries" (
  "id" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "category" VARCHAR(60) NOT NULL,
  "content" TEXT NOT NULL,
  "status" "WhatsAppKnowledgeStatus" NOT NULL DEFAULT 'DRAFT',
  "version" INTEGER NOT NULL DEFAULT 1,
  "created_by" VARCHAR(120) NOT NULL,
  "updated_by" VARCHAR(120) NOT NULL,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "whatsapp_knowledge_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "whatsapp_knowledge_entries_status_category_updated_at_idx"
ON "whatsapp_knowledge_entries"("status", "category", "updated_at");
