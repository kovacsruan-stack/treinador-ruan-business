CREATE TYPE "ProductBillingType" AS ENUM ('ONE_TIME', 'RECURRING');
CREATE TYPE "BillingInterval" AS ENUM ('MONTHLY');
ALTER TABLE "products"
  ADD COLUMN "billing_type" "ProductBillingType" NOT NULL DEFAULT 'ONE_TIME',
  ADD COLUMN "billing_interval" "BillingInterval";
ALTER TABLE "products"
  ADD CONSTRAINT "products_billing_interval_consistency"
  CHECK (("billing_type" = 'ONE_TIME' AND "billing_interval" IS NULL)
      OR ("billing_type" = 'RECURRING' AND "billing_interval" IS NOT NULL));
