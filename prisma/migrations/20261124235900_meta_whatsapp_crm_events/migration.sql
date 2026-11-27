ALTER TABLE customers
  ADD COLUMN meta_marketing_consent_at TIMESTAMPTZ(3),
  ADD COLUMN meta_marketing_opt_out_at TIMESTAMPTZ(3),
  ADD COLUMN meta_ctwa_clid VARCHAR(512),
  ADD COLUMN meta_page_id VARCHAR(40);

CREATE TABLE meta_lead_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  event_name VARCHAR(40) NOT NULL,
  event_id VARCHAR(64) NOT NULL,
  event_time TIMESTAMPTZ(3) NOT NULL,
  action_source VARCHAR(40) NOT NULL DEFAULT 'business_messaging',
  ctwa_clid VARCHAR(512),
  lead_stage VARCHAR(40),
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  locked_at TIMESTAMPTZ(3),
  sent_at TIMESTAMPTZ(3),
  last_error VARCHAR(500),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT meta_lead_events_event_id_key UNIQUE (event_id),
  CONSTRAINT meta_lead_events_customer_id_event_name_key UNIQUE (customer_id, event_name)
);
CREATE INDEX meta_lead_events_status_next_attempt_at_idx ON meta_lead_events(status, next_attempt_at);
