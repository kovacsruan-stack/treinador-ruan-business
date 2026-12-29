-- One person (lead) may have many site submissions: lead_id must not be
-- unique, otherwise a second legitimate submission from the same identity
-- fails when linking to the existing lead.
DROP INDEX IF EXISTS "lead_submissions_lead_id_key";
CREATE INDEX IF NOT EXISTS "lead_submissions_lead_id_idx" ON "lead_submissions"("lead_id");
