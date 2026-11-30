ALTER TABLE meta_lead_events
  DROP CONSTRAINT IF EXISTS meta_lead_events_customer_id_event_name_key;

ALTER TABLE meta_lead_events
  ADD COLUMN dedupe_key VARCHAR(180),
  ADD COLUMN source_order_id UUID,
  ADD COLUMN value NUMERIC(12, 2),
  ADD COLUMN currency CHAR(3);

UPDATE meta_lead_events
SET dedupe_key = 'customer:' || customer_id::text || ':' || event_name
WHERE dedupe_key IS NULL;

ALTER TABLE meta_lead_events
  ALTER COLUMN dedupe_key SET NOT NULL,
  ADD CONSTRAINT meta_lead_events_dedupe_key_key UNIQUE (dedupe_key);

CREATE INDEX meta_lead_events_customer_id_event_name_idx
  ON meta_lead_events(customer_id, event_name);

CREATE INDEX meta_lead_events_source_order_id_idx
  ON meta_lead_events(source_order_id);
