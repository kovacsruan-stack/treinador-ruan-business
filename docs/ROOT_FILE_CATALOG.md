# Catálogo de arquivos da raiz / Root file catalog

| Arquivo | Finalidade (PT-BR) | Purpose (EN) |
|---|---|---|
| `.gitignore` | Exclui builds, dependências, dados locais e arquivos ignorados. | Excludes builds, dependencies, local data, and ignored files. |
| `.prettierrc` | Configura formatação Prettier. | Configures Prettier formatting. |
| `.vercelignore` | Define arquivos excluídos do contexto Vercel. | Defines files excluded from the Vercel deployment context. |
| `AGENTS.md` | Instruções para agentes e colaboradores. | Agent and contributor instructions. |
| `README.md` | Apresentação principal e navegação do projeto. | Main project introduction and navigation. |
| `README.pt-BR.md` | Apresentação em português brasileiro. | Brazilian Portuguese introduction. |
| `README.en.md` | Apresentação em inglês. | English introduction. |
| `SECURITY.md` | Política de segurança e reporte de vulnerabilidades. | Security policy and vulnerability reporting. |
| `docker-compose.yml` | Orquestração de serviços para ambientes definidos no arquivo. | Orchestrates services for the environments defined in the file. |
| `eslint.config.mjs` | Configuração de lint ESLint. | ESLint configuration. |
| `nest-cli.json` | Configuração do NestJS CLI. | NestJS CLI configuration. |
| `package-lock.json` | Resolução versionada das dependências npm. | Versioned npm dependency resolution. |
| `package.json` | Scripts, dependências e metadados do projeto. | Project scripts, dependencies, and metadata. |
| `tsconfig.build.json` | Configuração TypeScript específica do build. | TypeScript build configuration. |
| `tsconfig.json` | Configuração base do TypeScript. | Base TypeScript configuration. |

## Cuidados / Notes
Não altere lockfiles manualmente para contornar CI; regenere com a versão suportada do npm e valide `npm ci`. Não publique `.env`, tokens ou dados reais. Verifique `docker-compose.yml` e `.vercelignore` antes de mudar contexto de deploy. / Do not manually edit lockfiles to bypass CI; regenerate with the supported npm version and validate `npm ci`. Never publish `.env` files, tokens, or real data. Review `docker-compose.yml` and `.vercelignore` before changing deployment context.
