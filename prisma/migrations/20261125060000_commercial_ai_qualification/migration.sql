ALTER TABLE whatsapp_conversations
  ADD COLUMN qualification_data JSONB,
  ADD COLUMN qualification_stage VARCHAR(40);

ALTER TABLE leads
  ADD COLUMN qualification_data JSONB;

CREATE INDEX whatsapp_conversations_qualification_stage_idx
  ON whatsapp_conversations (qualification_stage, updated_at);
