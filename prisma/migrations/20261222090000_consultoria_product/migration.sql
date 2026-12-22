INSERT INTO "products" (
  "id", "code", "name", "description", "price", "billing_type",
  "billing_interval", "currency", "status", "created_at", "updated_at"
) VALUES (
  '00000000-0000-4000-8000-000000000197',
  'CONSULTORIA-ACOMPANHADA',
  'Consultoria Acompanhada',
  'Acompanhamento mensal individual com treino personalizado, ajustes contínuos e suporte direto.',
  197.00,
  'RECURRING',
  'MONTHLY',
  'BRL',
  'ACTIVE',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("code") DO UPDATE SET
  "name" = EXCLUDED."name",
  "description" = EXCLUDED."description",
  "price" = EXCLUDED."price",
  "billing_type" = EXCLUDED."billing_type",
  "billing_interval" = EXCLUDED."billing_interval",
  "currency" = EXCLUDED."currency",
  "status" = 'ACTIVE',
  "updated_at" = CURRENT_TIMESTAMP;
