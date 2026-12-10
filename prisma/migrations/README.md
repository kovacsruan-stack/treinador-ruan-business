# Histórico de migrations / Migration history

## Português (Brasil)
Contém migrations SQL geradas pelo Prisma que registram a evolução incremental do schema do banco. Cada diretório representa uma alteração com ordem temporal e deve permanecer reproduzível em ambientes novos e existentes.

**Regra:** nunca editar ou remover uma migration já aplicada em ambiente compartilhado/produção. Crie uma migration nova, valide em PostgreSQL efêmero, revise impacto nos dados e documente rollback quando aplicável.

## English
Contains Prisma-generated SQL migrations recording the incremental evolution of the database schema. Each directory represents a time-ordered change and must remain reproducible across new and existing environments.

**Rule:** never edit or remove a migration already applied to shared/production environments. Create a new migration, validate it against ephemeral PostgreSQL, review data impact, and document rollback where applicable.
