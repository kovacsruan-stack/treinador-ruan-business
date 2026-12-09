# Guia de diretórios / Repository directory guide

## Visão geral / Overview
O repositório organiza uma plataforma comercial em NestJS, Prisma, páginas públicas, automações e documentação de operação. / The repository organizes a commercial platform using NestJS, Prisma, public pages, automations, and operational documentation.

| Diretório | Descrição (PT-BR) | Description (EN) |
|---|---|---|
| `.github/` | Workflows de CI e automação do GitHub. | GitHub Actions and CI automation. |
| `data/` | Material de referência do inventário MFIT; classificar e sanitizar antes de publicar. | MFIT inventory reference material; classify and sanitize before publishing. |
| `docs/` | Arquitetura, catálogo, políticas, integrações, auditorias e runbooks. | Architecture, catalog, policies, integrations, audits, and runbooks. |
| `infra/` | Infraestrutura e automações; inclui integração com n8n. | Infrastructure and automation, including n8n. |
| `prisma/` | Schema, migrations e seed do banco. | Database schema, migrations, and seed. |
| `public/` | Páginas HTML e assets públicos. | Public HTML pages and assets. |
| `scripts/` | Auditorias, manutenção, backup, verificação e testes locais. | Audits, maintenance, backup, verification, and local test scripts. |
| `src/` | API NestJS: bootstrap, módulos de domínio e componentes compartilhados. | NestJS API: bootstrap, domain modules, and shared components. |
| `test/` | Configuração e testes end-to-end. | End-to-end test configuration and scenarios. |

## Subdiretórios relevantes / Relevant subdirectories
- `infra/n8n/`: workflows e instruções para n8n; consultar o README local.
- `prisma/migrations/`: histórico incremental do schema, não editar migrations aplicadas.
- `public/assets/`: recursos visuais consumidos pelas páginas.
- `src/bootstrap/`: configuração de inicialização do servidor.
- `src/modules/`: domínios e funcionalidades da API.
- `src/shared/`: serviços e componentes reutilizáveis.
- `data/mfit-source/`: fontes de referência do inventário; verificar origem e autorização.

## Fronteiras e cuidados / Boundaries and care
1. Não expor dados de alunos, leads, pagamentos ou contatos.
2. Manter autorização e validação no backend, mesmo para páginas sob `public/`.
3. Proteger webhooks, chaves de criptografia e credenciais n8n.
4. Preservar migrations aplicadas e testar novas migrations com PostgreSQL isolado.
5. Executar scripts de backup/restore somente após entender parâmetros e plano de rollback.
6. Manter checkout e workers desabilitados até homologação documentada.
