# Mapa de diretórios — Treinador Ruan Business

## Papel do repositório
Plataforma de operação comercial e atendimento com backend NestJS, Prisma, integrações e automações.

## Estrutura observada na branch main

| Caminho | Responsabilidade |
|---|---|
| `src/` | Módulos e serviços da aplicação NestJS |
| `prisma/` | Schema e migrations do banco |
| `public/` | Recursos estáticos |
| `data/` | Dados auxiliares do projeto; revisar privacidade antes de publicar |
| `infra/` | Configurações de infraestrutura e automações, incluindo n8n |
| `scripts/` | Scripts de manutenção e desenvolvimento |
| `test/` | Testes automatizados |
| `docs/` | Arquitetura, operação, segurança, decisões e auditorias |
| `.github/workflows/` | CI |
| `docker-compose.yml` | Orquestração local/serviços de apoio |

## Pontos de entrada

- [README principal](../README.md)
- [Instruções para agentes](../AGENTS.md)
- [Índice documental](README.md)
- [Schema Prisma](../prisma/schema.prisma)
- [Política de segurança](../SECURITY.md)

## Cuidados para reorganização

1. Trate `prisma/migrations/` como histórico imutável; novas alterações devem gerar novas migrations.
2. Antes de mover módulos, rastreie imports, providers NestJS, módulos, scripts e testes.
3. Preserve contratos de webhooks, integrações WhatsApp, MFIT, pagamentos e eventos.
4. Não publique dados reais de alunos, leads, contatos ou tokens presentes em arquivos locais.
5. A pasta `infra/` pode conter workflows independentes; preserve caminhos referenciados por Compose e automações.
6. Arquivos de imagem com hash igual podem ter nomes usados em páginas distintas; rastreie HTML, CSS e templates antes de unificar.

## Regra de manutenção
Toda mudança de módulo/domínio deve atualizar o índice e os documentos de arquitetura e integração correspondentes.