ALTER TABLE "stripe_subscriptions"
ADD COLUMN "access_blocked_at" TIMESTAMPTZ(3),
ADD COLUMN "access_block_reason" VARCHAR(120);
