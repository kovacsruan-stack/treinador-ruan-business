# Catálogo de arquivos da raiz

## Português (Brasil)

| Arquivo | Finalidade |
|---|---|
| `.gitignore` | Exclusões de arquivos locais/temporários. |
| `.prettierrc` | Regras de formatação Prettier. |
| `.vercelignore` | Exclusões do contexto de publicação Vercel. |
| `AGENTS.md` | Instruções de engenharia e limites de automação. |
| `README.md`, `README.pt-BR.md`, `README.en.md` | Apresentação do produto e instruções de execução. |
| `SECURITY.md` | Política de segurança e reporte. |
| `docker-compose.yml` | Serviços locais para desenvolvimento/homologação. |
| `eslint.config.mjs` | Configuração de lint. |
| `nest-cli.json` | Configuração da CLI NestJS. |
| `package.json` | Scripts e dependências Node. |
| `package-lock.json` | Árvore exata de dependências npm para instalação reproduzível. |
| `tsconfig.json` | Configuração TypeScript geral. |
| `tsconfig.build.json` | Configuração TypeScript específica do build. |

## English

| File | Purpose |
|---|---|
| `.gitignore` | Local/temporary file exclusions. |
| `.prettierrc` | Prettier formatting rules. |
| `.vercelignore` | Exclusions from the Vercel deployment context. |
| `AGENTS.md` | Engineering instructions and automation boundaries. |
| `README.md`, `README.pt-BR.md`, `README.en.md` | Product introduction and run instructions. |
| `SECURITY.md` | Security policy and reporting guidance. |
| `docker-compose.yml` | Local development/homologation services. |
| `eslint.config.mjs` | Lint configuration. |
| `nest-cli.json` | NestJS CLI configuration. |
| `package.json` | Node scripts and dependencies. |
| `package-lock.json` | Exact npm dependency tree for reproducible installs. |
| `tsconfig.json` | General TypeScript configuration. |
| `tsconfig.build.json` | Build-specific TypeScript configuration. |

## Segurança e operação / Security and operations

Não inclua segredos ou dados reais em exemplos. Mantenha webhooks, checkout, workers e integrações comerciais em homologação até validar credenciais, idempotência, consentimento, observabilidade, recuperação e autorização. Do not include secrets or real data in examples. Keep webhooks, checkout, workers, and commercial integrations in staging until credentials, idempotency, consent, observability, recovery, and authorization are validated.
