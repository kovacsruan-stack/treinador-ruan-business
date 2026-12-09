# Módulos de domínio / Domain modules

## Português (Brasil)
Organiza funcionalidades da API por domínio de negócio, com módulos separados para administração, catálogo, checkout, health, integrações, leads, Meta Marketing, alertas operacionais, webhooks Stripe, retenção de alunos, triagem e acesso WhatsApp.

Cada módulo deve manter controllers, serviços, DTOs, validação e políticas de autorização coesos. Antes de adicionar um módulo, identifique ownership do domínio, dependências, contratos HTTP/eventos, persistência e testes. Não crie ciclos entre módulos; compartilhe abstrações estáveis por `src/shared/`.

## English
Organizes API features by business domain, with separate modules for administration, catalog, checkout, health, integrations, leads, Meta Marketing, operational alerts, Stripe webhooks, student retention, triage, and WhatsApp access.

Each module should keep controllers, services, DTOs, validation, and authorization policies cohesive. Before adding a module, identify domain ownership, dependencies, HTTP/event contracts, persistence, and tests. Avoid circular module dependencies; share stable abstractions through `src/shared/`.
