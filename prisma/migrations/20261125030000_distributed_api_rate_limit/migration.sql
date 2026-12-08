CREATE TABLE "api_rate_limit_buckets" (
  "bucket_key" CHAR(64) NOT NULL,
  "window_started_at" TIMESTAMPTZ(3) NOT NULL,
  "request_count" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "api_rate_limit_buckets_pkey" PRIMARY KEY ("bucket_key")
);

CREATE INDEX "api_rate_limit_buckets_expires_at_idx"
  ON "api_rate_limit_buckets"("expires_at");
