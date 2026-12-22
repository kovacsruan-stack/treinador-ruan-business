INSERT INTO "products" (
  "id", "code", "name", "description", "accessType", "billingType",
  "billingInterval", "basePrice", "currency", "isActive",
  "createdAt", "updatedAt"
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
  "accessType" = EXCLUDED."accessType",
  "billingType" = EXCLUDED."billingType",
  "billingInterval" = EXCLUDED."billingInterval",
  "basePrice" = EXCLUDED."basePrice",
  "currency" = EXCLUDED."currency",
  "isActive" = true,
  "updatedAt" = CURRENT_TIMESTAMP;
