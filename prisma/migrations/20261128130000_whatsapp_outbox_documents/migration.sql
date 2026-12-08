ALTER TABLE "whatsapp_outbox"
  ADD COLUMN "message_type" VARCHAR(20) NOT NULL DEFAULT 'text',
  ADD COLUMN "media_url" VARCHAR(2048),
  ADD COLUMN "media_filename" VARCHAR(255);

ALTER TABLE "whatsapp_outbox"
  ADD CONSTRAINT "whatsapp_outbox_document_payload_check"
  CHECK (("message_type" = 'text' AND "media_url" IS NULL AND "media_filename" IS NULL) OR ("message_type" = 'document' AND "media_url" IS NOT NULL AND "media_filename" IS NOT NULL));