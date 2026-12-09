# Treinador Ruan Business

The commercial API and business core for Treinador Ruan AI. The service coordinates purchase flows, digital product delivery, MFIT integration, and WhatsApp support. It is not a workout-prescription application.

## Documented customer journey

Lead → offer → checkout → authenticated webhook → order/access → triage → MFIT delivery → WhatsApp support.

## Stack

- Node.js and strict TypeScript.
- NestJS 11.
- PostgreSQL 16 and Prisma ORM 6.
- Stripe Checkout and signed webhooks.
- Meta WhatsApp Cloud API.
- MFIT as the official platform for training records, prescriptions, and delivery.
- n8n as a possible external orchestrator, without financial authority.

## Business and security controls

- Checkout is disabled by default.
- Stripe webhooks validate signatures against the raw request body.
- Financial events use deduplication and idempotency.
- Administrative and internal keys remain server-side.
- Opt-out, human handoff, and risk blocks stop automations.
- AI does not decide payments, prices, access, or exercise prescriptions.
- Clinical cases are routed to human support.
- Do not enable real charges or messages without external approval and explicit authorization.

## Local validation

```bash
npm ci
npm run validate
```

The project also documents unit tests, E2E tests, Prisma validation, and isolated PostgreSQL integration tests. Check the current `package.json` scripts before running commands.

## Operational status

The main README lists pending external homologation, credential configuration, outbox worker provisioning/monitoring, observability, and operational backup policy. Checkout is documented as disabled by default. Do not interpret local tests as production authorization.

## Privacy and publication

This repository handles contact, purchase, and support data, and may receive sensitive reports submitted spontaneously by users. `docs/LEGAL_COMPLIANCE_DRAFT.md` is explicitly marked as an internal draft and must not be published without legal review and owner approval. Keep the repository private until this document, fixtures, logs, data, and Git history have been reviewed.

## AI-assisted development (Vibecoding)

This project is built using Vibecoding, an AI-assisted software development approach. AI tools support solution exploration, implementation, refactoring, documentation, and testing. Requirements, architecture decisions, code review, technical validation, and accountability for the result remain under human direction. AI assistance does not replace tests, security review, legal validation, or functional validation.

## Languages

- [Português (Brasil)](README.pt-BR.md)
- [English](README.en.md)

## Documentation index

Browse the [English documentation index](docs/README.en.md) or the [Portuguese index](docs/README.md) for product scope, architecture, CRM, integrations, MFIT protocols, security, operations, and release evidence.
