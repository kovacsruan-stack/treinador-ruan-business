> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Project Progress ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â Treinador Ruan Business

Date: 2026-11-25
Scope: initial sale of TREINO-ESSENCIAL only. Clube and Consultoria Premium are excluded.

## Estimated progress

- Engineering implementation: 64.85% (weighted estimate across the launch workstreams below).
- Production/sales readiness: 21% (gated by catalog approvals, provider credentials, legal readiness, and end-to-end homologation).

The percentages are planning estimates, not automated coverage metrics. Existing code is not counted as production-ready until its external integration and failure paths are homologated.

| Workstream                                    | Weight | Estimated completion | Current state                                                                                                                                                                                                          |
| --------------------------------------------- | -----: | -------------------: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform, API, database and baseline security |    15% |                  92% | Core modules, lead capture/CRM APIs, attribution persistence, safe request correlation and liveness/readiness work locally                                                                                             |
| Product catalog and protocol governance       |    20% |                  30% | Readiness preflight and publication guards exist; Essential has no series links and protocol versions remain drafts                                                                                                    |
| Checkout and Stripe                           |    15% |                  92% | HTTP idempotency, HMAC-SHA-256 fingerprint validation, durable signed-webhook worker, isolated PostgreSQL migration, concurrent lease recovery and local queue health; Stripe TEST homologation/reconciliation pending |
| Paid triage and automatic protocol matching   |    15% |                  65% | Deterministic matcher integrated; current catalog intentionally yields no eligible protocol                                                                                                                            |
| MFIT and WhatsApp delivery                    |    15% |                  80% | Duplicate retry recovery, bounded AI context, OpenAI primary, three gated fallbacks, four-role agent routing, verified payment/access context, token/cost ledger and outbox; Meta homologation absent                  |
| Meta attribution and analytics                |     5% |                  65% | UTM/fbclid capture and paid-order lead attribution exist; real event validation and provider credentials absent                                                                                                        |
| Legal, privacy and consent readiness          |     5% |                  15% | Requirements documented; public legal pages and final approvals remain                                                                                                                                                 |
| Monitoring, operations and exception handling |     5% |                  40% | HTTP JSON logs and request correlation added; dashboards and alerts remain                                                                                                                                             |
| CI, E2E and release process                   |     5% |                  70% | CI now provisions PostgreSQL, applies migrations and runs integration tests; release/rollback rehearsal remains                                                                                                        |

Weighted implementation estimate: 64.85%, rounded to 65%.

## Completed in this work session

- Read-only Essential catalog preflight with release-blocking exit codes.
- Release gate documentation and GitHub Actions CI workflow.
- Protocol publication now requires a draft version, approved review, consistent series/legacy metadata and an approved classification; legacy protocol activation is transactional.
- Deterministic Essential protocol matcher.
- Automatic matching attempt after paid triage submission and on idempotent pending replays.
- Automatic access grant and triage match occur in one database transaction.
- Unmatched/ambiguous cases remain pending and are audited; no partial access is granted.
- Administrative protocol assignment cannot bypass the same matching rules.
- Unit tests cover matching, ambiguity, frequency restrictions, unsafe URLs, classification mismatches and replay behavior.

## Verified locally

- Lint passed.
- Unit tests: 317 passed, 2 skipped; 39 suites passed and 1 suite skipped.
- E2E: 3 passed (health/readiness only).
- NestJS build passed.
- Prisma schema validation passed.
- Prettier passed for modified files.
- Preflight script TypeScript check passed.
- Local API readiness returned OK and database readiness returned OK.

## Current hard blockers

1. TREINO-ESSENCIAL remains DRAFT and has zero linked protocol series.
2. All 16 legacy protocol versions remain DRAFT / APPROVED / NOT_CURRENT.
3. Protocol session maps still require coach homologation.
4. CAS-001 database split is ABC while technical classification is ABCDE.
5. Checkout is false; Stripe Product/Price IDs exist in the local catalog, but Stripe secret, webhook secret and success/cancel URLs are absent.
6. WhatsApp Cloud API and Meta credentials are absent.
7. Public site URL and legal/consent pages are not finalized.
8. Real Meta homologation of the signed phone-bound post-purchase onboarding token and complete purchase-to-delivery E2E remain; the flow is not an OTP or pre-payment identity check.
9. Production deployment, alerting and rollback rehearsal remain.

## Safety state

No protocol was published. No product links were created. No database migration or live data change was performed. No live checkout, real WhatsApp send, Meta event, campaign or deployment was executed. No commit was created because the repository currently has no tracked baseline; the working tree reports the project files as untracked.

## Additional engineering block Ã¢â‚¬â€ 25/11/2026

- Added HTTP request correlation middleware. Every response receives `x-request-id`; a safe caller-provided ID is preserved and malformed IDs are replaced with UUIDs.
- Added structured completion logs with request ID, HTTP method, path without query string, status and duration. Request bodies, cookies, auth headers, IPs and personal data are intentionally excluded.
- Added `/api/v1/health/live`, independent of PostgreSQL, while preserving `/health/ready` as a dependency-aware probe.
- Added middleware unit tests, health-controller tests and E2E coverage for liveness, correlation header and checkout fail-closed behavior.
- Documented observability behavior and its limits; distributed rate limiting/WAF, tracing, metrics and alerts remain external/release blockers.

Latest validation for this block: lint passed; 40 unit suites passed, 321 tests passed, 2 skipped and 1 suite skipped; 5 E2E passed; Nest build passed. No external provider, payment, message or deployment was invoked.

- Checkout: added Stripe API idempotency key scoped to the persisted local order UUID, protecting Stripe SDK retries from creating duplicate checkout sessions for the same order attempt.

## Post-purchase onboarding block Ã¢â‚¬â€ 25/11/2026

- Added a customer success page that waits for local payment confirmation and only then displays the WhatsApp AI CTA.
- Added an API confirmation endpoint that independently retrieves the Stripe Checkout Session and checks the paid local order/session association.
- Added HMAC-SHA256 signed, 48-hour onboarding tokens bound to the paid order; the WhatsApp webhook validates the token and sender phone before forwarding the sanitized message to the AI.
- Returning buyers can reuse their existing customer record and phone; marketing opt-in is never enabled unless explicitly selected.
- Added configuration and operational documentation. No migration, payment, live WhatsApp send, deployment or provider-side change was performed.

The feature remains gated until `CHECKOUT_SUCCESS_URL`, `CHECKOUT_ACCESS_TOKEN_SECRET`, `WHATSAPP_PUBLIC_NUMBER`, Stripe and Meta credentials are configured and end-to-end homologated.

### Payment confirmation without WhatsApp configuration Ã¢â‚¬â€ 25/11/2026

- The confirmation API now distinguishes payment state from channel readiness through `channelStatus`.
- If Stripe and the local order confirm `PAID`, but the official WhatsApp number or HMAC token secret is absent/invalid, the API returns `PAID` + `NOT_CONFIGURED` without issuing a token or URL.
- The success page now confirms the payment immediately and clearly states that the channel is being configured; it does not show an invalid CTA or continue retrying a payment that is already paid.
- Checkout startup validation still blocks `CHECKOUT_ENABLED=true` until the official WhatsApp number and token secret are configured. This is a defensive failure path, not approval to sell without a delivery channel.
- Added unit coverage for missing number and missing token secret.

Latest validation on 25/11/2026: Prettier check and ESLint passed; 403 unit tests passed, 6 skipped; 5 E2E passed; NestJS build and Prisma validation passed. Isolated PostgreSQL integration: 6 tests passed on treinador_ruan_test with 23 migrations. The development database treinador_ruan has the two new CRM/AI migrations pending; no production migration was run. Browser JavaScript syntax passed. The local API process was stopped to regenerate Prisma Client and has not been restarted. No live provider calls, messages, payments, deployments or commits were performed.

## Checkout idempotency, AI reliability and governance Ã¢â‚¬â€ 25/11/2026

- POST /api/v1/checkout/sessions now requires a UUID v4 Idempotency-Key header. The key is persisted on the order with an HMAC-SHA256 payload fingerprint derived using domain separation from CHECKOUT_ACCESS_TOKEN_SECRET; no raw customer PII is stored in the fingerprint.
- Repeated requests with the same key and payload recover the existing Stripe Checkout Session. Reuse with a different payload returns HTTP 409. Expired sessions return HTTP 410 so the browser can create a fresh attempt.
- Stripe transport failures and local persistence failures leave the order pending and recoverable. The same request key reuses the same Stripe idempotency key instead of creating another order/session.
- The landing page stores only the random request key, a salted local payload fingerprint and salt in session storage; it does not persist the form's raw PII. The success page clears the request state after returning from Stripe.
- Existing customer records remain protected by upsert.update: {}; public checkout does not overwrite profile fields or consent for a phone number it has not authenticated.
- WhatsApp duplicate inbound events now return their conversation/customer identifiers so webhook retries can resume AI processing after a transient failure. Existing outbox idempotency is checked before spending another model request.
- AI processing now verifies that the referenced inbound message exists and belongs to the conversation, skips health/injury intent, bounds recent history and published knowledge context, and returns sanitized provider errors.
- WhatsApp knowledge creation, editing, publication, unpublication and archival now write audit records in the same serializable transaction. Editing published knowledge resets it to DRAFT; repeated status updates are idempotent.
- CI now provisions an ephemeral PostgreSQL 16 service, applies all Prisma migrations and runs a dedicated PostgreSQL integration suite. The suite verifies Stripe webhook idempotency/rollback and the unique checkout request key.
- Migration 20261125020000_checkout_request_idempotency was applied only to the dedicated local treinador_ruan_test database; the main local database and production were not migrated by this block.
- Checkout remains CHECKOUT_ENABLED=false. No live Stripe/Meta calls, charges, messages, deploys or commits were performed by this block.

## Security hardening block Ã¢â‚¬â€ 25/11/2026

- Checkout request fingerprints use a domain-separated HMAC-SHA-256 key derived from the server-side checkout secret, reducing offline guessing risk if the database alone is exposed.
- WhatsApp inbound webhook rejects oversized text before CRM persistence and rejects malformed or duplicated purchase-access markers before forwarding content to the AI.
- AI instructions now explicitly treat customer history, links, documents and published knowledge as untrusted data; prompt-injection attempts cannot change identity, policies, safety boundaries or reveal secrets.
- Added regression tests for oversized inbound messages, malformed/duplicated access markers and prompt-injection guardrails.
- Targeted WhatsApp tests: 16 passed. Full Jest/E2E/build/Prisma validation and isolated PostgreSQL integration all passed.
- No live Meta/OpenAI/Stripe calls, payment, message delivery, deployment, production migration or Git commit was performed.

## Distributed checkout rate limiting Ã¢â‚¬â€ 25/11/2026

- Added a PostgreSQL-backed atomic per-IP/per-route counter using HMAC-SHA-256 bucket keys, expiry windows, cleanup and standard RateLimit/Retry-After headers.
- Checkout products, payment confirmation and checkout session creation now have separate limits; production fails closed if no server HMAC secret is configured.
- Added TRUST_PROXY_HOPS validation (0Ã¢â‚¬â€œ5) and explicit Express trust-proxy configuration; default remains 0 so forwarded IP headers are not trusted implicitly.
- Added seven unit tests and PostgreSQL integration coverage proving that repeated requests share an atomic counter and return HTTP 429 after the configured limit.
- Edge WAF/rate limiting for webhooks and other public routes remains mandatory; checkout app-level limiting does not replace edge controls.

## Hybrid acquisition and multi-provider AI foundation - 25/11/2026

- Added an AI provider gateway with OpenAI as primary and optional Gemini, Groq and OpenRouter fallbacks.
- Free-provider fallback is disabled by default and requires both an explicit feature flag and a separate data-sharing approval flag.
- Added provider/model environment validation and token/latency usage logs without conversation content.
- Preserved the existing WhatsApp context limits, health/injury exclusion, prompt safety, idempotent outbox and payment-independent checkout.
- Added a public contact-options endpoint and optional WhatsApp pre-sales CTA on the landing page. The CTA remains hidden until the official public WhatsApp number is configured.
- Added focused tests for primary routing, Gemini fallback, privacy gating, provider configuration and contact options.
- No external provider calls, WhatsApp messages, payments, campaigns or deployments were executed.

Current limits: the three fallback API keys/models are not configured; free-provider fallback remains disabled. Specialized sales/support/onboarding/retention agents, persistent AI cost ledger, full anonymous-session-to-purchase attribution and provider privacy/legal review remain pending. The existing checkout still requires WhatsApp transactional consent because delivery/onboarding currently depends on WhatsApp; only the pre-sales contact channel is optional.

## CRM lead capture and four-role AI routing - 25/11/2026

- Added a public, rate-limited lead capture endpoint with server-side validation, idempotency key, explicit optional marketing consent and UTM/fbclid attribution.
- Added internal API-key protected CRM endpoints to list leads and update their pipeline stage.
- Linked captured leads to checkout orders only when the lead contact matches the checkout email or E.164 phone; Stripe marks the lead converted only after a verified paid checkout.
- Added deterministic role routing for Commercial, Support, Onboarding and Retention agents; billing/access issues take priority, recent paid customers receive onboarding and older paid customers receive retention.
- Added persistent AI usage ledger for provider, model, token counts, latency and optional estimated USD cost; rates are configurable and never guessed.
- Added protected 1-90 day provider usage aggregation endpoint.
- Checkout remains disabled. No external provider requests, messages, charges or deployments were made.
- Added internal AI provider readiness endpoint with credential-presence booleans, model names and explicit fallback/data-sharing gate state; no secrets are returned.

## Commercial AI qualification and admin CRM Ã¢â‚¬â€ 25/11/2026

- Added persisted qualification data and stage to WhatsApp conversations, plus qualification data to CRM leads.
- Commercial qualification captures explicit goal, modality, experience, weekly frequency, availability and obstacle; stages and next question are persisted.
- CRM synchronization is restricted to the COMMERCIAL agent. SUPPORT and ONBOARDING do not write qualification data or create leads.
- Lead status CONVERTED is preserved when qualification completes.
- Human-review signal for pain/injury takes priority over non-health obstacles.
- Portuguese negation handling was strengthened for goal, modality and experience; stable availability enums are persisted.
- Admin dashboard now exposes qualification totals by stage without exposing message content.
- Added docs/AI_COMMERCIAL_QUALIFICATION.md with vocabulary, safety rules, test coverage and known limitations.
- Current development database has 24 migrations and is schema up to date. Migration 20261125060000_commercial_ai_qualification is applied locally only.
- Current full validation: 424 Jest unit tests passed, 6 skipped; 5 E2E passed; 51 of 53 unit suites passed and 2 suites skipped; Prettier, ESLint, NestJS build and Prisma validation passed.
- Focused qualification/WhatsApp suites after the latest parser changes: 21 tests passed.
- The local admin API remains bound to 127.0.0.1:3000. No real WhatsApp messages, live payments, Meta events, external provider activation, production migration, deploy, commit or push were performed.

### Remaining AI qualification risks

- Deterministic extraction is not a substitute for robust natural-language understanding; complex corrections, context across long conversations and negation patterns still require broader coverage.
- Concurrent inbound messages may race while updating the same conversation.
- Lead synchronization uses phone lookup followed by create/update. The Lead model permits duplicate phone numbers; a race can create duplicate leads. Resolve with a deliberate idempotency design and regression tests after auditing existing data.
- The parser must not select a training protocol or grant access. Paid triage and protocol governance remain separate release gates.

### Release readiness remains unchanged

The added AI qualification and local CRM panel improve engineering completeness but do not resolve the hard launch blockers listed above: Essential catalog publication/series links, coach approval of protocol metadata, Stripe test-mode homologation, Meta/WhatsApp credentials and end-to-end delivery tests, legal approval, edge WAF/rate limiting, production deployment, alerting and rollback rehearsal. Production/sales readiness therefore remains gated and must not be inferred from passing local tests.

## Final verification and catalog preflight Ã¢â‚¬â€ 25/11/2026

- Re-ran the complete validation after parser hardening: 424 Jest unit tests passed, 6 skipped; 5 E2E passed; 51/53 unit suites passed, 2 skipped; Prettier, ESLint, NestJS build and Prisma validation passed.
- PostgreSQL integration database was backed up before applying migration 20261125060000_commercial_ai_qualification. Backup: backups/database/treinador_ruan_test_pre_ai_qualification_20261125.dump (89,556 bytes).
- The isolated database treinador_ruan_test now has all 24 migrations applied; PostgreSQL integration suite passed 6/6 tests.
- Read-only catalog preflight remains blocked: 35 blockers and 16 warnings. TREINO-ESSENCIAL is DRAFT with zero linked protocols/series; all 16 protocols are DRAFT and all 16 versions are DRAFT/APPROVED/NOT_CURRENT. CAS-001 split mismatch persists. No publication or database writes were performed by preflight.
- Local smoke: /api/v1/health/live, /api/v1/admin/ai/qualification and /admin.html all returned HTTP 200; listener PID 60788 on 127.0.0.1:3000.
- Engineering and production-readiness percentages remain the previously documented planning estimates (63.05% engineering, 21% production/sales readiness); this delta is not used to inflate those estimates without reweighting the full launch backlog.

## CRM concurrency and full qualification integration Ã¢â‚¬â€ 25/11/2026

- Audited the main local database before the unique index: zero WhatsApp-source leads and zero duplicate phone groups.
- Added per-conversation PostgreSQL advisory transaction locking. Qualification reads the latest JSONB state inside the transaction before merging the new inbound answer, preventing concurrent lost updates.
- Added per-phone advisory transaction locking for CRM synchronization. The sync rereads the latest conversation qualification inside the transaction, preventing an older inbound request from overwriting a newer CRM snapshot.
- CRM matching now filters source=whatsapp, avoiding accidental mutation of landing-page leads that share the same phone.
- Added migration 20261125070000_whatsapp_lead_phone_idempotency with a partial unique index on leads.phone_e164 where source=whatsapp and phone_e164 is not null. Migration applied to local main DB and isolated integration DB only.
- Main DB backup before migration: backups/database/treinador_ruan_pre_lead_idempotency_20261125.dump (99,869 bytes). Isolated DB backup before migration: backups/database/treinador_ruan_test_pre_lead_idempotency_20261125.dump (90,224 bytes).
- PostgreSQL integration suite now includes concurrent conversation JSONB merge, concurrent first-contact lead creation, partial unique-index enforcement against lock-bypassing writers, and a full inbound qualification journey using the real WhatsAppAiService, real PostgreSQL, real outbox persistence, and a mocked AI HTTP provider. No Meta network call or real message delivery occurs.
- Latest PostgreSQL integration result: 3 suites passed, 10 tests passed (includes Stripe and distributed rate-limit integration coverage).
- WhatsAppAiService focused unit suite: 12/12 passed after transaction refactor. Final npm run validate succeeded after final Prettier: 424 unit tests passed, 10 skipped; 5 E2E passed; 51/54 unit suites passed, 3 skipped; Prettier, ESLint, Nest build and Prisma validation passed. PostgreSQL integration suite passed 10/10.
- Local migration status: 25 migrations, database schema up to date. Smoke: PID 60788; /api/v1/health/live, /api/v1/admin/ai/qualification and /admin.html HTTP 200.
- No real WhatsApp messages, Meta credentials, payment/checkout activation, deploy, commit or push.

## Latest inbound ordering and qualification parser hardening Ã¢â‚¬â€ 25/11/2026

- Added a stale-inbound guard before context loading and immediately before outbox enqueue. If a later customer message is already persisted, the older inbound is skipped; if a newer message arrives while the AI provider is generating, the stale response is discarded instead of queued.
- Conversation history now sorts by provider occurrence time, then database creation time, rather than webhook arrival time alone.
- Expanded qualification parser coverage for frequency expressed as "N dias por semana"; ambiguous "N dias livres" is not treated as weekly training frequency.
- Health signals (pain, injury, getting hurt) now override a previously captured non-health obstacle. Explicitly denied pain/injury is not automatically flagged; non-health obstacles use positive-match negation handling.
- Added regression coverage for stale inbound before generation, stale inbound during generation, converted lead preservation, CRM failure isolation, explicit health denial, health override, negated guidance obstacle and weekly frequency ambiguity.
- Latest targeted validation: 2 suites passed, 30 tests passed; ESLint and Prettier passed.
- Final npm run validate after all inbound guards succeeded in SentinelX job job_e7436d769bab; PostgreSQL integration suite rerun on treinador_ruan_test succeeded 10/10 in the same final code state.
- Ordering guarantee is improved but not strict FIFO: a new message can still arrive in the narrow interval after the final stale check and before outbox enqueue. A durable per-conversation queue/claim with sequence ordering remains a production-grade follow-up.

## Final validation after stale-inbound suppression Ã¢â‚¬â€ 25/11/2026

- Full npm run validate succeeded after all latest code changes (SentinelX job job_e7436d769bab): Prettier check, ESLint, 433 unit tests passed, 10 skipped, 51/54 unit suites passed, 3 skipped, 5/5 E2E, NestJS build and Prisma validation.
- PostgreSQL integration suite rerun against isolated treinador_ruan_test after the final inbound guards: 3/3 suites passed, 10/10 tests passed.
- Targeted WhatsApp/qualification tests: 30/30 passed.
- Local main database remains at 25 migrations and up to date. API smoke still HTTP 200 on PID 60788; no restart performed.
- Configuration check: CHECKOUT_ENABLED=false; Gemini/Groq/OpenRouter credentials absent; Meta and Stripe credentials absent; OpenAI and INTERNAL_API_KEY configured. No secret values were displayed or modified.
- Read-only Essential catalog preflight rerun: 35 blockers, 16 warnings; no publication and zero database writes.
- Engineering estimate remains 63.05%; production/sales readiness remains 21%. No percentage inflation from this engineering block.

## Durable inbound FIFO queue and final validation Ã¯Â¿Â½ 25/11/2026

- Added `WhatsAppInboundJob` with a unique message relation, per-conversation ordering, attempts, next-attempt scheduling, processing lease, dead-letter state and completion timestamp.
- Added `WhatsAppInboundQueueService`: automatic 5-second worker, PostgreSQL `FOR UPDATE SKIP LOCKED` claim, FIFO gate that prevents a later message in the same conversation from passing an earlier PENDING/PROCESSING message, six attempts with exponential backoff, 5-minute lease recovery and recent-message reconciliation for the persist-before-enqueue crash window.
- Webhook now persists the inbound message and enqueues it idempotently; duplicate Meta webhook deliveries also reconcile the queue record. The AI receives the provider's message ID (not the internal UUID). Health/injury messages are excluded from automated queueing and continue to human handoff.
- A terminal DEAD job is visible for operational reconciliation and no longer blocks the conversation forever. This is ordered at-least-once processing, not exactly-once provider execution; response creation remains protected by the existing outbox idempotency key.
- Added unit tests for health-message exclusion, idempotent enqueue, completion and retry behavior. Added a PostgreSQL integration test that creates jobs in reverse insertion order and proves they execute by occurredAt order.
- Migration `20261125080000_whatsapp_durable_inbound_queue` applied to isolated `treinador_ruan_test` and local `treinador_ruan` only. Main database backup before migration: `backups/database/treinador_ruan_pre_whatsapp_inbound_queue_20261125.dump` (100,368 bytes).
- Full validation after final code: Prettier passed, ESLint passed, 437 unit tests passed / 11 skipped (52 suites passed / 3 skipped), 5/5 E2E passed, NestJS build passed and Prisma schema validation passed.
- PostgreSQL integration after FIFO fix: 3/3 suites and 11/11 tests passed, including FIFO ordering, commercial concurrency, Stripe webhook and distributed rate-limit coverage. Test database has all 26 migrations and is up to date.
- Main local database has all 26 migrations and is up to date. API restarted with explicit HOST override (without editing `.env`) and verified local-only on `127.0.0.1:3000`, PID 51800. `/api/v1/health/live`, `/api/v1/admin/ai/qualification` and `/admin.html` returned HTTP 200.
- `.env` and credentials were not changed. No real WhatsApp/Meta requests, payments, deploy, commit or push were performed.
- Catalog preflight remains 35 blockers / 16 warnings. Engineering estimate remains 63.05%; production/sales readiness remains 21%. These planning estimates were not inflated by this technical block.

## WhatsApp queue operations dashboard Ã¯Â¿Â½ 25/11/2026

- Added local-admin queue summary and bounded job listing endpoints: `GET /api/v1/admin/whatsapp/queue/summary` and `GET /api/v1/admin/whatsapp/queue/jobs?status=...` (maximum 100 records).
- Queue listing exposes operational metadata only: job status, attempts, timestamps, conversation/job identifiers and sanitized error details; it does not select message body or recipient phone. Error details redact bearer credentials, API key/token/secret/password values and phone-like strings.
- Added `PATCH /api/v1/admin/whatsapp/queue/jobs/:id/replay`. Only `DEAD` jobs can be replayed; attempts/lease/error/completion are reset, and the state change plus `WHATSAPP_INBOUND_JOB_REPLAYED` audit event occur in one serializable transaction. A replay is refused when a newer inbound message in the same conversation has already completed, preventing stale responses.
- Added admin UI queue counters, status filter, recent job table, error display and explicit replay confirmation. Rendering uses DOM `textContent`; no message contents are rendered. Existing local-only `AdminLocalAccessGuard` remains on the controller.
- Automatic reconciliation now only considers inbound messages persisted in the last 10 minutes, bounding the webhook persist-before-enqueue recovery window and avoiding a historical full-table sweep. Added regression coverage for this cutoff.
- Added tests for queue metrics/list bounds, error redaction, invalid status, DEAD-only replay, atomic audit, stale replay rejection and recent reconciliation cutoff.
- Validation status: full `npm run validate` rerun after final redaction change is pending; previous run passed Prettier, ESLint, 444 unit tests (11 skipped), 5 E2E, NestJS build and Prisma validation. PostgreSQL integration suite passed 3/3 suites, 11/11 tests on isolated `treinador_ruan_test` before the final redaction-only change.
- API process was not restarted in this block; the source/build is updated, but runtime smoke of the new admin endpoints remains pending. No DB migration was required.
- No `.env` or credential changes, external WhatsApp/Meta calls, payment, deployment, commit or push.

## Queue operations validation and runtime smoke Ã¯Â¿Â½ 25/11/2026

- Final `npm run validate` passed after error redaction: Prettier, ESLint, 445 unit tests passed / 11 skipped (52 suites passed / 3 skipped), 5/5 E2E, NestJS build and Prisma validation.
- Final PostgreSQL integration rerun after all source changes passed: 3/3 suites, 11/11 tests on isolated `treinador_ruan_test`. The test URL was derived in process memory from the local `.env` connection and changed only its database path; `.env` was not modified.
- Restarted local API from rebuilt `dist/src/main.js` using process-level `HOST=127.0.0.1`; current API PID 37516, exactly one listener on `127.0.0.1:3000`. `.env` remains untouched.
- Runtime smoke returned HTTP 200 for `/api/v1/health/live`, `/api/v1/admin/whatsapp/queue/summary`, `/api/v1/admin/whatsapp/queue/jobs` and `/admin.html`. New queue routes were confirmed in Nest route mapping.
- The original restart script itself timed out after completing its four HTTP checks because PowerShell did not exit cleanly; independent listener/process inspection and a second curl-based smoke confirmed API PID 37516 is healthy and loopback-only.
- No schema migration required, no main/test data mutation beyond integration test fixtures, no external WhatsApp/Meta calls, payments, deployment, commit or push.

## WhatsApp queue health alerts Ã¯Â¿Â½ 25/11/2026

- Added a background health monitor to `WhatsAppInboundQueueService`: evaluates at startup and every 60 seconds; timer is unref'd and cleaned up on module shutdown. A process-local guard prevents overlapping evaluations.
- Alert conditions: `queue.dead_jobs` (one or more DEAD jobs, CRITICAL); `queue.pending_backlog` (20 or more PENDING jobs, WARNING); `queue.pending_latency` (oldest pending message at least 5 minutes old, CRITICAL); `queue.processing_lease` (oldest PROCESSING lease at least 5 minutes old, CRITICAL).
- Alert lifecycle is append-only in `audit_logs`, using `WHATSAPP_QUEUE_ALERT_OPENED` and `WHATSAPP_QUEUE_ALERT_RESOLVED`; transitions are deduplicated by reading the latest event for each stable alert key. No new schema migration required.
- Added local-only `GET /api/v1/admin/whatsapp/queue/alerts`; it returns only latest active alert state for each key, bounded to 100 audit events. Admin UI renders alert severity, title, description and opening timestamp with DOM `textContent`. No external notifications or outbound WhatsApp messages are sent.
- Health monitor has a capability guard for minimal test/application contexts without the queue/audit models.
- Validation after final code: `npm run validate` passed Ã¯Â¿Â½ Prettier, ESLint, 448 unit tests passed (11 skipped), 5 E2E passed, NestJS build and Prisma schema validation passed. PostgreSQL integration passed 3 suites / 11 tests on isolated `treinador_ruan_test`.
- API restart/runtime smoke for the new alert endpoint is in progress in SentinelX job `job_5ed0c750fc47`; inspect its result before further restart attempts. Expected current old API PID 37516 on loopback 127.0.0.1:3000 until restart job completes.
- No `.env` or credential changes, no migration, external WhatsApp/Meta calls, payments, deployment, commit or push.

## Queue alerts runtime verification Ã¯Â¿Â½ 25/11/2026

- Rebuilt API restarted successfully with process-level `HOST=127.0.0.1`; current PID 56072, exactly one listener at `127.0.0.1:3000`. `.env` unchanged.
- Runtime smoke returned HTTP 200 for `/api/v1/health/live`, `/api/v1/admin/whatsapp/queue/alerts` and `/admin.html`; earlier queue summary/jobs routes remain in the same admin controller.
- Active-alert endpoint returned an empty list at verification time, so no queue alert was active then.
- The restart script remained running after the API detached, but independent process/listener inspection and curl/REST checks verified the new API process and routes. No repeated restart was performed.

### AI provider resilience - 25/11/2026

- Added per-provider in-process circuit breakers with CLOSED/OPEN/HALF_OPEN states, configurable failure threshold and recovery timeout; half-open permits a single probe.
- Provider health snapshots expose consecutive failures, successes, attempts, timestamps and last latency through the existing internal AI provider readiness endpoint and local dashboard.
- HTTP 408/425/429/5xx and transport failures may proceed to the next explicitly permitted provider; non-retryable HTTP 4xx stops routing to avoid duplicate disclosure of conversation content after authentication/request errors.
- Every request remains bounded by an 8-second provider timeout and a 25-second total routing deadline. Same-provider retries are intentionally not repeated inside a single generation call to avoid duplicate model billing and retry storms; the durable inbound queue remains responsible for bounded exponential retry of the job.
- Fallbacks still require both AI_FREE_PROVIDER_FALLBACK_ENABLED=true and AI_FREE_PROVIDER_DATA_SHARING_APPROVED=true; current environment values remain disabled. No external provider request was made.
- Circuit state is process-local and resets on restart. Before running multiple API replicas, move breaker state to a shared atomic store (PostgreSQL advisory/row locking or Redis); do not interpret this local implementation as distributed coordination.

### Inbox e atendimento humano - 25/11/2026

- Painel administrativo local ganhou inbox com filtros por status e telefone, lista limitada a 100 conversas, prÃƒÂ©via da ÃƒÂºltima mensagem, histÃƒÂ³rico cronolÃƒÂ³gico limitado a 500 mensagens e identificaÃƒÂ§ÃƒÂ£o de atendente.
- Endpoints protegidos por AdminLocalAccessGuard: GET /api/v1/admin/whatsapp/conversations, GET /:id/messages, POST /:id/takeover, POST /:id/resume e POST /:id/replies.
- Takeover e retomada usam o serviÃƒÂ§o de domÃƒÂ­nio existente e preservam auditoria. Retomada da IA ÃƒÂ© bloqueada se o contato registrou opt-out.
- Respostas humanas usam a mesma outbox durÃƒÂ¡vel, com coluna origin AI/HUMAN e migration 20261125090000_whatsapp_human_outbox_origin. Worker revalida estado da conversa antes do envio: AI sÃƒÂ³ em BOT_ACTIVE; HUMAN sÃƒÂ³ em HUMAN_ACTIVE. Ambos exigem ausÃƒÂªncia de opt-out e janela de 24h aberta.
- A fila humana registra WHATSAPP_HUMAN_REPLY_QUEUED sem gravar o corpo da mensagem nos metadados de auditoria. O conteÃƒÂºdo continua na outbox para entrega. O painel nÃƒÂ£o chama diretamente a Meta; sÃƒÂ³ enfileira.
- Backup prÃƒÂ©-migration criado em backups/database/treinador_ruan_pre_human_inbox_20261125-163918.dump (104420 bytes). Migration aplicada no banco local principal; schema up to date com 27 migrations.
- Nenhuma mensagem real foi enviada durante a implementaÃƒÂ§ÃƒÂ£o; nenhum deploy/commit/push.

## Event log e mapeamento de automacoes - 25/11/2026

- Consolidada a arquitetura existente antes de implementar: WebhookEvent mantem idempotencia de webhooks; MetaLeadEvent mantem fila duravel de conversoes Meta; AuditLog registra acoes administrativas e operacionais. Nao foi criada uma segunda infraestrutura generica de eventos.
- Adicionado endpoint local protegido GET /api/v1/admin/events, com filtros exatos opcionais por acao/tipo de entidade, cursor UUID, ordenacao deterministica e limite de 1 a 100 itens. A consulta seleciona apenas identificadores, ator, acao, entidade e data; nao retorna metadata, conteudo de mensagens, telefones ou payloads privados.
- Dashboard local ganhou registro de eventos com carregamento incremental por cursor, renderizacao segura via textContent e estados vazio/erro.
- Mapeamento de automacoes atuais: worker inbound WhatsApp (5 s), monitor de saude da fila (60 s), worker de outbox (processamento acionado pelo controller protegido) e worker de eventos Meta (15 s, condicionado a credenciais). Nao ha scheduler central instalado.
- Nao foram habilitados workers externos, chamadas reais Meta/WhatsApp, pagamentos ou novos agendamentos. Nenhuma migration necessaria.
- Testes direcionados do AdminController: 23/23 passaram; NestJS build passou. Validacao completa e integracao PostgreSQL em execucao no job SentinelX job_bf0d25ec486f.
- .env e credenciais permanecem inalterados; sem deploy, commit ou push.

## Event log - validacao e runtime - 25/11/2026

- Validacao completa npm run validate concluida: Prettier e ESLint passaram; 466 testes unitarios passaram e 11 foram ignorados; 5 testes E2E passaram; NestJS build e Prisma validate passaram.
- A primeira chamada de test:integration foi corretamente bloqueada pelo runner porque DATABASE_URL nao estava definida no processo. A segunda execucao derivou a URL em memoria do .env local, validou host localhost/127.0.0.1, porta 5432 e banco treinador_ruan_test, sem imprimir credenciais nem modificar .env.
- Integracao PostgreSQL concluida: 3 suites e 11 testes passaram no banco isolado treinador_ruan_test.
- A API anterior foi encerrada para carregar o build atualizado. Inicializacao nova foi solicitada por launcher local que define process.env.HOST=127.0.0.1 antes de carregar NestJS; verificar job SentinelX job_788eeb393e62 para resultado final e HTTP smoke. Nunca aceitar bind fora de 127.0.0.1:3000.
- Hash SHA-256 do .env antes da inicializacao: 33900235B1759B10F6143A86E1C0CD0CD8A558CE72BD74C26A41A3AAB4C1C974.
- Sem migration, chamadas externas, envio WhatsApp, pagamento, deploy, commit ou push.

## Event log - smoke final - 25/11/2026

- API atualizada iniciada com launcher local que define HOST=127.0.0.1 antes de carregar o build. Processo Node PID 23600; exatamente um listener em 127.0.0.1:3000.
- Smoke HTTP retornou 200 para /api/v1/health/live, /api/v1/admin/events?limit=2 e /admin.html.
- Endpoint retornou eventos reais de auditoria com cursor e hasMore, sem metadata ou conte?do privado.
- API permanece local-only; .env e credenciais n?o foram alterados.

## 25/11/2026 Ã¢â‚¬â€ Reconhecimento de alertas da fila WhatsApp

- Adicionado `POST /api/v1/admin/whatsapp/queue/alerts/:key/acknowledge`, protegido pelo `AdminLocalAccessGuard` do controlador.
- A API aceita somente `queue.dead_jobs`, `queue.pending_backlog`, `queue.pending_latency` e `queue.processing_lease`.
- O reconhecimento gera evento `WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED` em `audit_logs`, com `actorId=local-admin`; chamadas repetidas sÃƒÂ£o idempotentes e alertas resolvidos/inexistentes sÃƒÂ£o rejeitados.
- Painel atualizado para permitir reconhecer alertas e indicar os jÃƒÂ¡ reconhecidos; renderizaÃƒÂ§ÃƒÂ£o continua usando `textContent`.
- Testes especÃƒÂ­ficos: 32/32; validaÃƒÂ§ÃƒÂ£o completa: 468 testes unitÃƒÂ¡rios aprovados, 11 ignorados, 5 E2E aprovados, ESLint, Prettier, build NestJS e validaÃƒÂ§ÃƒÂ£o Prisma concluÃƒÂ­dos.
- Sem migration, sem alteraÃƒÂ§ÃƒÂ£o de `.env`, sem login/senha, sem chamadas reais Meta/WhatsApp e sem deploy/commit/push.
- ObservaÃƒÂ§ÃƒÂ£o tÃƒÂ©cnica: a deduplicaÃƒÂ§ÃƒÂ£o do monitor continua local ao processo; antes de executar mÃƒÂºltiplas rÃƒÂ©plicas, implementar coordenaÃƒÂ§ÃƒÂ£o distribuÃƒÂ­da/lock PostgreSQL para eventos de abertura/resoluÃƒÂ§ÃƒÂ£o.

## Corre??o de lat?ncia da fila WhatsApp - 25/11/2026

- O monitor de lat?ncia agora considera somente jobs PENDING cujo nextAttemptAt j? venceu. Retentativas em backoff deixam de gerar falso alerta de mensagem atrasada enquanto aguardam o pr?ximo hor?rio permitido.
- Adicionado teste de regress?o para garantir o filtro nextAttemptAt <= now.
- Teste direcionado: 8/8 aprovados. Valida??o completa npm run validate: Prettier, ESLint, 469 testes unit?rios aprovados, 11 ignorados, 5 testes E2E aprovados, build NestJS e Prisma validate conclu?dos.
- Sem migration, sem altera??o do .env/credenciais, sem chamadas externas, sem envio de WhatsApp, sem deploy/commit/push.

## Atomicidade e idempotÃƒÂªncia das respostas humanas WhatsApp - 25/11/2026

- Respostas HUMAN agora usam transaÃƒÂ§ÃƒÂ£o Prisma com isolamento Serializable.
- A criaÃƒÂ§ÃƒÂ£o da mensagem na outbox e o evento WHATSAPP_HUMAN_REPLY_QUEUED sÃƒÂ£o confirmados ou revertidos juntos.
- Reenvios com a mesma chave idempotente e mesmo conteÃƒÂºdo retornam a mensagem existente sem duplicar auditoria.
- ReutilizaÃƒÂ§ÃƒÂ£o da chave com destinatÃƒÂ¡rio, conversa, conteÃƒÂºdo ou origem divergente continua sendo rejeitada.
- Corrida por chave ÃƒÂºnica P2002 ÃƒÂ© reconciliada consultando o registro jÃƒÂ¡ criado, sem inserir auditoria duplicada.
- Testes adicionados para criaÃƒÂ§ÃƒÂ£o transacional e repetiÃƒÂ§ÃƒÂ£o idempotente.
- ValidaÃƒÂ§ÃƒÂ£o final: Prettier, ESLint, 470 testes unitÃƒÂ¡rios aprovados (11 skipped), 5 E2E aprovados, build NestJS e Prisma validate.
- Nenhuma migration, alteraÃƒÂ§ÃƒÂ£o no .env, chamada externa, envio real, deploy, commit ou push.

## Durable Stripe webhook queue ? 25/11/2026

- HTTP ingress now verifies the Stripe signature against the raw body and persists a sanitized event as PENDING before acknowledging; financial processing no longer runs synchronously in the webhook request.
- Added a background worker using PostgreSQL SKIP LOCKED, fencing lease tokens, stale-lease recovery, bounded batches, exponential retry with jitter and DEAD after six attempts.
- Financial changes remain in the existing serializable transaction. A retry after the financial commit does not repeat order/journey/access/audit writes; website Meta Purchase delivery runs after commit and relies on order-level idempotency before marking the webhook complete. CTWA Purchase remains persisted transactionally as MetaLeadEvent.
- Added four worker tests; focused Stripe/worker suites: 44/44 passed. NestJS build, changed-file ESLint, Prettier and Prisma schema validation passed. Full Jest: 481 passed, 11 skipped; E2E: 5 passed; full ESLint passed.
- Added migration 20261125110000_stripe_durable_webhook_queue; it is NOT applied to the main local database. Prisma reports this migration pending. Worker feature flag defaults false and is not enabled in .env. Checkout remains CHECKOUT_ENABLED=false.
- Stripe credentials and Meta credentials are absent; no external Stripe/Meta calls were made. No migration, API restart, deployment, commit or push was performed.
- Engineering estimate adjusted from 63.05% to 64.25% (rounded 64%) based on the Stripe workstream moving from 80% to 88%. Production/sales readiness remains 21% because provider homologation, catalog approval, legal review and release controls remain external blockers.

## Stripe queue operational validation ? 25/11/2026

- Corrected UTF-8 BOM in the new Stripe migration after PostgreSQL integration surfaced a parser error; the migration then applied successfully to the isolated treinador_ruan_test database only.
- Expanded PostgreSQL integration coverage for concurrent claims (distinct lease tokens) and recovery of expired PROCESSING leases. Isolated PostgreSQL integration now passes 13/13 tests across three suites.
- Added local-admin-only GET /api/v1/admin/operations/stripe-webhooks/queue with status counts, oldest pending/processing timestamps and latest dead-letter type/time. Response excludes payloads, PII, provider event IDs and raw errors.
- Added regression test for queue health endpoint and updated Stripe integration expectation for sanitized event payload.
- Main treinador_ruan database remains untouched by the Stripe migration. Checkout remains disabled and worker feature flag remains false.

### Validation snapshot after queue operations work ? 25/11/2026

- Full validation: Prettier, ESLint, 482 unit tests passed / 13 skipped (55 suites passed, 3 skipped), 5 E2E passed, NestJS build and Prisma validation passed.
- Isolated PostgreSQL integration: 13/13 passed across three suites, including concurrent queue claims and stale lease recovery.
- Migration 20261125110000_stripe_durable_webhook_queue is applied only in treinador_ruan_test. The main treinador_ruan database still reports this migration as pending.
- Engineering estimate recalculated to 64.85% (rounded 65%) by raising the Stripe workstream from 88% to 92%; sales/production readiness remains 21%.

## Stripe local order reconciliation ? 25/11/2026

- Added local-admin-only GET /api/v1/admin/operations/stripe-reconciliation. The report is read-only and does not query Stripe or mutate orders.
- The report samples stale pending orders (older than 24 hours with temporary provider references), paid orders without a CHECKOUT_PAID audit entry, and recent session-mismatch audit events; it also returns Stripe order counts by status.
- Queries are bounded to 100 records, expose only opaque local order IDs, timestamps and amount/currency, and return truncation indicators. Findings are REVIEW signals, not proof of financial loss or inconsistency.
- Added controller regression coverage for local-only behavior, bounded queries and absence of webhook payload/PII. Admin controller suite: 27/27 passed.
- Full Jest: 483 passed, 13 skipped; 55 suites passed, 3 skipped. ESLint, NestJS build, Prisma validate, Prettier and git diff --check passed.
- PostgreSQL integration on isolated treinador_ruan_test: 13/13 passed across three suites. DATABASE_URL was derived in process memory from the local .env and pointed only to localhost:5432/treinador_ruan_test; .env was not changed.
- API health remains HTTP 200 on 127.0.0.1:3000. The running process predates this endpoint; no restart was performed. Checkout remains disabled, Stripe worker disabled, and main database migration untouched. No external provider calls, payment, deploy, commit or push.

## Lead scoring e distribuiÃƒÂ§ÃƒÂ£o Ã¢â‚¬â€ macrobloco 5 Ã¢â‚¬â€ 26/11/2026

- Criada polÃƒÂ­tica de domÃƒÂ­nio versionada qualification-completeness-v1, baseada somente nos seis campos comerciais explÃƒÂ­citos jÃƒÂ¡ coletados pelo agente COMMERCIAL.
- Score transparente de completude (0Ã¢â‚¬â€œ100), com filas HUMAN_REVIEW, READY e NURTURE; sinais de saÃƒÂºde/lesÃƒÂ£o sempre vÃƒÂ£o para revisÃƒÂ£o humana, sem bÃƒÂ´nus de score comercial.
- Leads CONVERTED permanecem fora da prospecÃƒÂ§ÃƒÂ£o; origem, UTM e consentimento nÃƒÂ£o sÃƒÂ£o usados para inferir intenÃƒÂ§ÃƒÂ£o de compra.
- API CRM administrativa enriquece a listagem com score, banda, fila, justificativa, campos faltantes e versÃƒÂ£o da polÃƒÂ­tica; inclui filtro validado de fila e ordenaÃƒÂ§ÃƒÂ£o determinÃƒÂ­stica.
- Painel local exibe score/fila e permite filtrar as filas.
- Score ÃƒÂ© derivado em leitura, sem migration ou gravaÃƒÂ§ÃƒÂ£o no banco.
- NÃƒÂ£o foi criada atribuiÃƒÂ§ÃƒÂ£o automÃƒÂ¡tica a atendentes: o modelo atual nÃƒÂ£o possui roster/capacidade de equipe aprovado.
- Testes direcionados: 3 suites, 40/40 aprovados. ValidaÃƒÂ§ÃƒÂ£o global pendente apÃƒÂ³s concluir o macrobloco.
- Nenhum provedor externo, mensagem, cobranÃƒÂ§a, deploy, commit ou push foi acionado.

## Macrobloco 6 Ã¢â‚¬â€ Follow-up e consentimento (26/11/2026)

ImplementaÃƒÂ§ÃƒÂ£o local preparada no SentinelX para treinador-ruan-business.

- PreferÃƒÂªncia explÃƒÂ­cita de canal no formulÃƒÂ¡rio pÃƒÂºblico; leads legados sem canal nÃƒÂ£o sÃƒÂ£o agendados automaticamente.
- Tarefa interna inicial apÃƒÂ³s 15 minutos, com idempotÃƒÂªncia, fila administrativa, reagendamento, conclusÃƒÂ£o e cancelamento.
- ConversÃƒÂ£o/perda do lead cancela tarefas pendentes em ambas as rotas de alteraÃƒÂ§ÃƒÂ£o de status.
- HistÃƒÂ³rico append-only de consentimento para leads e clientes, separado por finalidade e canal, com snapshot do texto exibido quando disponÃƒÂ­vel.
- Consentimento geral sem canal nÃƒÂ£o libera mensagens especÃƒÂ­ficas; marketing por WhatsApp exige manifestaÃƒÂ§ÃƒÂ£o explÃƒÂ­cita de canal.
- Checkout grava consentimentos transacionais e de marketing separadamente; caixas desmarcadas nÃƒÂ£o geram evento.
- Opt-out PARAR recebido no WhatsApp grava revogaÃƒÂ§ÃƒÂ£o no ledger e mantÃƒÂ©m a auditoria existente.
- Nenhum follow-up dispara mensagens externas; o macrobloco adiciona tarefas internas para a equipe.
- Migration 20261126085200_lead_follow_up_consent preparada com backfill dos timestamps legados.

A migration foi aplicada somente ao banco isolado treinador_ruan_test; quatro suÃƒÂ­tes PostgreSQL passaram (16/16 testes). npm run validate tambÃƒÂ©m passou: 516 testes unitÃƒÂ¡rios, 5 testes E2E, Prettier, ESLint, build e validaÃƒÂ§ÃƒÂ£o Prisma. O backfill no banco de teste nÃƒÂ£o encontrou timestamps legados. O banco principal nÃƒÂ£o recebeu migration e a API ativa nÃƒÂ£o foi reiniciada. AplicaÃƒÂ§ÃƒÂ£o controlada no banco principal e restart em janela aprovada permanecem gates de produÃƒÂ§ÃƒÂ£o. Detalhes: docs/FOLLOW_UP_AND_CONSENT.md.

## Macrobloco 7 Ã¢â‚¬â€ Agentes, ferramentas e permissÃƒÂµes (26/11/2026)

- Mantidos os quatro agentes e o roteamento determinÃƒÂ­stico existente: COMMERCIAL, SUPPORT, ONBOARDING e RETENTION.
- Criada allowlist tipada de ferramentas por papel; o backend decide as permissÃƒÂµes e nÃƒÂ£o aceita ferramentas definidas pelo prompt.
- Consultas de pedido e acesso passaram a ocorrer somente apÃƒÂ³s o roteamento e apenas para agentes autorizados.
- COMMERCIAL nÃƒÂ£o recebe resumo de pedido nem status de acesso; SUPPORT e ONBOARDING podem consultar ambos; RETENTION consulta somente resumo do pedido.
- Reduzido o contexto financeiro enviado ao modelo: removidos valor total e moeda; mantidos status, data de pagamento e itens para verificaÃƒÂ§ÃƒÂ£o de suporte.
- QualificaÃƒÂ§ÃƒÂ£o e sincronizaÃƒÂ§ÃƒÂ£o CRM permanecem aÃƒÂ§ÃƒÂµes determinÃƒÂ­sticas do backend e exclusivas do agente COMMERCIAL.
- Nenhuma ferramenta de cobranÃƒÂ§a, reembolso, alteraÃƒÂ§ÃƒÂ£o de pedido, liberaÃƒÂ§ÃƒÂ£o de acesso ou envio direto de mensagens foi disponibilizada ao modelo.
- Function calling nativo implementado no gateway para OpenAI Responses e provedores compatÃ­veis com Chat Completions, com loop limitado, timeout e execuÃ§Ã£o exclusiva no backend.
- Testes direcionados: 45/45 aprovados. ValidaÃ§Ã£o global: 530 testes unitÃ¡rios aprovados, 16 ignorados; 5/5 E2E; integraÃ§Ã£o PostgreSQL 16/16; Prettier, ESLint, build NestJS e Prisma validate aprovados.
- Nenhuma migration, alteraÃƒÂ§ÃƒÂ£o de .env, chamada externa, envio de WhatsApp, deploy, commit ou push foi executado nesta etapa.
- Detalhes: docs/AGENT_TOOLS_AND_PERMISSIONS.md.

### Macrobloco 7 â€” Function calling nativo (26/11/2026)

- Criado executor de ferramentas read-only com contratos estritos e schemas sem parÃ¢metros.
- Implementado ciclo de function calling no OpenAI Responses API e adaptador compatÃ­vel com Chat Completions (Gemini, Groq e OpenRouter quando explicitamente habilitados).
- O backend envia apenas ferramentas autorizadas pelo agente e valida novamente a permissÃ£o antes da execuÃ§Ã£o.
- IDs de clientes nÃ£o sÃ£o aceitos nos argumentos; o escopo Ã© sempre derivado do cliente vinculado Ã  conversa.
- Limites: 4 chamadas por resposta, 5 turnos, timeout de 25 segundos, argumentos atÃ© 1 KB e saÃ­das atÃ© 6 KB.
- Ferramentas de escrita nÃ£o foram expostas; qualificaÃ§Ã£o e CRM permanecem determinÃ­sticos.
- Testes direcionados: 45/45 aprovados. ValidaÃ§Ã£o global e integraÃ§Ã£o PostgreSQL aprovadas.
- Sem migrations, alteraÃ§Ã£o de .env, envio de mensagens, deploy, commit ou push.

- Estado de release: implementaÃ§Ã£o e validaÃ§Ã£o concluÃ­das no cÃ³digo-fonte; API ativa nÃ£o foi reiniciada e o deploy permanece pendente de autorizaÃ§Ã£o/janela operacional.

## Macrobloco 8 â€” Observabilidade e fila de exceÃ§Ãµes (26/11/2026)

- Adicionado `correlationId` seguro com propagaÃ§Ã£o em `x-correlation-id` e `x-request-id`; logs HTTP estruturados sem query string, headers ou payloads.
- Criado registry em memÃ³ria com janela mÃ³vel de 5 minutos para volume, 4xx/5xx, taxa de erro, latÃªncia mÃ©dia e mÃ¡xima.
- Criado `OperationsAlertsService` com avaliaÃ§Ã£o periÃ³dica a cada 60 segundos, deduplicaÃ§Ã£o por chave/contagem, auditoria de abertura, reconhecimento e resoluÃ§Ã£o.
- Monitorados pedidos pagos sem jornada (>15 min), triagens sem atualizaÃ§Ã£o (>24 h), WhatsApp Outbox DEAD/FAILED e filas paradas, inbound DEAD/stale, Stripe webhook DEAD/stale/orphan, divergÃªncias de checkout (7 dias) e eventos Meta FAILED/stale.
- Webhooks Ã³rfÃ£os sÃ£o sinalizados por amostra limitada aos Ãºltimos 100 eventos de checkout concluÃ­dos em 30 dias; nÃ£o Ã© uma reconciliaÃ§Ã£o completa com Stripe.
- Painel administrativo local exibe uptime/memÃ³ria, HTTP, pedidos, triagens, filas, IA (30 dias), custo estimado, alertas e reconhecimento.
- Alertas ficam no `AuditLog`, sem novo modelo/migration. O canal autorizado implementado nesta etapa Ã© o painel local loopback; nenhum e-mail, webhook ou WhatsApp externo Ã© enviado.
- Runbooks criados em `docs/OPERATIONS_RUNBOOKS.md`, incluindo limites, correlaÃ§Ã£o, reprocessamento seguro, SLOs propostos e gates de retenÃ§Ã£o/backup.
- MÃ©tricas HTTP sÃ£o em memÃ³ria e reiniciam com o processo; p95/p99 e monitor externo de disponibilidade nÃ£o estÃ£o implementados.
- RetenÃ§Ã£o formal depende de revisÃ£o LGPD; backup periÃ³dico automatizado, restore periÃ³dico e RPO/RTO ainda nÃ£o implementados.
- Sem alteraÃ§Ã£o de schema ou migration, sem alteraÃ§Ã£o de `.env`, sem chamadas a provedores, sem envio externo, sem deploy ou restart da API ativa.

### Macrobloco 8 â€” validaÃ§Ã£o tÃ©cnica (26/11/2026)

- [x] `npm run validate`: Prettier, ESLint, 539 testes unitÃ¡rios aprovados / 16 ignorados (61 suites passaram, 4 suites skipped), 5/5 E2E, NestJS build e Prisma validate.
- [x] `node --check public/assets/admin.js` aprovado.
- [x] Smoke somente leitura na API ativa: `/api/v1/health/live` HTTP 200 e `/api/v1/health/ready` HTTP 200 com PostgreSQL `ok`.
- [x] Listener preservado em `127.0.0.1:3000`, PID 59556; nenhum restart foi realizado.
- [x] Backup prÃ©-alteraÃ§Ã£o verificado: `C:\ProgramData\SentinelX\workspace\treinador-ruan-macro8-prechange-20261126-124718.zip`, 1.120 entradas, 20.927.305 bytes.
- [ ] Smoke dos endpoints novos do painel apÃ³s restart controlado; o processo ativo ainda executa a versÃ£o anterior do cÃ³digo.
- [ ] Canal externo de alerta, SLO/retention aprovados e backup/restore periÃ³dico permanecem pendentes.

## 26/11/2026 â€” Macrobloco 9: prÃ©via de publicaÃ§Ã£o controlada

Implementado endpoint administrativo protegido POST /api/v1/admin/catalog/protocol-versions/publication-preview. A entrada exige allowlist explÃ­cita de UUIDs v4 (1â€“50, sem duplicidade). A prÃ©via lÃª o produto TREINO-ESSENCIAL, versÃµes, sÃ©ries e protocolos legados; verifica status/revisÃ£o, URL MFIT, coerÃªncia dos metadados e mapeamento das sessÃµes. Retorna bloqueios, IDs ausentes e vÃ­nculos ProductProtocol candidatos, sem efetivar alteraÃ§Ãµes. Contrato informa READ_ONLY_DRY_RUN, publicationPerformed=false, databaseWrites=0 e readyForPublication apenas quando a seleÃ§Ã£o inteira passa. Testes focados: 10/10 aprovados; build NestJS aprovado. Nenhuma publicaÃ§Ã£o, vÃ­nculo, migration, alteraÃ§Ã£o .env, restart, deploy ou chamada externa foi executada.

PrÃ©via executada contra o banco local em 26/11/2026 com os 16 IDs de versÃ£o existentes: 16 encontrados, 0 elegÃ­veis, 16 bloqueados, 16 vÃ­nculos candidatos, 0 jÃ¡ vinculados; readyForPublication=false. Todos os 16 mapas de sessÃµes ainda exigem homologaÃ§Ã£o; CAS-001 tambÃ©m possui divergÃªncia entre metadados da sÃ©rie e protocolo legado. O resultado confirmou READ_ONLY_DRY_RUN, publicationPerformed=false e databaseWrites=0.

## Macrobloco 10 â€” homologaÃ§Ã£o inicial do mapa CAS-001 (26/11/2026)

- Conferido o inventÃ¡rio do PDF 16 contra as cinco sessÃµes do CAS-001.
- Corrigidos os grupos primÃ¡rios/secundÃ¡rios nas sessÃµes A e E: CORE foi classificado como secundÃ¡rio por aparecer nos exercÃ­cios abdominais, sem constar nos tÃ­tulos dessas sessÃµes.
- As cinco sessÃµes CAS-001 passaram para `reviewRequired: false`, com evidÃªncia PDF/pÃ¡gina preservada.
- Os outros 15 mapas continuam com revisÃ£o obrigatÃ³ria; nÃ£o foram homologados neste lote.
- Detectado erro histÃ³rico na migration `20261123130000_protocol_classification`: CAS-001 foi persistido como ABC, apesar da fonte e classificaÃ§Ã£o tipada indicarem ABCDE/5.
- Criada migration corretiva idempotente `20261126170000_fix_cas001_training_split` para alinhar `protocols` e `protocol_series`. **NÃ£o executada**.
- ValidaÃ§Ã£o: Prettier, ESLint, 543 testes unitÃ¡rios passaram (16 skipped), 5 E2E passaram, build NestJS e Prisma validate passaram.
- Nenhuma migration foi executada, nenhum dado de banco foi alterado, nenhuma publicaÃ§Ã£o/vinculaÃ§Ã£o foi realizada e a API ativa nÃ£o foi reiniciada.
- A homologaÃ§Ã£o do mapa nÃ£o libera distribuiÃ§Ã£o semanal: volume efetivo, intensidade, sobreposiÃ§Ã£o, recuperaÃ§Ã£o e frequÃªncia continuam sujeitos a validaÃ§Ã£o separada.

## Macrobloco 10 â€” lote EMG/HPA 001â€“003 (26/11/2026)

- Homologados EMG-001, EMG-002, EMG-003, HPA-001, HPA-002 e HPA-003 apÃ³s conferÃªncia dos tÃ­tulos/exercÃ­cios nos PDFs 01 a 06 e do inventÃ¡rio MFIT.
- Corrigida classificaÃ§Ã£o do CORE para secundÃ¡rio quando a fonte contÃ©m abdominais; corrigido tÃ­tulo da sessÃ£o D do HPA-003 para â€œOmbro + TrapÃ©zioâ€.
- Mantida a classificaÃ§Ã£o global FULL_BODY do EMG-003.
- Teste de domÃ­nio ampliado para validar os seis mapas homologados, manter HPA-004 a HPA-012 bloqueados e conferir evidÃªncia por sessÃ£o.
- Teste focado: 5/5 passaram. ValidaÃ§Ã£o completa pendente neste checkpoint.
- A taxonomia exercÃ­cio-a-exercÃ­cio segue pendente de revisÃ£o; homologaÃ§Ã£o dos mapas nÃ£o autoriza cÃ¡lculos de volume, agenda automÃ¡tica, publicaÃ§Ã£o ou ProductProtocol links.
- Nenhuma escrita de banco, migration, restart, deploy, envio externo ou alteraÃ§Ã£o .env foi executada.

### RevalidaÃ§Ã£o dry-run apÃ³s homologaÃ§Ã£o EMG/HPA (26/11/2026)

Executado localmente contra o banco com os 16 IDs de versÃ£o, usando o build atualizado:

- `mode=READ_ONLY_DRY_RUN`
- 6 elegÃ­veis e 10 bloqueados
- 16 vÃ­nculos candidatos, 0 jÃ¡ vinculados
- `readyForPublication=false`
- `publicationPerformed=false`
- `databaseWrites=0`

Os seis protocolos homologados no lote EMG/HPA passaram a elegÃ­veis. CAS-001 segue bloqueado exclusivamente por `PROTOCOL_METADATA_MISMATCH` (ABC persistido no banco versus ABCDE da fonte); os nove HPA restantes seguem bloqueados por revisÃ£o do mapa. Nenhuma publicaÃ§Ã£o ou vÃ­nculo foi efetuado.

## Macrobloco 10 â€” lote HPA-004 a HPA-008 (26/11/2026)

- Conferidos os inventÃ¡rios de exercÃ­cios dos PDFs 07 a 11 e atualizados os mapas com evidÃªncia URL/pÃ¡gina.
- Homologados HPA-004 (Anterior/Posterior), HPA-005 (Fullbody), HPA-006 (Superior/Inferior), HPA-007 (ABC) e HPA-008 (ABCD); todos com `reviewRequired: false`.
- CORE foi movido para secundÃ¡rio onde hÃ¡ trabalho abdominal; ombros/trapÃ©zio/glÃºteos foram classificados conforme presenÃ§a e papel dos exercÃ­cios. HPA-006 nÃ£o recebeu ombros como primÃ¡rio por ausÃªncia de exercÃ­cio direto no inventÃ¡rio.
- Testes de domÃ­nio e lifecycle direcionados: 21/21 aprovados apÃ³s atualizar o cenÃ¡rio negativo para HPA-009, que continua pendente.
- HPA-009 a HPA-012 permanecem bloqueados para homologaÃ§Ã£o. A taxonomia exercÃ­cio-a-exercÃ­cio, volume, intensidade, sobreposiÃ§Ã£o, recuperaÃ§Ã£o e frequÃªncia seguem com revisÃ£o independente.
- Nenhuma migration, escrita de banco, publicaÃ§Ã£o, ProductProtocol link, restart, deploy, envio externo, alteraÃ§Ã£o de `.env`, commit ou push foi executado.
- PrÃ³xima etapa: revisar HPA-009 a HPA-012 em lotes menores e reexecutar dry-run somente apÃ³s validaÃ§Ã£o global.

## Macrobloco 10 â€” lote final HPA-009 a HPA-012 (26/11/2026)

- Conferidos os inventÃ¡rios dos PDFs 12 a 15 e homologados HPA-009 (ABCDE), HPA-010 (Anterior/Posterior), HPA-011 (Fullbody) e HPA-012 (Superior/Inferior).
- Corrigida a classificaÃ§Ã£o do CORE para secundÃ¡rio nas sessÃµes HPA-010 e HPA-012, mantendo os grupos musculares diretos e evidÃªncia URL/pÃ¡gina.
- Todos os 16 mapas de sessÃ£o do catÃ¡logo agora possuem `reviewRequired: false`; testes de domÃ­nio/lifecycle direcionados passaram 21/21.
- A validaÃ§Ã£o global anterior a este Ãºltimo lote passou (543 unitÃ¡rios, 16 skipped, 5 E2E, Prettier, ESLint, build e Prisma validate). ApÃ³s este lote, validaÃ§Ã£o global serÃ¡ reexecutada antes de atualizar o dry-run.
- A taxonomia exercÃ­cio-a-exercÃ­cio continua separadamente pendente. NÃ£o inferir volume, sÃ©ries equivalentes, intensidade, recuperaÃ§Ã£o, sobreposiÃ§Ã£o nem frequÃªncia semanal a partir da aprovaÃ§Ã£o do mapa.
- Nenhuma migration, escrita de banco, publicaÃ§Ã£o, ProductProtocol link, restart, deploy, envio externo, alteraÃ§Ã£o de `.env`, commit ou push foi executado.

### ValidaÃ§Ã£o final dos 16 mapas (26/11/2026)

- `npm run validate` aprovado apÃ³s homologaÃ§Ã£o de HPA-009 a HPA-012: Prettier, ESLint, 543 testes unitÃ¡rios aprovados / 16 ignorados, 5 E2E aprovados, build NestJS e Prisma validate.
- `npm run catalog:essential:preflight` executado em modo `READ_ONLY_DRY_RUN`: 16 protocolos encontrados; 35 blockers, 0 warnings, 0 info; `publicationPerformed=false`, `databaseWrites=0`.
- NÃ£o hÃ¡ mais bloqueios de homologaÃ§Ã£o dos mapas no preflight. Permanecem bloqueios de status comercial/publicaÃ§Ã£o: produto TREINO-ESSENCIAL em DRAFT e sem vÃ­nculos, 16 protocolos legados DRAFT/inativos e versÃµes DRAFT; CAS-001 ainda diverge no banco (ABC) versus classificaÃ§Ã£o/fonte (ABCDE).
- Health live/ready HTTP 200; API ativa preservada no PID 59556, sem restart. A validaÃ§Ã£o nÃ£o altera banco nem ativa o cÃ³digo novo no processo atual.
- Nenhuma migration, publicaÃ§Ã£o, vÃ­nculo ProductProtocol, escrita de banco, restart, deploy, envio externo, alteraÃ§Ã£o `.env`, commit ou push executado.

## Auditoria da taxonomia â€” primeira rodada (26/11/2026)

- Cruzado o inventÃ¡rio de 16 PDFs: 455 ocorrÃªncias e 122 nomes de exercÃ­cios distintos apÃ³s normalizaÃ§Ã£o de acentos/caixa.
- Identificados 18 nomes sem correspondÃªncia na taxonomia inicial; adicionados com o nome-fonte exato. Cobertura nominal agora 122/122, sem nomes faltantes.
- ClassificaÃ§Ãµes continuam explicitamente propostas (`COACH_RULE_PROPOSAL`, `reviewRequired: true`); nÃ£o foram aprovadas em nome do treinador.
- TrÃªs nomes com detalhes insuficientes (Remada Alta na Polia Baixa com Corda, Levantamento Terra e Remada Alta com Carga) permanecem sem grupos primÃ¡rios/secundÃ¡rios, evitando atribuiÃ§Ã£o especulativa e contagem de volume.
- Criado `docs/EXERCISE_TAXONOMY_AUDIT.md` com mÃ©todo, lista das 18 entradas, regras e gates.
- Testes da taxonomia: 7/7 aprovados; verificaÃ§Ã£o automatizada independente: 455 ocorrÃªncias, 122 nomes distintos, 122 nomes cobertos, 0 faltantes.
- NÃ£o foram calculados volume, sÃ©ries equivalentes, intensidade, recuperaÃ§Ã£o ou frequÃªncia. Nenhuma migration, escrita no banco, publicaÃ§Ã£o, restart, deploy, envio externo, alteraÃ§Ã£o `.env`, commit ou push executado.

### ValidaÃ§Ã£o global apÃ³s primeira rodada da taxonomia (26/11/2026)

- `npm run validate` concluÃ­do com exit code 0: Prettier e ESLint aprovados; 545 testes unitÃ¡rios passaram, 16 ignorados; 5 E2E passaram; build NestJS e Prisma validate aprovados.
- Health live/ready HTTP 200; API continua no PID 59556, sem restart.
- A taxonomia permanece inteiramente pendente de aprovaÃ§Ã£o do treinador (`reviewRequired: true`); a cobertura 122/122 Ã© apenas cobertura nominal, nÃ£o homologaÃ§Ã£o biomecÃ¢nica.
- Nenhuma escrita no banco, migration, publicaÃ§Ã£o, ProductProtocol link, restart, deploy, envio externo, alteraÃ§Ã£o `.env`, commit ou push executado.

## Auditoria da taxonomia â€” segunda rodada (26/11/2026)

- Revisadas as classificaÃ§Ãµes existentes de exercÃ­cios compostos e padrÃµes de puxada/remada, agachamento, hinge e movimentos unilaterais.
- Identificados pontos que exigem decisÃ£o tÃ©cnica do treinador: participaÃ§Ã£o secundÃ¡ria de posteriores em agachamentos/leg press/passadas; variaÃ§Ã£o da participaÃ§Ã£o dos posteriores no hip thrust; Ãªnfase variÃ¡vel no pullover e na remada alta; amplitude ampla demais do grupo BACK.
- Confirmado que `MuscleGroup` usa grupos amplos e que nÃ£o hÃ¡ consumidor de runtime da taxonomia identificado em `src` fora dos arquivos de domÃ­nio/teste.
- Nenhuma classificaÃ§Ã£o foi alterada ou aprovada nesta rodada. Todas seguem `COACH_RULE_PROPOSAL` e `reviewRequired: true`; os trÃªs exercÃ­cios ambÃ­guos continuam sem grupos.
- Registrada a anÃ¡lise e os encaminhamentos em `docs/EXERCISE_TAXONOMY_AUDIT.md`.
- NÃ£o calcular volume, sÃ©ries equivalentes, intensidade, recuperaÃ§Ã£o, sobreposiÃ§Ã£o ou frequÃªncia. Nenhuma migration, escrita DB, publicaÃ§Ã£o, restart, deploy, envio externo, alteraÃ§Ã£o `.env`, commit ou push executado.

## Auditoria da taxonomia â€” terceira rodada (26/11/2026)

- Revisadas as classificaÃ§Ãµes de isoladores, membros superiores, CORE, cardio, mobilidade, alongamento e condicionamento funcional.
- ClassificaÃ§Ãµes nominais de supinos, crucifixos, roscas, extensora/flexora, panturrilhas, encolhimentos e exercÃ­cios de CORE parecem coerentes como propostas, sem aprovaÃ§Ã£o automÃ¡tica.
- Pontos pendentes: CHEST secundÃ¡rio na elevaÃ§Ã£o frontal; participaÃ§Ã£o variÃ¡vel de peitoral/ombros em mergulhos; nome insuficiente em trÃ­ceps na parede; grupos amplos no Face Pull/crucifixo inverso; categoria do abdominal escalador; tratamento separado da exposiÃ§Ã£o funcional (corda naval, burpee e swing).
- Nenhuma classificaÃ§Ã£o foi aprovada ou alterada. Todas seguem `reviewRequired: true`.
- RelatÃ³rio detalhado atualizado em `docs/EXERCISE_TAXONOMY_AUDIT.md`.
- NÃ£o calcular volume ou sÃ©ries equivalentes; nenhuma operaÃ§Ã£o de banco, publicaÃ§Ã£o, restart, deploy, alteraÃ§Ã£o `.env`, commit ou push.

## Auditoria da taxonomia â€” matriz individual (26/11/2026)

- ExtraÃ­das diretamente do cÃ³digo 50 entradas com grupos secundÃ¡rios propostos ou sem grupo primÃ¡rio definido.
- Criada matriz individual em `docs/EXERCISE_TAXONOMY_AUDIT.md`, com nome-fonte, grupos primÃ¡rios/secundÃ¡rios propostos e decisÃ£o do treinador pendente.
- A matriz cobre empurrar, puxar, ombros, agachamentos, hinge, leg press, passadas, exercÃ­cios de quadril e os trÃªs nomes ambÃ­guos.
- As 72 demais entradas sÃ£o classificaÃ§Ãµes de grupo primÃ¡rio Ãºnico ou categorias nÃ£o resistidas; continuam igualmente pendentes de aprovaÃ§Ã£o formal.
- Nenhuma classificaÃ§Ã£o foi aprovada ou alterada no cÃ³digo. Nenhum cÃ¡lculo de volume foi liberado.
- Sem DB writes, migrations, publicaÃ§Ã£o, ProductProtocol links, restart, deploy, envio externo, alteraÃ§Ã£o `.env`, commit ou push.

## Auditoria da taxonomia - cobertura integral da matriz (26/11/2026)

- Complementada a matriz de aprovacao com as 72 entradas restantes: exercicios de resistencia com grupo primario unico, CORE e categorias de cardio, funcional, mobilidade e alongamento.
- Validacao automatizada independente: 122 nomes na taxonomia, 122 nomes unicos cobertos pelas matrizes, 0 faltantes e 0 nomes extras.
- Distribuicao das 72 entradas complementares: 36 RESISTANCE, 19 CORE, 3 CARDIO, 3 FUNCTIONAL, 4 MOBILITY e 7 STRETCHING.
- Todas as decisoes permanecem pendentes. As categorias nao resistidas continuam separadas da contagem de series de hipertrofia; nenhuma aprovacao foi presumida.
- Nenhum arquivo de codigo foi alterado; nenhuma classificacao aprovada e nenhum calculo de volume liberado.
- API preservada no PID 59556; GET / retornou HTTP 200. Sem DB writes, migrations, publicacao, restart, deploy, envio externo, alteracao `.env`, commit ou push.

## Pesquisa externa - tres exercicios ambiguos (26/11/2026)

- Pesquisa de literatura e descricoes tecnicas sugere correspondencia de Remada Alta na Polia Baixa com Corda para cable/rope upright row; deltoide lateral e trapezio superior como primarios provaveis, deltoide anterior e flexores do cotovelo como assistentes.
- Remada Alta com Carga provavelmente descreve upright row com implemento nao especificado; mesmos grupos provaveis, mas confirmar equipamento e execucao.
- Levantamento Terra segue sem classificacao: a variante nao foi informada e convencional, sumo, romeno e trap bar apresentam diferencas de recrutamento.
- Fontes e limitacoes registradas em `docs/EXERCISE_TAXONOMY_AUDIT.md`. Hipoteses externas nao equivalem a aprovacao do treinador.
- Nenhuma classificacao alterada no codigo; `reviewRequired: true`; sem calculo de volume ou escrita no banco.

## Cruzamento de 16 fichas adicionais do MFIT (26/11/2026)

- Os 16 links fornecidos foram baixados com sucesso e o texto das fichas foi extraÃ­do.
- Encontradas evidÃªncias nominais especÃ­ficas: Remada Alta na Polia Baixa com Corda (PDF 11), Remada Alta na Polia Baixa com Barra Reta (PDF 12), Remada Alta com Carga (PDF 16) e Levantamento Terra (PDF 12).
- Os pegadores corda e barra reta estÃ£o confirmados pelos nomes das fichas, mas a extraÃ§Ã£o nÃ£o trouxe figuras/imagens e nÃ£o permitiu validar visualmente a trajetÃ³ria.
- Remada Alta com Carga continua sem implemento definido. Levantamento Terra continua sem variante definida.
- Mantidas as propostas como hipÃ³teses, sem aprovaÃ§Ã£o automÃ¡tica, sem alteraÃ§Ã£o do cÃ³digo e com reviewRequired: true.
- Sem alteraÃ§Ã£o de banco, migration, publicaÃ§Ã£o, ProductProtocol link, restart, deploy, envio externo, alteraÃ§Ã£o .env, commit ou push; nenhum cÃ¡lculo de volume foi liberado.

## AprovaÃ§Ã£o explÃ­cita â€” duas variantes de remada alta (26/11/2026)

- O treinador aprovou expressamente as classificaÃ§Ãµes de `Remada Alta na Polia Baixa com Corda` e `Remada Alta na Polia Baixa com Barra Reta`.
- Ambas registradas com primÃ¡rios `SHOULDERS` (Ãªnfase no deltoide lateral) e `TRAPEZIUS` (Ãªnfase no trapÃ©zio superior), secundÃ¡rio `BICEPS`, `classificationBasis: COACH_APPROVED` e `reviewRequired: false`.
- O enum `MuscleGroup` nÃ£o distingue cabeÃ§as do deltoide; o deltoide anterior nÃ£o foi duplicado como secundÃ¡rio porque seria o mesmo grupo amplo `SHOULDERS`.
- Teste especÃ­fico adicionado para garantir os grupos e o estado de aprovaÃ§Ã£o das duas entradas.
- `Remada Alta com Carga` e `Levantamento Terra` continuam pendentes e sem grupos atribuÃ­dos. Nenhuma regra de volume foi criada ou liberada.
- Esta aprovaÃ§Ã£o nÃ£o altera mapas de sessÃ£o, banco, publicaÃ§Ã£o, ProductProtocol links ou operaÃ§Ã£o da API.

### Continuidade P0 â€” 26/11/2026

- Confirmada e aplicada a divisÃ£o `ABCDE` do CAS-001 em `Protocol` e `ProtocolSeries`; estados de publicaÃ§Ã£o preservados.
- Auditoria dos 16 PDFs: 455 ocorrÃªncias, 45 sessÃµes, 122 nomes distintos; cobertura da taxonomia 122/122, com 120 classificaÃ§Ãµes ainda pendentes de aprovaÃ§Ã£o explÃ­cita do treinador.
- Identificados dados que nÃ£o podem ser inferidos: uma ocorrÃªncia de panturrilha sem sÃ©rie/repetiÃ§Ã£o legÃ­vel e carga `0 kg`; 66 registros com intervalo de 10 s identificados como combinados.
- Identificada divergÃªncia de objetivo/nome no EMG-003 (fonte/matriz Emagrecimento vs. registros de protocolo/versionamento Condicionamento). Mantida sem alteraÃ§Ã£o atÃ© decisÃ£o profissional.
- Criado `docs/CONTINUITY_STATE.md` como referÃªncia canÃ´nica de retomada, decisÃµes, estado do banco, testes, restriÃ§Ãµes e prÃ³ximos passos.
- Produto permanece DRAFT; checkout e publicaÃ§Ã£o continuam bloqueados.

## AtualizaÃ§Ã£o 26/11/2026 ? decisÃ£o EMG-003

DecisÃ£o confirmada: Condicionamento FÃ­sico como objetivo principal e Emagrecimento como secundÃ¡rio; Iniciante/Fullbody mantidos. Nomes de Protocol, ProtocolSeries e ProtocolVersion alinhados para `Condicionamento FÃ­sico e Emagrecimento - Iniciante - Fullbody 1`; descriÃ§Ã£o do protocolo/versÃ£o registra a hierarquia. `objective=CONDITIONING` e `trackKey=WEIGHT_LOSS_BEGINNER` preservados. Sem alteraÃ§Ã£o de status, publicaÃ§Ã£o, produto, checkout, MFIT ou conteÃºdo de treino.

## AtualizaÃ§Ã£o 26/11/2026 ? aprovaÃ§Ã£o da taxonomia

O treinador aprovou explicitamente as 120 classifica??es que aguardavam revis?o. As 122 entradas da taxonomia agora est?o COACH_APPROVED e reviewRequired=false. As duas classifica??es anteriormente aprovadas foram preservadas. Levantamento Terra e Remada Alta com Carga continuam sem grupos musculares por falta de detalhe na fonte; s?ries/repeti??es da panturrilha no PDF 01 continuam ileg?veis. Escopo limitado ? taxonomia: n?o libera c?lculo de volume, agenda autom?tica, publica??o ou checkout. Testes direcionados: 7 su?tes/60 testes aprovados. Nenhuma escrita no banco.

## Decisao â€” campo de carga da panturrilha EMG-001 (26/11/2026)

O treinador determinou desconsiderar a carga registrada como   kg em Panturrilha no Leg Press Horizontal, PDF 01 / EMG-001. Esse valor nao deve ser tratado como carga prescrita nem utilizado em calculos. A pendencia de series/repeticoes ilegiveis permanece; nao preencher por inferencia.

## Regra tÃ©cnica v1 â€” cÃ¡lculo descritivo de volume muscular (26/11/2026)

Foi criada `docs/MUSCLE_VOLUME_POLICY.md` e implementada a funÃ§Ã£o pura `calculatePrescribedMuscleVolume` em `src/modules/catalog/domain/muscle-volume.policy.ts`, com testes dedicados. A regra conta sÃ©ries prescritas separando `directSets` (grupos primÃ¡rios) e `indirectSets` (grupos secundÃ¡rios), sem coeficiente fracionÃ¡rio automÃ¡tico. Grupos mÃºltiplos aprovados recebem a contagem integral por mÃºsculo; os totais nÃ£o sÃ£o aditivos entre mÃºsculos. CARDIO/FUNCTIONAL/MOBILITY/STRETCHING sÃ£o excluÃ­dos do volume resistido. ExercÃ­cios combinados permanecem linhas separadas.

O cÃ¡lculo bloqueia o resultado inteiro quando sÃ©ries estÃ£o ausentes/ilegÃ­veis/invalidas, a classificaÃ§Ã£o nÃ£o estÃ¡ aprovada, o mapeamento muscular estÃ¡ vazio ou contÃ©m FULL_BODY/duplicidade/sobreposiÃ§Ã£o. O campo 0 kg da panturrilha EMG-001 permanece desconsiderado por decisÃ£o do treinador; a falta de sÃ©ries continua bloqueando o cÃ¡lculo. Esta Ã© uma mÃ©trica descritiva de sÃ©ries prescritas, nÃ£o de sÃ©ries efetivas, hipertrofia, intensidade ou dose Ã³tima. NÃ£o foi conectada a geraÃ§Ã£o de agenda, prescriÃ§Ã£o, triagem, banco ou publicaÃ§Ã£o.

ValidaÃ§Ã£o: 2 suÃ­tes/16 testes direcionados passaram e `npm run build` passou. A regra nÃ£o altera o estado DRAFT de protocolos/produto nem os gates de checkout.

## Auditoria de dose e recuperaÃ§Ã£o por sessÃ£o (27/11/2026)

Criado `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md` com cruzamento documental de HPA-002, HPA-003, HPA-008 e HPA-009. Foram identificadas exposiÃ§Ãµes explÃ­citas de CORE, trapÃ©zio, trÃ­ceps, quadrÃ­ceps, glÃºteos e ombros nas transiÃ§Ãµes que jÃ¡ estavam marcadas para revisÃ£o. Isometrias anotadas como â€œ3 repetiÃ§Ãµes; 40 sâ€ nÃ£o foram convertidas em sÃ©ries. A sessÃ£o funcional E do HPA-009 continua com cÃ¡lculo completo bloqueado porque Levantamento Terra tem sÃ©ries legÃ­veis, mas nÃ£o possui grupos musculares aprovados. Todos os quatro protocolos permanecem `REVIEW_REQUIRED`, sem agenda; nenhum intervalo ou recuperaÃ§Ã£o foi inferido. PrÃ³xima etapa: estender o cruzamento da dose CORE aos demais protocolos nÃ£o-Fullbody. Nenhuma escrita DB ou aÃ§Ã£o de publicaÃ§Ã£o/ativaÃ§Ã£o.

### ExtensÃ£o da auditoria CORE aos demais protocolos (27/11/2026)

A contagem documental CORE direta/indireta foi estendida para EMG-001, EMG-002, HPA-001, HPA-004, HPA-006, HPA-007, HPA-010, HPA-012 e CAS-001, com resultados por sessÃ£o em `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`. CAS-001 nÃ£o possui sÃ©ries CORE contÃ¡veis porque a fonte descreve repetiÃ§Ãµes associadas a duraÃ§Ã£o; EMG-001 e HPA-012 tÃªm sÃ©ries de panturrilha ausentes/ilegÃ­veis que bloqueiam o cÃ¡lculo completo dessas sessÃµes. Isometrias com â€œrepetiÃ§Ãµes + segundosâ€ nÃ£o foram convertidas em sÃ©ries. Nenhuma liberaÃ§Ã£o automÃ¡tica ou intervalo de recuperaÃ§Ã£o foi inferido.

## ReconciliaÃ§Ã£o completa do inventÃ¡rio e dose CORE por sessÃ£o (26/11/2026)

O inventÃ¡rio foi reconciliado programaticamente com a taxonomia: 16 protocolos, 45 sessÃµes, 455 ocorrÃªncias e 122 nomes distintos, todos classificados como `COACH_APPROVED`. O JSON agora reflete essa aprovaÃ§Ã£o sem preencher prescriÃ§Ãµes ausentes ou grupos musculares ambÃ­guos. O relatÃ³rio `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md` contÃ©m contagem CORE direta/indireta por todas as 45 sessÃµes e bloqueios de completude. RetificaÃ§Ãµes importantes: HPA-002 D=3 diretas+3 indiretas, HPA-003 B=3+3 e HPA-008 D=3+12; HPA-009 E=12+12, mas levantamento terra mantÃ©m grupos vazios. Foi adicionado teste de integridade do inventÃ¡rio Ã  taxonomia. Nenhum intervalo de recuperaÃ§Ã£o ou agenda automÃ¡tica foi aprovado; sem mutaÃ§Ãµes DB ou publicaÃ§Ã£o.
27/11/2026: interpretaï¿½ï¿½o confirmada de sï¿½ries temporizadas registrada no inventï¿½rio. Totais CORE anteriores afetados aguardam recï¿½lculo por sessï¿½o. Nenhuma alteraï¿½ï¿½o de DB, publicaï¿½ï¿½o, agenda, ativaï¿½ï¿½o ou classificaï¿½ï¿½o anatï¿½mica.

## WhatsApp AI - deterministic health-review handoff (2026-11-27)

- `src/modules/whatsapp-access/application/whatsapp-ai.service.ts` now persists `qualificationStage=REVIEW_REQUIRED`, `status=HUMAN_PENDING`, and `automationEnabled=false` when commercial qualification detects `HEALTH_REVIEW_REQUIRED`.
- Processing returns before prompt construction or provider invocation. No automated reply is generated or queued, including when the initial message classifier labeled the inbound message `GENERAL`.
- New leads remain `NEW`; existing lead statuses are not downgraded.
- Regression coverage in `whatsapp-ai.service.spec.ts` verifies the handoff and absence of provider/outbox calls.
- Validation: 63 suites passed, 4 skipped; 562 tests passed, 16 skipped. Global ESLint, targeted Prettier check, and production build passed.
- No direct database writes, migrations, deployment, restart, outbound message, commercial activation, or Git operation.

## AtualizaÃ§Ã£o consolidada â€” 27/11/2026

Esta seÃ§Ã£o Ã© a referÃªncia operacional mais recente e prevalece sobre os estados antigos deste histÃ³rico quando houver divergÃªncia.

### Percentuais atuais

- **ImplementaÃ§Ã£o de engenharia: 68%** â€” estimativa ponderada do escopo de lanÃ§amento, incluindo mÃ³dulos locais, testes e documentaÃ§Ã£o.
- **ProntidÃ£o para venda/produÃ§Ã£o: 25%** â€” continua menor porque faltam homologaÃ§Ã£o externa, credenciais de produÃ§Ã£o, revisÃ£o legal, operaÃ§Ã£o e liberaÃ§Ã£o formal.
- Percentuais sÃ£o estimativas de planejamento, nÃ£o mÃ©tricas de cobertura automatizada.

### Estado real dos principais blocos

- **CatÃ¡logo:** 16 protocolos legados ACTIVE/APPROVED; 16 versÃµes PUBLISHED/APPROVED/CURRENT e 16 associaÃ§Ãµes de sÃ©ries verificadas. O produto TREINO-ESSENCIAL permanece DRAFT intencionalmente. Preflight read-only: zero warnings e um blocker intencional ESSENTIAL_PRODUCT_NOT_ACTIVE.
- **Checkout/Stripe:** idempotÃªncia, sessÃ£o, confirmaÃ§Ã£o autenticada, token HMAC de triagem e webhook durÃ¡vel implementados. Stripe Sandbox CLI autorizada em modo test e Product/Price de homologaÃ§Ã£o criados; ainda nÃ£o vinculados ao DB de teste e sem webhook/session/pagamento de teste executados. Checkout segue false.
- **Triagem:** formulÃ¡rio pÃºblico pÃ³s-pagamento, token HMAC de 48h, rate limit, validaÃ§Ã£o de pedido PAID, matcher determinÃ­stico e atribuiÃ§Ã£o/acesso/Journey transacionais implementados. Falta validar jornada ponta a ponta com Stripe Sandbox e entrega.
- **WhatsApp:** webhook Meta, classificaÃ§Ã£o, fila inbound, roteador de agentes, qualificaÃ§Ã£o determinÃ­stica, CRM, gateway IA, outbox, envio Graph API, retries, dead-letter e callbacks implementados no cÃ³digo. Meta externa nÃ£o homologada; workers de envio permanecem disabled por padrÃ£o.
- **IA e privacidade:** provider gateway com fallback condicionado a flags, ferramentas com allowlist, ledger de custo, bounded context, handoff de saÃºde e exclusÃ£o de mensagens classificadas como saÃºde do histÃ³rico enviado ao modelo. Falta terminar continuidade comercial sanitizada para conversas que passaram por revisÃ£o humana, sem encaminhar conteÃºdo clÃ­nico ao provider.
- **OperaÃ§Ã£o:** health/readiness, correlaÃ§Ã£o de requisiÃ§Ãµes, painel/alertas, workers com leases e shutdown gracioso, documentaÃ§Ã£o de incidentes e seguranÃ§a. WAF, rate limiting de borda, monitoramento externo, RPO/RTO aprovados e tarefa agendada de produÃ§Ã£o pendentes.
- **Legal/privacidade:** inventÃ¡rio e rascunhos internos; revisÃ£o jurÃ­dica, bases legais, retenÃ§Ã£o, contratos com operadores e documentos pÃºblicos pendentes.

### Melhorias desta rodada

- Worker inbound agora interrompe timers e aguarda processamento e monitoramento ativos antes de o Nest encerrar conexÃµes.
- Retry inbound recebe jitter limitado; erros inbound/outbound removem tokens, credenciais, e-mails e telefones antes de persistÃªncia.
- Helmet foi movido antes dos arquivos estÃ¡ticos, protegendo tambÃ©m HTML, JS e CSS.
- PÃ¡gina pÃ³s-checkout valida o shape das respostas JSON e aceita links apenas de HTTPS wa.me com caminho numÃ©rico.
- Callbacks de status Meta com timestamp mais de cinco minutos no futuro sÃ£o descartados.
- DocumentaÃ§Ã£o de seguranÃ§a e WhatsApp consolidada com as novas regras.

### ValidaÃ§Ã£o completa mais recente

npm run validate â€” exit code 0, 69,52 segundos:

- Prettier: aprovado.
- ESLint: aprovado.
- Jest: 67 suÃ­tes aprovadas, 4 ignoradas; 636 testes aprovados, 16 ignorados (652 total).
- E2E: 6/6 aprovados, incluindo cabeÃ§alhos Helmet em pÃ¡ginas estÃ¡ticas do checkout.
- Build NestJS: aprovado.
- Prisma validate: aprovado.
- node --check public/assets/checkout-success.js: aprovado.
- git diff --check: aprovado.

### SeguranÃ§a e limites preservados

- Branch main, HEAD e0c9608a394a; alteraÃ§Ãµes locais ainda nÃ£o commitadas.
- Nenhum commit, push, deploy, reinÃ­cio da API ou migration executada nesta rodada.
- Nenhuma gravaÃ§Ã£o de banco, pagamento de teste, webhook endpoint, sessÃ£o Stripe, mensagem Meta ou chamada MFIT real foi executada.
- CHECKOUT_ENABLED=false; produto TREINO-ESSENCIAL permanece DRAFT; Stripe Live intocada.

### Classifier hardening - 27/11/2026

- Deterministic WhatsApp health handoff now recognizes additional explicit condition disclosures (diabetes, asthma, epilepsy, hypertension, cancer/tumor, cardiovascular events, osteoporosis, fibromyalgia, renal/autoimmune conditions and postpartum/breastfeeding context).
- Explicit denials for the new signals have regression coverage; 43 focused tests passed.
- Full validation after this change: 654 Jest passed, 16 skipped; E2E 6/6; Prettier, ESLint, Nest build and Prisma validation passed.
- Meta CAPI requires explicit events_received confirmation, excludes upstream response bodies from logs, and re-checks current consent before sending lead events. Late worker writes cannot overwrite opt-out cancellation.
- Meta lead-event and operations-alert workers now await active cycles during graceful shutdown.
- Stripe webhook retry/dead-letter errors now redact Bearer credentials, access/refresh tokens, client secrets and authorization values.
- Stripe key mode is now environment-bound: production accepts live keys only; development/test accept test keys only.
- AI tool-enabled provider fallbacks now share one 25-second deadline; each fallback receives only the remaining time budget.
- Engineering estimate remains 68%; production/sales readiness remains 25%, because external Stripe/Meta/MFIT homologation and legal/operational gates are still open.

## Hardening de isolamento de contexto clÃ­nico â€” 27/11/2026

- O processamento do inbound valida sinais de saÃºde no corpo da mensagem independentemente da intenÃ§Ã£o persistida. Mensagens com pedido humano combinado a conteÃºdo de saÃºde sÃ£o bloqueadas antes de qualquer chamada ao provedor; sinais nÃ£o classificados sÃ£o tratados deterministicamente pelo backend e encaminhados para revisÃ£o humana.
- O histÃ³rico enviado Ã  IA remove conteÃºdo com sinais de saÃºde mesmo quando o classificador anterior atribuiu outra intenÃ§Ã£o.
- O contexto de qualificaÃ§Ã£o comercial enviado ao prompt agora usa allowlist estrita de campos e enums. Marcadores de revisÃ£o de saÃºde e campos livres/desconhecidos sÃ£o omitidos.
- Testes de regressÃ£o cobrem intenÃ§Ã£o mista, filtragem de histÃ³rico e retomada comercial com dados exclusivamente allowlisted.
- ImplementaÃ§Ã£o de engenharia estimada atualizada para **70%**; prontidÃ£o para venda/produÃ§Ã£o permanece em **25%**, pois homologaÃ§Ã£o externa, credenciais e operaÃ§Ã£o continuam bloqueadores.

## 27/11/2026 â€” Stripe Payment Links sem domÃ­nio prÃ³prio

- Implementado modo STRIPE_CHECKOUT_MODE=payment_link, preservando o modo Checkout Session existente.
- Cada pedido cria um Payment Link exclusivo com idempotÃªncia Stripe, metadata de pedido/cliente/produto e limite de uma sessÃ£o concluÃ­da.
- A confirmaÃ§Ã£o Ã© processada exclusivamente por webhook assinado. O pedido passa a PAID somente apÃ³s validaÃ§Ã£o do Payment Link associado, valor e moeda; a Journey PENDING Ã© criada na mesma transaÃ§Ã£o.
- SessÃµes expiradas ou falhas de um Payment Link mantÃªm o pedido pendente para permitir nova tentativa.
- ApÃ³s pagamento, a Stripe pode redirecionar para a pÃ¡gina pÃºblica de confirmaÃ§Ã£o/triagem usando CHECKOUT_PUBLIC_URL e o placeholder CHECKOUT_SESSION_ID. Sem URL pÃºblica, usa fallback WhatsApp com token HMAC vinculado ao pedido e telefone.
- ValidaÃ§Ã£o de token tolera a corrida entre o redirect e o worker do webhook consultando a Stripe em modo read-only para confirmar uma sessÃ£o paga do Payment Link.
- ConfiguraÃ§Ã£o local nÃ£o secreta: STRIPE_CHECKOUT_MODE=payment_link; CHECKOUT_ENABLED=false; STRIPE_WEBHOOK_WORKER_ENABLED=false; WHATSAPP_OUTBOX_WORKER_ENABLED=false. HMAC interno foi gerado localmente sem exposiÃ§Ã£o.
- HomologaÃ§Ã£o desta rodada: format, lint, 679 testes aprovados, 16 skipped, E2E 6/6, build e Prisma validate aprovados.
- PendÃªncias: inserir STRIPE_SECRET_KEY de teste pelo link seguro, obter STRIPE_WEBHOOK_SECRET com Stripe CLI, vincular Price Sandbox ao produto, ativar produto apÃ³s revisÃ£o, configurar URL HTTPS de hospedagem gratuita para a triagem e homologar workers/webhooks. Nenhum pagamento real, deploy, migration ou DB write executado.

## Security and worker-safety delta - 27/11/2026

- Added explicit opt-in startup gates for Meta lead-event delivery and WhatsApp delivery-status reconciliation. Both default to disabled; environment validation rejects malformed boolean values.
- Explicitly set WHATSAPP_INBOUND_WORKER_ENABLED=false, META_LEAD_EVENTS_WORKER_ENABLED=false and WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED=false in the local environment without changing or displaying credentials. Existing Stripe webhook and WhatsApp outbox worker flags remain false; checkout remains false.
- Added regression tests for disabled-by-default and explicitly enabled worker startup.
- Hardened inbound queue lease-heartbeat waiting and replaced unsafe Jest matcher assignments with typed call inspection so the complete ESLint gate passes.
- Updated docs/SECURITY_OPERATIONS.md with worker gates and unresolved Meta/WhatsApp concurrency risks.

### Validation after this delta

- npm run validate: Prettier passed; ESLint passed; 68 Jest suites passed and 4 optional suites skipped; 685 tests passed and 16 skipped; E2E 6/6 passed; NestJS build passed; Prisma schema validation passed.
- PostgreSQL integration suite was not executed in this pass because it applies migrations to its isolated test database; no database writes or migrations were authorized.
- No API restart, worker activation, checkout activation, external provider call, payment, real message, deployment, commit or push was performed.

### Updated planning estimate

- Engineering implementation: approximately 70% (maintains the latest project baseline; this pass added worker-safety hardening).
- Production/sales readiness: 25% (unchanged; still gated by catalog approval, Stripe/Meta Sandbox credentials and end-to-end homologation, legal readiness, public hosting, monitoring and release approval).
- These are planning estimates, not test coverage or production-readiness certificates.

## 29/11/2026 â€” AprovaÃ§Ã£o e ativaÃ§Ã£o local do Treino Essencial

- ConfirmaÃ§Ã£o do responsÃ¡vel: Treino Essencial aprovado para produÃ§Ã£o; escopo inicial permanece somente esse produto, R$ 27,90 pagamento Ãºnico BRL.
- Produto mudou de DRAFT para ACTIVE em transaÃ§Ã£o Serializable com AuditLog; os 16 protocolos/versÃµes/sÃ©ries jÃ¡ estavam elegÃ­veis e foram preservados.
- CatÃ¡logo preflight: 0 blockers, 0 warnings. Oferta publicada na base de conhecimento WhatsApp com limites e orientaÃ§Ã£o de nÃ£o inventar links.
- Stripe Live: os IDs de Product/Price cadastrados no banco nÃ£o foram encontrados em Live nem Test; nenhum produto Ruan existe na lista Live consultada. STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET nÃ£o estÃ£o no .env; o modelo IntegrationConfiguration ainda nÃ£o tem tabela no banco atual.
- CHECKOUT_ENABLED=false preservado. GET /api/v1/checkout/products 200; POST /api/v1/checkout/sessions 503 como esperado e zero pedidos Stripe criados. Workers Stripe/WhatsApp permanecem desligados.
- Bloqueios para abrir cobranÃ§a real: criar ou localizar Product/Price Live vÃ¡lidos, configurar credenciais Stripe via canal seguro, registrar webhook em URL HTTPS pÃºblica, validar worker e fluxo de confirmaÃ§Ã£o/entrega. Checar se o responsÃ¡vel recolhe impostos via Stripe Tax antes de criar Product/Price Live. Sem pagamento, mensagem externa ou deploy nesta etapa.
## Stripe Live catalog synchronization â€” 29/11/2026

- Created Stripe Live Product prod_ViYyS0gHxlENr5 and one-time BRL Price price_1Uh7rBJKSqr8gbEa3aGYemcF at R$ 27,90 for TREINO-ESSENCIAL.
- Local database Stripe references synchronized in a serializable transaction; audit log STRIPE_PRODUCT_PRICE_SYNCED created.
- Stripe Tax is not configured, per owner decision; no tax automation is enabled.
- Catalog preflight reports zero blockers/warnings. Targeted checkout and webhook tests: 74/74 passed.
- Production remains blocked by missing webhook signing secret, missing stable public HTTPS deployment/API, and pending runtime/permission end-to-end validation. Checkout remains disabled.


## ValidaÃ§Ã£o Local-First â€” 29/11/2026

- Diretriz do responsÃ¡vel: manter o Treinador Ruan Business local atÃ© comprovar viabilidade comercial. Sem deploy, Git remoto ou custo de infraestrutura pÃºblica.
- Landing page tratada em outra conversa; este workspace foca backend, CRM, Evolution API, IA, triagem e operaÃ§Ã£o.
- API local saudÃ¡vel (live/ready OK); Evolution API 2.3.8 com Atendente open e webhook MESSAGES_UPSERT ativo.
- CRM sem dados reais: leads/clientes/pedidos/triagens/conversas/filas/webhooks Stripe em zero no snapshot de inÃ­cio da validaÃ§Ã£o.
- Testes direcionados: 39 suÃ­tes / 380 testes aprovados. ValidaÃ§Ã£o completa: 71 suÃ­tes / 783 testes aprovados, 16 testes ignorados, E2E 6/6, Prettier, ESLint, build e Prisma validate aprovados.
- PostgreSQL integration suite: 4 suÃ­tes / 16 testes aprovados em treinador_ruan_test.
- Backup local do DB principal verificado antes das migraÃ§Ãµes; as trÃªs migraÃ§Ãµes pendentes foram aplicadas. Banco treinador_ruan agora estÃ¡ atualizado com 33/33 migraÃ§Ãµes.
- Preflight Essencial: 16 protocolos ativos, 16 versÃµes publicadas/aprovadas/atuais, 16 vÃ­nculos de sÃ©rie, 0 bloqueios/avisos.
- OpenAI permanece primÃ¡rio; Gemini/Groq/OpenRouter estÃ£o configurados, porÃ©m os fallbacks permanecem desabilitados sem aprovaÃ§Ã£o para compartilhamento externo de dados.
- Checkout, workers e mensagens reais permanecem desativados. A chave Stripe Live segue no .env; validar separaÃ§Ã£o segura antes de reiniciar a API em desenvolvimento.
