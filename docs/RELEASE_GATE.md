# Release Gate â€” Treinador Ruan Business

## Current launch scope

The initial commercial release is limited to TREINO-ESSENCIAL. CLUBE-TREINADOR-RUAN and CONSULTORIA-PREMIUM remain outside the first release.

## Mandatory automated checks

Run from the repository root:

- npm ci
- npx prisma generate
- npx prisma validate
- npm run lint
- npm test -- --runInBand
- npm run test:e2e -- --runInBand
- npm run build
- npm run catalog:essential:preflight

The catalog preflight is read-only. Exit code 0 means no catalog blockers were detected; exit code 2 means the release must remain blocked; exit code 1 means the audit itself failed.

## Non-negotiable release conditions

- Checkout remains disabled until explicit commercial/legal approval and Stripe test-mode verification.
- Only the Essential product can be enabled for the first launch.
- Every assigned protocol must have a current, published, approved version and a validated MFIT HTTPS URL.
- Protocol metadata must match its approved classification and series metadata.
- Weekly training distribution must be explicitly approved; never infer frequency from an ABC/ABCD/ABCDE label.
- Payment confirmation must come from a verified Stripe webhook.
- Replayed webhooks and delivery jobs must be idempotent.
- No access is granted before payment confirmation.
- Customer health/injury details must not be sent to marketing analytics.
- WhatsApp sends, Meta events, production deployment, and live payment collection require separate environment readiness and authorization.

## Operational automation target

For eligible purchases, the normal path must be automatic: payment confirmation, triage persistence, deterministic protocol matching, access grant, onboarding message, and delivery reconciliation.

Human handling is limited to exceptional cases: no eligible protocol, inconsistent answers, injury/health escalation, fraud/dispute, customer complaint, or provider outage. The system must alert and preserve the event for safe retry; it must not silently discard it.

## Current blockers from the local read-only audit — 26/11/2026

- Essential product remains DRAFT and requires explicit commercial approval before activation.
- All 16 protocol series are linked through `ProductProtocolAccess`; existing Club links were preserved.
- All 16 protocol versions remain DRAFT / APPROVED / NOT_CURRENT; none is published/current.
- All 16 legacy Protocol records remain DRAFT, so the legacy active-state gate is not satisfied.
- The current session map has complete session counts for all 16 protocols and `reviewRequired=false` for every mapped session. This does not replace the trainer's final content/professional homologation.
- CAS-001 split homologated by trainer decision on 2026-11-26: canonical trainingSplit is ABCDE, with five mapped sessions (A–E). Legacy Protocol and ProtocolSeries metadata were aligned transactionally; protocol/version publication states remain unchanged.
- The read-only preflight currently reports 49 blockers: 1 product activation, 16 series publication/current-version blockers, 16 legacy protocol active-state blockers and 16 protocol eligible-version blockers. CAS-001 split mismatch blockers were eliminated.
- MFIT URLs remain populated and structurally validated for HTTPS/allowed host; no claim is made that links were authenticated inside MFIT or that the destination content remains live/correct.

These are data/professional/commercial approval blockers, not issues to bypass with code. The first release remains blocked.

- EMG-003: decisão do treinador registrada em 26/11/2026. Objetivo principal `CONDITIONING`, secundário `WEIGHT_LOSS`; nome canônico alinhado entre Protocol/Series/Version. A origem PDF/inventário permanece Emagrecimento. Sem campo dedicado a objetivo secundário no schema atual; hierarquia registrada na descrição. Gate de publicação continua bloqueado pelas pendências de homologação gerais.
- Os mapas das 45 sessões estão homologados. A taxonomia exercício-a-exercício também está aprovada: 122/122 entradas `COACH_APPROVED`, incluindo duas entradas mantidas sem grupos musculares por falta de detalhe na fonte. Essa aprovação não libera volume incompleto, intensidade, recuperação, frequência ou publicação.

## Revalidação do gate de catálogo — 28/11/2026

- Executado `npm run catalog:essential:preflight` em `READ_ONLY_DRY_RUN` usando somente consultas.
- Resultado atual: 16 séries vinculadas; 16 protocolos `ACTIVE`; 16 versões `PUBLISHED/APPROVED/CURRENT`; zero warnings; um único blocker `ESSENTIAL_PRODUCT_NOT_ACTIVE`.
- `TREINO-ESSENCIAL` permanece `DRAFT`. Não houve ativação, publicação, escrita no banco ou alteração de preço. A ativação continua dependendo de aprovação comercial explícita.
- Este resultado atualiza a fotografia do audit de 26/11/2026, que registrava 49 blockers históricos antes da publicação/homologação das séries. O histórico de 26/11 foi preservado.
- O preflight não substitui os demais gates: validação de conteúdo profissional, PDF/link MFIT e sequência de entrega, sandbox externo, revisão legal, autorização de checkout e operação de WhatsApp/Meta.

## Revalidação do release gate — 29/11/2026

- Treino Essencial aprovado pelo responsável e agora ACTIVE no catálogo local (R$ 27,90, pagamento único, BRL), com registro auditável.
- catalog:essential:preflight passou: 16 protocolos ACTIVE, 16 versões PUBLISHED/APPROVED/CURRENT, 16 vínculos de série, 0 blockers e 0 warnings.
- O bloqueio de ativação do produto (ESSENTIAL_PRODUCT_NOT_ACTIVE) está resolvido. O release gate de checkout permanece bloqueado por integração Stripe Live ainda não homologada: IDs de produto/preço locais não existem nas contas Stripe Live/Test consultadas, STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET ausentes, webhook HTTPS público não implantado e Stripe webhook worker desativado.
- CHECKOUT_ENABLED=false intencionalmente preservado. GET catálogo 200; POST checkout 503 sem persistência de pedido. Nenhuma cobrança ou deploy ocorreu.
## Stripe Live synchronization update — 29/11/2026

- [x] Stripe Live Product and one-time Price created for Treino Essencial at R$ 27,90 (BRL).
- [x] Stripe Product/Price IDs synchronized to local active catalog.
- [x] Owner decision recorded: no Stripe Tax or automatic tax calculation in this release; R$ 27,90 is the displayed final amount.
- [x] Catalog preflight and targeted checkout/webhook unit tests passed.
- [ ] Publish API behind a stable public HTTPS URL and establish production database connectivity.
- [ ] Create Stripe webhook endpoint against the published HTTPS API and store its whsec_ secret securely.
- [ ] Verify valid Payment Links can be created by the runtime restricted key without broadening its permissions.
- [ ] Apply reviewed pending Prisma migrations after a verified database backup and release window.
- [ ] Run a controlled end-to-end Live payment and confirm webhook processing, local PAID state, access/triage flow and customer redirect.
- [ ] Keep checkout and all outbound WhatsApp workers disabled until the above gates pass.


## Local-first release gate update — 29/11/2026

- [x] Owner decision: remain local until commercial viability is proven; no Git remote, public deploy or paid infrastructure now.
- [x] Landing page explicitly remains in a separate conversation/workstream; do not duplicate it here.
- [x] Full local validation passed (71 Jest suites, 783 tests; 6/6 E2E; formatting, lint, build and Prisma validation).
- [x] PostgreSQL integration suite passed on the isolated treinador_ruan_test database (4 suites, 16 tests).
- [x] Local main DB backup verified; all 33 Prisma migrations applied and status current.
- [x] Evolution API Atendente open with MESSAGES_UPSERT webhook pointing to the local API.
- [ ] Separate the Stripe Live key from the development .env before the next API restart, or set up test-mode Stripe credentials. Keep Live key mode validation strict.
- [ ] Build local synthetic lead-to-qualification-to-triage scenarios with no external messages and clean rollback.
- [ ] Keep fallback providers, WhatsApp outbound, inbound workers, Stripe webhook worker and checkout disabled until explicit approval and controlled sandbox tests.

## Local-first security and parity audit — 30/11/2026

- [x] Read-only Supabase audit: 34/34 local and remote migration names match; 33/33 Prisma model and public table names match.
- [x] All 33 Supabase public tables have RLS enabled.
- [ ] Before enabling any browser-facing Data API access, review the absence of RLS policies and remove unnecessary anon / authenticated grants using the DBA-reviewed procedure in docs/SUPABASE_MIGRATION_DRIFT.md.
- [ ] Review six foreign-key index candidates against real query plans and workload before creating indexes.
- [x] Production environment preflight now enforces TLS for remote PostgreSQL URLs, rejects loopback database endpoints, validates Stripe key pairing and production key mode, and checks integration feature-flag values.
- [x] Twelve automated tests cover the production environment preflight.
- [x] Full local Jest and E2E suites, ESLint, build, Prisma validation and Docker Compose configuration are included in the repeatable validation gate.
- [ ] Detailed schema-level diff (columns, constraints, indexes, enum values, triggers and functions) remains required before any remote schema migration.
- [ ] Live payment, public API and outbound messaging remain disabled until the owner authorizes a controlled release.
- [ ] Local-first decision remains in force; no Git remote, public deployment or paid infrastructure is introduced by this checkpoint.

## Revalidação técnica local — 30/11/2026 (auditoria complementar)

- [x] `npm run format:check`, `npm run lint` e `npm run test:preflight:production` passaram; 12/12 testes do preflight aprovados.
- [x] Suíte Jest completa: 73 suites passaram; 842 testes passaram; 4 suites e 16 testes permaneceram skipped.
- [x] E2E: 1 suite e 6 testes passaram.
- [x] `npm run build`, `npx prisma validate`, `npm run catalog:essential:preflight`, `docker compose -f docker-compose.yml config --quiet` e `git diff --check` passaram.
- [x] Preflight do catálogo: TREINO-ESSENCIAL ACTIVE; 16 protocolos ACTIVE e 16 versões PUBLISHED/APPROVED/CURRENT; zero blockers, warnings ou writes.
- [x] `npm audit --omit=dev --audit-level=high`: zero vulnerabilidades de alta severidade ou superiores nas dependências de produção.
- [x] API local respondeu HTTP 200 em `/api/v1/health/live` e `/api/v1/health/ready`; banco reportado como `ok`. As páginas estáticas `/`, `/admin.html`, `/privacy.html` e `/terms.html` responderam HTTP 200. A landing page existente foi preservada.
- [ ] `npx prisma migrate status` identificou uma migration local pendente: `20261129180000_post_purchase_student_retention`. Não foi executada. Antes de habilitar os fluxos de pós-venda, fazer backup verificado, revisar a migration e aplicar em janela autorizada.
- [ ] A API atualmente ativa na porta 3000 está escutando em `0.0.0.0` (PID 57864 via `logs/start-api-loopback.js`), embora a intenção local-first seja loopback. O processo não foi reiniciado nem alterado para evitar interrupção. Antes de qualquer exposição de rede, corrigir o launcher para `127.0.0.1`, reiniciar em janela controlada e verificar o bind efetivo.
- [ ] Auditoria Supabase de 30/11: 34/34 nomes de migrations remotas e locais e 33/33 nomes de tabelas/modelos coincidem; RLS habilitado nas 33 tabelas; nenhum issue warning/critical retornado pelos advisors. A equivalência detalhada de colunas, constraints, índices, enums e triggers ainda precisa de diff completo.
- [ ] Nenhuma migration, alteração de grants/policies, deploy, restart, envio externo, pagamento ou alteração de segredo foi executada nesta revalidação.

O resultado verde dos testes comprova build e comportamento coberto pelos testes; não elimina os bloqueios operacionais acima nem autoriza publicação, pagamentos reais ou mensagens externas.

## Loopback launcher hardening - 30/11/2026

- [x] Updated `logs/start-api-loopback.js` to explicitly bind `127.0.0.1`; Node syntax check passed.
- [x] Created `logs/start-api-loopback.js.bak.20261130-loopback-hardening` before editing.
- [ ] The already-running PID 57864 was intentionally not restarted. It continues to listen on `0.0.0.0:3000` until a separately authorized maintenance window; verify the listener after a controlled restart.


## Security and retention review - 30/11/2026

- [x] Landing-page verifier corrected and passing: 43 unique IDs, 13 required IDs, 26 active selectors, two legal pages and 41 referenced media assets checked.
- [x] Full `npm run validate` completed with exit code 0: 73 Jest suites / 842 tests passed, 4 suites / 16 tests skipped, 6 E2E tests passed, production preflight 12/12, lint, format, build and Prisma validation passed.
- [x] `npm audit --omit=dev --audit-level=high`: zero production dependency vulnerabilities at this checkpoint. Docker Compose configuration is valid.
- [ ] `prisma migrate status` still reports `20261129180000_post_purchase_student_retention` as pending. The migration was reviewed but not applied; it creates `student_check_ins`, three foreign keys and supporting indexes. Apply only after a verified backup and explicit maintenance authorization.
- [ ] Admin RBAC is not an identity/authentication system: role selection currently reads the caller-controlled `x-admin-role` header and defaults to `SUPER_ADMIN` when absent. The separate local-access guard restricts the admin controller to loopback requests, but RBAC must be bound to a trusted authenticated principal before any multi-user or remote exposure. Do not treat the header as proof of identity.
- [ ] API process PID 57864 remains bound to `0.0.0.0:3000`; corrected launcher will bind `127.0.0.1` on next start. No restart was performed.
- [ ] No remote schema, RLS, grants, data, secret, payment, WhatsApp, deployment or Git remote changes were performed.

The project is not production-ready while the admin identity gap, pending retention migration, API bind, and external end-to-end release gates remain unresolved.

## RBAC allowlist hardening - 30/11/2026

- [x] Role allowlist now uses Object.hasOwn(ADMIN_ROLE_LEVELS, role) instead of the prototype-inclusive in operator.
- [x] Added five focused guard tests, including rejection of __proto__, unknown roles, insufficient permissions and method defaults.
- [x] Full validation passed after the change: 74 Jest suites / 847 tests, 6 E2E tests, 12 production-preflight tests, lint, formatting, build and Prisma validation.
- [ ] This does not resolve the separate identity gap: x-admin-role remains caller-controlled and must be replaced with roles from a trusted authenticated principal before multi-user or remote access.
- [ ] Production Compose still requires an owner-provided .env.production; it was not created, populated or validated with fabricated secrets.
