-- MFIT is the source of truth for workout prescription and access.
-- Remove the duplicated local workout editor data model.
DROP TABLE IF EXISTS "protocol_revisions";
DROP TABLE IF EXISTS "protocol_exercises";
DROP TABLE IF EXISTS "protocol_sessions";
DROP TYPE IF EXISTS "WorkoutItemType";

ALTER TABLE "protocols" DROP COLUMN IF EXISTS "version";
ALTER TABLE "protocols" ADD COLUMN "mfit_access_url" VARCHAR(2048);