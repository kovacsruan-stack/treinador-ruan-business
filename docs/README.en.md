# Documentation — Treinador Ruan Business

Central index for the Treinador Ruan AI commercial core. The service coordinates acquisition, checkout, orders, MFIT delivery, CRM, agents, and WhatsApp support. It is not a workout-prescription system.

## Start here

| Goal | Document |
|---|---|
| Understand product scope and boundaries | [Project scope](PROJECT_SCOPE.md) · [Product vision](PRODUCT_VISION.md) |
| Understand architecture | [Architecture](ARCHITECTURE.md) |
| Review decisions and continuity | [Decisions](DECISIONS.md) · [Continuity state](CONTINUITY_STATE.md) |
| Understand API security | [API security matrix](API_SECURITY_MATRIX.md) |
| Configure the environment | [Configuration guide](CONFIGURATION_GUIDE.md) |
| Assess operational readiness | [Production readiness](PRODUCTION_READINESS.md) · [Release gate](RELEASE_GATE.md) |
| Review AI and permissions | [Agent tools and permissions](AGENT_TOOLS_AND_PERMISSIONS.md) |

## Topic index

### 1. Product, scope, and commercial execution
- [Product vision](PRODUCT_VISION.md)
- [Project scope](PROJECT_SCOPE.md)
- [Commercial execution plan](COMMERCIAL_EXECUTION_PLAN.md)
- [MVP backlog](MVP_BACKLOG.md)
- [Automated launch backlog](AUTOMATED_LAUNCH_BACKLOG.md)
- [Project progress](PROJECT_PROGRESS.md)
- [Development changelog](CHANGELOG_DEVELOPMENT.md)

### 2. Architecture, CRM, and funnel
- [Architecture](ARCHITECTURE.md)
- [Admin CRM](ADMIN_CRM.md)
- [Hybrid funnel and AI providers](HYBRID_FUNNEL_AND_AI_PROVIDERS.md)
- [Lead scoring and distribution](LEAD_SCORING_DISTRIBUTION.md)
- [AI commercial qualification](AI_COMMERCIAL_QUALIFICATION.md)
- [Follow-up and consent](FOLLOW_UP_AND_CONSENT.md)
- [Arsenal automation integration](ARSENAL_AUTOMATION_INTEGRATION.md)
- [Arsenal AI system adaptation](ARSENAL_AI_SYSTEM_01_ADAPTATION.md)

### 3. APIs, integrations, and channels
- [API integrations](API_INTEGRATIONS.md)
- [API security matrix](API_SECURITY_MATRIX.md)
- [Meta Ads tracking](META_ADS_TRACKING.md)
- [Meta WhatsApp CRM events](META_WHATSAPP_CRM_EVENTS.md)
- [WhatsApp conversations](WHATSAPP_CONVERSATION.md)
- [Post-purchase WhatsApp onboarding](POST_PURCHASE_WHATSAPP_ONBOARDING.md)
- [WhatsApp MFIT PDF onboarding](WHATSAPP_MFIT_PDF_ONBOARDING.md)
- [Stripe webhooks](stripe-webhooks.md)
- [Stripe Sandbox runbook](STRIPE_SANDBOX_RUNBOOK.md)

### 4. MFIT, protocols, and training content
- [MFIT exercise inventory](MFIT_EXERCISE_INVENTORY.md)
- [MFIT link audit](MFIT_LINK_AUDIT_20261126.md)
- [MFIT session and muscle mapping](MFIT_SESSION_MUSCLE_MAPPING.md)
- [Exercise taxonomy audit](EXERCISE_TAXONOMY_AUDIT.md)
- [Muscle volume policy](MUSCLE_VOLUME_POLICY.md)
- [Essential protocol matrix](ESSENTIAL_PROTOCOL_MATRIX.md)
- [Protocol recovery and dose audit](PROTOCOL_RECOVERY_DOSE_AUDIT.md)
- [Protocol versioning](PROTOCOL_VERSIONING.md)
- [Ruan AI training blueprint](RUAN_IA_TRAINING_BLUEPRINT.md)
- [Ruan intelligence and learning](RUAN_INTELLIGENCE_LEARNING.md)
- [Three-plan lifecycle specification](THREE_PLAN_LIFECYCLE_SPEC.md)

### 5. Security, privacy, and compliance
- [Security operations](SECURITY_OPERATIONS.md)
- [Legal compliance draft](LEGAL_COMPLIANCE_DRAFT.md)
- [EMG003 classification decision](EMG003_CLASSIFICATION_DECISION_20261126.md)
- [Repository security policy](../SECURITY.md)

> **Caution:** `LEGAL_COMPLIANCE_DRAFT.md` is an internal draft, not an approved policy. Do not publish personal data, fixtures, logs, or legal documents without review and authorization.

### 6. Operations, observability, and quality
- [Configuration guide](CONFIGURATION_GUIDE.md)
- [Operations runbooks](OPERATIONS_RUNBOOKS.md)
- [HTTP observability](HTTP_OBSERVABILITY.md)
- [PostgreSQL integration tests](POSTGRES_INTEGRATION_TESTS.md)
- [Test results](TEST_RESULTS.md)
- [Full-stack audit](FULLSTACK_AUDIT_20261126.md)
- [Landing page homologation](LANDING_PAGE_HOMOLOGATION.md)
- [Catalog publication hardening](CATALOG_PUBLICATION_HARDENING_20261125.md)

### 7. Releases and continuity
- [Release checklist](RELEASE_CHECKLIST.md)
- [Release gate](RELEASE_GATE.md)
- [Production readiness](PRODUCTION_READINESS.md)
- [Continuity state](CONTINUITY_STATE.md)

## How to interpret status and evidence

- Vision, backlog, and architecture documents describe intent or plans; they do not prove implementation.
- Test reports and audits are dated and must be checked against current code and environments.
- Local homologation does not prove external provider approval or production readiness.
- Checkout, real messages, publication, and deployment require configuration, homologation, and explicit authorization.
- AI must not be treated as a financial, clinical, or prescription authority; sensitive decisions remain under deterministic controls and human review.

## Maintenance conventions

1. Update this index when documents are added or renamed.
2. Preserve paths used by code, scripts, tests, migrations, and automations.
3. Do not change applied migrations without an evolution and compatibility strategy.
4. Keep credentials, real customer data, and sensitive payloads out of Git.
5. Distinguish implementation, local testing, external homologation, and production.
6. Keep Vibecoding transparent; review, decisions, validation, and accountability remain human responsibilities.

## Contributor and agent instructions

Read the repository-specific [AGENTS.md](../AGENTS.md) before changing code, documentation, or infrastructure. It defines the project scope, validation commands, security boundaries, generated-file policy, and safe structural-change criteria.
## Repository structure

- [Repository map](REPOSITORY_MAP.md) — overview of NestJS, database, infrastructure, and public frontend layers.
- [Directory guide](REPOSITORY_DIRECTORY_GUIDE.md) — directory responsibilities and operational boundaries.
- [Duplicate cleanup audit](DUPLICATE_CLEANUP.md) — files with identical hashes, potential consumers, and cleanup decisions.
- [Root file catalog](ROOT_FILE_CATALOG.md) — purpose of root-level build, dependency, deployment, and security files.
