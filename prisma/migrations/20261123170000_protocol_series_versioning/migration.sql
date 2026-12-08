CREATE TYPE "ProtocolVersionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');
CREATE TYPE "ProtocolAccessStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'SUPERSEDED', 'REVOKED');
CREATE TYPE "ProtocolAccessSource" AS ENUM ('CLUB_TRAIL', 'PREMIUM_MANUAL', 'ESSENTIAL_PURCHASE');

CREATE TABLE "protocol_series" (
  "id" UUID NOT NULL,
  "code" VARCHAR(60) NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "track_key" VARCHAR(80) NOT NULL,
  "sequence" INTEGER NOT NULL,
  "objective" "ProtocolObjective" NOT NULL,
  "training_location" "TrainingLocation" NOT NULL,
  "training_split" "TrainingSplit",
  "training_method" "TrainingMethod" NOT NULL,
  "prescription_profile" "PrescriptionProfile" NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "protocol_series_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "protocol_versions" (
  "id" UUID NOT NULL,
  "series_id" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "name" VARCHAR(160) NOT NULL,
  "description" TEXT,
  "mfit_access_url" VARCHAR(2048),
  "review_status" "ProtocolReviewStatus" NOT NULL DEFAULT 'PENDING',
  "status" "ProtocolVersionStatus" NOT NULL DEFAULT 'DRAFT',
  "legacy_protocol_id" UUID,
  "published_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "protocol_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "product_protocol_access" (
  "id" UUID NOT NULL,
  "product_id" UUID NOT NULL,
  "series_id" UUID NOT NULL,
  "track_key" VARCHAR(80) NOT NULL,
  "sequence" INTEGER NOT NULL,
  "required_previous_completion" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_protocol_access_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "customer_protocol_access" (
  "id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "series_id" UUID NOT NULL,
  "protocol_version_id" UUID NOT NULL,
  "product_id" UUID,
  "status" "ProtocolAccessStatus" NOT NULL DEFAULT 'ACTIVE',
  "source" "ProtocolAccessSource" NOT NULL,
  "auto_update" BOOLEAN NOT NULL DEFAULT false,
  "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMPTZ(3),
  "superseded_at" TIMESTAMPTZ(3),
  CONSTRAINT "customer_protocol_access_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "protocol_series_code_key" ON "protocol_series"("code");
CREATE UNIQUE INDEX "protocol_series_track_key_sequence_key" ON "protocol_series"("track_key", "sequence");
CREATE INDEX "protocol_series_track_key_sequence_idx" ON "protocol_series"("track_key", "sequence");
CREATE UNIQUE INDEX "protocol_versions_legacy_protocol_id_key" ON "protocol_versions"("legacy_protocol_id");
CREATE UNIQUE INDEX "protocol_versions_series_id_version_key" ON "protocol_versions"("series_id", "version");
CREATE INDEX "protocol_versions_series_id_status_version_idx" ON "protocol_versions"("series_id", "status", "version");
CREATE UNIQUE INDEX "product_protocol_access_product_id_series_id_key" ON "product_protocol_access"("product_id", "series_id");
CREATE INDEX "product_protocol_access_product_id_track_key_sequence_idx" ON "product_protocol_access"("product_id", "track_key", "sequence");
CREATE UNIQUE INDEX "customer_protocol_access_customer_id_protocol_version_id_key" ON "customer_protocol_access"("customer_id", "protocol_version_id");
CREATE INDEX "customer_protocol_access_customer_id_status_assigned_at_idx" ON "customer_protocol_access"("customer_id", "status", "assigned_at");
CREATE INDEX "customer_protocol_access_series_id_status_auto_update_idx" ON "customer_protocol_access"("series_id", "status", "auto_update");

ALTER TABLE "protocol_versions" ADD CONSTRAINT "protocol_versions_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "protocol_series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "protocol_versions" ADD CONSTRAINT "protocol_versions_legacy_protocol_id_fkey" FOREIGN KEY ("legacy_protocol_id") REFERENCES "protocols"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "product_protocol_access" ADD CONSTRAINT "product_protocol_access_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "product_protocol_access" ADD CONSTRAINT "product_protocol_access_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "protocol_series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_protocol_access" ADD CONSTRAINT "customer_protocol_access_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_protocol_access" ADD CONSTRAINT "customer_protocol_access_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "protocol_series"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_protocol_access" ADD CONSTRAINT "customer_protocol_access_protocol_version_id_fkey" FOREIGN KEY ("protocol_version_id") REFERENCES "protocol_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "customer_protocol_access" ADD CONSTRAINT "customer_protocol_access_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

WITH classified AS (
  SELECT
    p.*,
    CASE
      WHEN p.code LIKE 'EMG-%' THEN 'WEIGHT_LOSS_BEGINNER'
      WHEN p.code IN ('HPA-001','HPA-002','HPA-003','HPA-004','HPA-005','HPA-006') THEN 'HYPERTROPHY_ADAPTATION'
      WHEN p.code LIKE 'HPA-%' THEN 'HYPERTROPHY_ADVANCED'
      WHEN p.code = 'CAS-001' THEN 'HOME_GENERAL'
      ELSE 'GENERAL'
    END AS track_key,
    ROW_NUMBER() OVER (
      PARTITION BY CASE
        WHEN p.code LIKE 'EMG-%' THEN 'WEIGHT_LOSS_BEGINNER'
        WHEN p.code IN ('HPA-001','HPA-002','HPA-003','HPA-004','HPA-005','HPA-006') THEN 'HYPERTROPHY_ADAPTATION'
        WHEN p.code LIKE 'HPA-%' THEN 'HYPERTROPHY_ADVANCED'
        WHEN p.code = 'CAS-001' THEN 'HOME_GENERAL'
        ELSE 'GENERAL'
      END
      ORDER BY p.code
    ) AS sequence
  FROM "protocols" p
)
INSERT INTO "protocol_series" (
  "id","code","name","track_key","sequence","objective","training_location",
  "training_split","training_method","prescription_profile","created_at","updated_at"
)
SELECT
  gen_random_uuid(), code, name, track_key, sequence, objective, training_location,
  training_split, training_method, prescription_profile, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM classified;

INSERT INTO "protocol_versions" (
  "id","series_id","version","name","description","mfit_access_url",
  "review_status","status","legacy_protocol_id","created_at","updated_at"
)
SELECT
  gen_random_uuid(), s.id, 1, p.name, p.description, p.mfit_access_url,
  p.review_status, 'DRAFT', p.id, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "protocols" p
JOIN "protocol_series" s ON s.code = p.code;

INSERT INTO "product_protocol_access" (
  "id","product_id","series_id","track_key","sequence","required_previous_completion"
)
SELECT
  gen_random_uuid(), product.id, series.id, series.track_key, series.sequence,
  series.sequence > 1
FROM "products" product
CROSS JOIN "protocol_series" series
WHERE product.code = 'CLUBE-TREINADOR-RUAN';

