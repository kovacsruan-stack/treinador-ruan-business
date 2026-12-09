# Persistência e schema Prisma / Prisma schema and persistence

## Português (Brasil)
Contém o schema Prisma, migrations e seed de desenvolvimento. `schema.prisma` descreve entidades e relações; `migrations/` registra alterações incrementais do banco; `seed.ts` prepara dados iniciais para ambientes controlados.

Migrations já aplicadas devem ser tratadas como histórico imutável. Crie novas migrations em vez de editar as antigas. Revise efeitos de alterações em dados, índices, chaves estrangeiras e compatibilidade antes de aplicar em ambientes compartilhados ou produção.

## English
Contains the Prisma schema, migrations, and development seed. `schema.prisma` describes entities and relations; `migrations/` records incremental database changes; `seed.ts` prepares initial data for controlled environments.

Treat applied migrations as immutable history. Create new migrations instead of editing old ones. Review data effects, indexes, foreign keys, and compatibility before applying changes to shared or production environments.
