# Workflows de CI / CI workflows

## Português (Brasil)
Contém os workflows do GitHub Actions para validação da aplicação. Mantenha os comandos alinhados ao `package.json`, com instalação reproduzível, lint, testes, build e verificações Prisma/PostgreSQL conforme o escopo.

Use permissões mínimas no `GITHUB_TOKEN`, não exponha secrets em logs e não permita que pipelines de PR façam deploy ou processem dados reais sem gate explícito.

## English
Contains GitHub Actions workflows for application validation. Keep commands aligned with `package.json`, using reproducible installation, lint, tests, builds, and Prisma/PostgreSQL checks as applicable.

Use least-privilege `GITHUB_TOKEN` permissions, never expose secrets in logs, and do not let PR pipelines deploy or process real data without an explicit gate.
