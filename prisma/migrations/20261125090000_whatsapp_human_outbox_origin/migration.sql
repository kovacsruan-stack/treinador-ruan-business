ALTER TABLE "whatsapp_outbox"
ADD COLUMN "origin" VARCHAR(20) NOT NULL DEFAULT 'AI';

ALTER TABLE "whatsapp_outbox"
ADD CONSTRAINT "whatsapp_outbox_origin_check"
CHECK ("origin" IN ('AI', 'HUMAN'));
