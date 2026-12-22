INSERT INTO "products" (
  "id", "code", "name", "description", "access_type", "billing_type",
  "billing_interval", "base_price", "currency", "is_active",
  "created_at", "updated_at"
) VALUES (
  '00000000-0000-4000-8000-000000000197',
  'CONSULTORIA-ACOMPANHADA',
  'Consultoria Acompanhada',
  'Acompanhamento mensal individual com treino personalizado, ajustes contínuos e suporte direto.',
  'PREMIUM_MANUAL',
  'RECURRING',
  'MONTHLY',
  197.00,
  'BRL',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "access_type" = EXCLUDED."access_type",
  "billing_type" = EXCLUDED."billing_type",
  "billing_interval" = EXCLUDED."billing_interval",
  "base_price" = EXCLUDED."base_price",
  "currency" = EXCLUDED."currency",
  "is_active" = true,
  "updated_at" = CURRENT_TIMESTAMP;
