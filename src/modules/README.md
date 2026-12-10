# Módulos de negócio

## Português (Brasil)
Módulos NestJS por capacidade: administração/RBAC, catálogo, checkout, integrações, leads/CRM, Meta Marketing, alertas, webhooks Stripe, retenção, triagem e acesso WhatsApp. Cada módulo deve declarar dependências e expor contratos por controllers e providers.

**Arquitetura:** regras em domain/application; integrações em infrastructure; DTOs/controllers em presentation. Autorize cada endpoint. Ocultar uma tela não protege uma operação.

## English
NestJS modules organized by capability: administration/RBAC, catalog, checkout, integrations, leads/CRM, Meta Marketing, alerts, Stripe webhooks, retention, triage, and WhatsApp access. Each module declares dependencies and exposes contracts through controllers and providers.

**Architecture:** keep rules in domain/application; integrations in infrastructure; DTOs/controllers in presentation. Authorize every endpoint. Hiding a screen does not secure an operation.
