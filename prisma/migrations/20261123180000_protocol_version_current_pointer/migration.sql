ALTER TABLE "protocol_versions"
  ADD COLUMN "is_current" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "protocol_versions_one_current_per_series_key"
  ON "protocol_versions"("series_id")
  WHERE "is_current" = true;
