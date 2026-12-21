CREATE TABLE "product_prices" (
  "id" UUID NOT NULL, "product_id" UUID NOT NULL, "market" VARCHAR(10) NOT NULL,
  "currency" CHAR(3) NOT NULL, "amount" DECIMAL(12,2) NOT NULL,
  "stripe_price_id" VARCHAR(120) NOT NULL, "lookup_key" VARCHAR(120) NOT NULL,
  "upgrade_coupon_id" VARCHAR(120), "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "product_prices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "product_prices_product_id_market_key" ON "product_prices"("product_id","market");
CREATE INDEX "product_prices_market_active_idx" ON "product_prices"("market","active");
ALTER TABLE "product_prices" ADD CONSTRAINT "product_prices_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD COLUMN "market" VARCHAR(10) NOT NULL DEFAULT 'BR';
ALTER TABLE "orders" ADD COLUMN "country_code" CHAR(2);
ALTER TABLE "orders" ADD COLUMN "language" VARCHAR(5) NOT NULL DEFAULT 'pt';
