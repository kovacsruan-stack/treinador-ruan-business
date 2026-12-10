# Database schema and migrations

## Português (Brasil)
O `schema.prisma` define o modelo; `migrations/` registra sua evolução; `seed.ts` carrega dados iniciais controlados. Migrações são parte do contrato de implantação e devem ser revisadas como código.

Nunca edite migração aplicada em produção. Crie nova migração, teste upgrade a partir do schema anterior e avalie índices, constraints, backfill, rollback e compatibilidade da aplicação. Proteja dados pessoais.

## English
`schema.prisma` defines the data model; `migrations/` records schema evolution; `seed.ts` loads controlled initial data. Migrations are part of the deployment contract and must be reviewed as code.

Never edit a migration already applied in production. Create a new migration, test upgrades from the previous schema, and assess indexes, constraints, backfills, rollback, and application compatibility. Protect personal data.
