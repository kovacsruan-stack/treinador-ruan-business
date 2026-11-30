ALTER TABLE "orders"
  ADD COLUMN "checkout_request_key" VARCHAR(36),
  ADD COLUMN "checkout_request_fingerprint" CHAR(64);

CREATE UNIQUE INDEX "orders_checkout_request_key_key"
  ON "orders"("checkout_request_key");
