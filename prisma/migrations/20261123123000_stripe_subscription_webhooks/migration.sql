ALTER TABLE "customers"
ADD COLUMN "stripe_customer_id" VARCHAR(120);

CREATE UNIQUE INDEX "customers_stripe_customer_id_key"
ON "customers"("stripe_customer_id");

CREATE TABLE "stripe_subscriptions" (
  "id" UUID NOT NULL,
  "customer_id" UUID NOT NULL,
  "stripe_subscription_id" VARCHAR(120) NOT NULL,
  "stripe_price_id" VARCHAR(120),
  "status" VARCHAR(40) NOT NULL,
  "current_period_end" TIMESTAMPTZ(3),
  "paid_through" TIMESTAMPTZ(3),
  "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
  "canceled_at" TIMESTAMPTZ(3),
  "latest_invoice_id" VARCHAR(120),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "stripe_subscriptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "stripe_subscriptions_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "stripe_subscriptions_stripe_subscription_id_key"
ON "stripe_subscriptions"("stripe_subscription_id");
CREATE INDEX "stripe_subscriptions_customer_id_status_idx"
ON "stripe_subscriptions"("customer_id", "status");
CREATE INDEX "stripe_subscriptions_status_current_period_end_idx"
ON "stripe_subscriptions"("status", "current_period_end");
