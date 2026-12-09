# Módulos de domínio do backend

## Português (Brasil)

Cada pasta representa uma capacidade de negócio implementada como módulo NestJS. Os módulos devem manter controllers, serviços, DTOs e regras coesos, respeitando os limites de domínio e evitando acesso direto a dados de outro módulo.

| Módulo | Responsabilidade principal |
|---|---|
| `admin/` | Operações administrativas e gestão interna. |
| `catalog/` | Catálogo público de protocolos, planos ou produtos. |
| `checkout/` | Fluxo de compra e criação de pedidos. |
| `health/` | Health checks e disponibilidade da aplicação. |
| `integrations/` | Adaptadores para serviços externos. |
| `leads/` | Captação, qualificação e ciclo de vida de leads. |
| `meta-marketing/` | Integração e eventos de marketing Meta. |
| `operations-alerts/` | Alertas e sinais operacionais. |
| `stripe-webhooks/` | Recepção e processamento idempotente de eventos Stripe. |
| `student-retention/` | Fluxos de retenção e acompanhamento de alunos. |
| `triage/` | Triagem e classificação de solicitações. |
| `whatsapp-access/` | Acesso, consentimento e controle de conversas WhatsApp. |

### Organização interna

Quando aplicável, as subpastas seguem separação por camadas:
- `application/`: casos de uso e orquestração.
- `domain/`: regras, entidades e políticas do domínio.
- `infrastructure/`: persistência e adaptadores técnicos.
- `presentation/`: controllers, DTOs e contratos HTTP.

Preserve validação de entrada, autorização server-side, isolamento de tenant, idempotência para operações mutáveis e trilhas de auditoria. Não misture segredos ou dados reais de alunos em fixtures.

## English

Each folder represents a business capability implemented as a NestJS module. Modules should keep controllers, services, DTOs, and rules cohesive, respect domain boundaries, and avoid direct access to another module's data.

| Module | Main responsibility |
|---|---|
| `admin/` | Administrative operations and internal management. |
| `catalog/` | Public catalog of protocols, plans, or products. |
| `checkout/` | Purchase and order-creation flow. |
| `health/` | Health checks and application availability. |
| `integrations/` | Adapters for external services. |
| `leads/` | Lead capture, qualification, and lifecycle. |
| `meta-marketing/` | Meta marketing integration and events. |
| `operations-alerts/` | Operational alerts and signals. |
| `stripe-webhooks/` | Stripe event intake and idempotent processing. |
| `student-retention/` | Student retention and follow-up workflows. |
| `triage/` | Request triage and classification. |
| `whatsapp-access/` | WhatsApp access, consent, and conversation controls. |

### Internal organization

Where applicable, modules use layered folders:
- `application/`: use cases and orchestration.
- `domain/`: domain rules, entities, and policies.
- `infrastructure/`: persistence and technical adapters.
- `presentation/`: controllers, DTOs, and HTTP contracts.

Preserve input validation, server-side authorization, tenant isolation, idempotency for mutating operations, and audit trails. Do not place secrets or real student data in fixtures.
