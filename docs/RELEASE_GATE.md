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
