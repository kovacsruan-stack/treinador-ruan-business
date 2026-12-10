# Persistência e schema Prisma / Prisma schema and persistence

## Português (Brasil)
Contém o schema Prisma, migrations e seed de desenvolvimento. `schema.prisma` descreve entidades e relações; `migrations/` registra alterações incrementais do banco; `seed.ts` prepara dados iniciais para ambientes controlados.

Migrations já aplicadas devem ser tratadas como histórico imutável. Crie novas migrations em vez de editar as antigas. Teste upgrades a partir do schema anterior e revise efeitos em dados, índices, constraints, backfills, plano de rollback e compatibilidade da aplicação antes de aplicar em ambientes compartilhados ou produção. Proteja dados pessoais e mantenha seeds limitados a dados fictícios/controlados.

## English
Contains the Prisma schema, migrations, and development seed. `schema.prisma` describes entities and relations; `migrations/` records incremental database changes; `seed.ts` prepares initial data for controlled environments.

Treat applied migrations as immutable history. Create new migrations instead of editing old ones. Test upgrades from the previous schema and review data effects, indexes, constraints, backfills, rollback plans, and application compatibility before applying changes to shared or production environments. Protect personal data and keep seeds limited to fictitious/controlled data.
