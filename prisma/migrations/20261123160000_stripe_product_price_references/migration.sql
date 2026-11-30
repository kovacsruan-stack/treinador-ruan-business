ALTER TABLE "products"
  ADD COLUMN "stripe_product_id" VARCHAR(120),
  ADD COLUMN "stripe_price_id" VARCHAR(120);

CREATE UNIQUE INDEX "products_stripe_product_id_key"
  ON "products"("stripe_product_id");

CREATE UNIQUE INDEX "products_stripe_price_id_key"
  ON "products"("stripe_price_id");
