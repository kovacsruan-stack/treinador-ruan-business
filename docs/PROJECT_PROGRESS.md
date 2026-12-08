# Project Progress Ã¢â‚¬â€ Treinador Ruan Business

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

## Additional engineering block â€” 25/11/2026

- Added HTTP request correlation middleware. Every response receives `x-request-id`; a safe caller-provided ID is preserved and malformed IDs are replaced with UUIDs.
- Added structured completion logs with request ID, HTTP method, path without query string, status and duration. Request bodies, cookies, auth headers, IPs and personal data are intentionally excluded.
- Added `/api/v1/health/live`, independent of PostgreSQL, while preserving `/health/ready` as a dependency-aware probe.
- Added middleware unit tests, health-controller tests and E2E coverage for liveness, correlation header and checkout fail-closed behavior.
- Documented observability behavior and its limits; distributed rate limiting/WAF, tracing, metrics and alerts remain external/release blockers.

Latest validation for this block: lint passed; 40 unit suites passed, 321 tests passed, 2 skipped and 1 suite skipped; 5 E2E passed; Nest build passed. No external provider, payment, message or deployment was invoked.

- Checkout: added Stripe API idempotency key scoped to the persisted local order UUID, protecting Stripe SDK retries from creating duplicate checkout sessions for the same order attempt.

## Post-purchase onboarding block â€” 25/11/2026

- Added a customer success page that waits for local payment confirmation and only then displays the WhatsApp AI CTA.
- Added an API confirmation endpoint that independently retrieves the Stripe Checkout Session and checks the paid local order/session association.
- Added HMAC-SHA256 signed, 48-hour onboarding tokens bound to the paid order; the WhatsApp webhook validates the token and sender phone before forwarding the sanitized message to the AI.
- Returning buyers can reuse their existing customer record and phone; marketing opt-in is never enabled unless explicitly selected.
- Added configuration and operational documentation. No migration, payment, live WhatsApp send, deployment or provider-side change was performed.

The feature remains gated until `CHECKOUT_SUCCESS_URL`, `CHECKOUT_ACCESS_TOKEN_SECRET`, `WHATSAPP_PUBLIC_NUMBER`, Stripe and Meta credentials are configured and end-to-end homologated.

### Payment confirmation without WhatsApp configuration â€” 25/11/2026

- The confirmation API now distinguishes payment state from channel readiness through `channelStatus`.
- If Stripe and the local order confirm `PAID`, but the official WhatsApp number or HMAC token secret is absent/invalid, the API returns `PAID` + `NOT_CONFIGURED` without issuing a token or URL.
- The success page now confirms the payment immediately and clearly states that the channel is being configured; it does not show an invalid CTA or continue retrying a payment that is already paid.
- Checkout startup validation still blocks `CHECKOUT_ENABLED=true` until the official WhatsApp number and token secret are configured. This is a defensive failure path, not approval to sell without a delivery channel.
- Added unit coverage for missing number and missing token secret.

Latest validation on 25/11/2026: Prettier check and ESLint passed; 403 unit tests passed, 6 skipped; 5 E2E passed; NestJS build and Prisma validation passed. Isolated PostgreSQL integration: 6 tests passed on treinador_ruan_test with 23 migrations. The development database treinador_ruan has the two new CRM/AI migrations pending; no production migration was run. Browser JavaScript syntax passed. The local API process was stopped to regenerate Prisma Client and has not been restarted. No live provider calls, messages, payments, deployments or commits were performed.

## Checkout idempotency, AI reliability and governance â€” 25/11/2026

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

## Security hardening block â€” 25/11/2026

- Checkout request fingerprints use a domain-separated HMAC-SHA-256 key derived from the server-side checkout secret, reducing offline guessing risk if the database alone is exposed.
- WhatsApp inbound webhook rejects oversized text before CRM persistence and rejects malformed or duplicated purchase-access markers before forwarding content to the AI.
- AI instructions now explicitly treat customer history, links, documents and published knowledge as untrusted data; prompt-injection attempts cannot change identity, policies, safety boundaries or reveal secrets.
- Added regression tests for oversized inbound messages, malformed/duplicated access markers and prompt-injection guardrails.
- Targeted WhatsApp tests: 16 passed. Full Jest/E2E/build/Prisma validation and isolated PostgreSQL integration all passed.
- No live Meta/OpenAI/Stripe calls, payment, message delivery, deployment, production migration or Git commit was performed.

## Distributed checkout rate limiting â€” 25/11/2026

- Added a PostgreSQL-backed atomic per-IP/per-route counter using HMAC-SHA-256 bucket keys, expiry windows, cleanup and standard RateLimit/Retry-After headers.
- Checkout products, payment confirmation and checkout session creation now have separate limits; production fails closed if no server HMAC secret is configured.
- Added TRUST_PROXY_HOPS validation (0â€“5) and explicit Express trust-proxy configuration; default remains 0 so forwarded IP headers are not trusted implicitly.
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

## Commercial AI qualification and admin CRM â€” 25/11/2026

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

## Final verification and catalog preflight â€” 25/11/2026

- Re-ran the complete validation after parser hardening: 424 Jest unit tests passed, 6 skipped; 5 E2E passed; 51/53 unit suites passed, 2 skipped; Prettier, ESLint, NestJS build and Prisma validation passed.
- PostgreSQL integration database was backed up before applying migration 20261125060000_commercial_ai_qualification. Backup: backups/database/treinador_ruan_test_pre_ai_qualification_20261125.dump (89,556 bytes).
- The isolated database treinador_ruan_test now has all 24 migrations applied; PostgreSQL integration suite passed 6/6 tests.
- Read-only catalog preflight remains blocked: 35 blockers and 16 warnings. TREINO-ESSENCIAL is DRAFT with zero linked protocols/series; all 16 protocols are DRAFT and all 16 versions are DRAFT/APPROVED/NOT_CURRENT. CAS-001 split mismatch persists. No publication or database writes were performed by preflight.
- Local smoke: /api/v1/health/live, /api/v1/admin/ai/qualification and /admin.html all returned HTTP 200; listener PID 60788 on 127.0.0.1:3000.
- Engineering and production-readiness percentages remain the previously documented planning estimates (63.05% engineering, 21% production/sales readiness); this delta is not used to inflate those estimates without reweighting the full launch backlog.

## CRM concurrency and full qualification integration â€” 25/11/2026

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

## Latest inbound ordering and qualification parser hardening â€” 25/11/2026

- Added a stale-inbound guard before context loading and immediately before outbox enqueue. If a later customer message is already persisted, the older inbound is skipped; if a newer message arrives while the AI provider is generating, the stale response is discarded instead of queued.
- Conversation history now sorts by provider occurrence time, then database creation time, rather than webhook arrival time alone.
- Expanded qualification parser coverage for frequency expressed as "N dias por semana"; ambiguous "N dias livres" is not treated as weekly training frequency.
- Health signals (pain, injury, getting hurt) now override a previously captured non-health obstacle. Explicitly denied pain/injury is not automatically flagged; non-health obstacles use positive-match negation handling.
- Added regression coverage for stale inbound before generation, stale inbound during generation, converted lead preservation, CRM failure isolation, explicit health denial, health override, negated guidance obstacle and weekly frequency ambiguity.
- Latest targeted validation: 2 suites passed, 30 tests passed; ESLint and Prettier passed.
- Final npm run validate after all inbound guards succeeded in SentinelX job job_e7436d769bab; PostgreSQL integration suite rerun on treinador_ruan_test succeeded 10/10 in the same final code state.
- Ordering guarantee is improved but not strict FIFO: a new message can still arrive in the narrow interval after the final stale check and before outbox enqueue. A durable per-conversation queue/claim with sequence ordering remains a production-grade follow-up.

## Final validation after stale-inbound suppression â€” 25/11/2026

- Full npm run validate succeeded after all latest code changes (SentinelX job job_e7436d769bab): Prettier check, ESLint, 433 unit tests passed, 10 skipped, 51/54 unit suites passed, 3 skipped, 5/5 E2E, NestJS build and Prisma validation.
- PostgreSQL integration suite rerun against isolated treinador_ruan_test after the final inbound guards: 3/3 suites passed, 10/10 tests passed.
- Targeted WhatsApp/qualification tests: 30/30 passed.
- Local main database remains at 25 migrations and up to date. API smoke still HTTP 200 on PID 60788; no restart performed.
- Configuration check: CHECKOUT_ENABLED=false; Gemini/Groq/OpenRouter credentials absent; Meta and Stripe credentials absent; OpenAI and INTERNAL_API_KEY configured. No secret values were displayed or modified.
- Read-only Essential catalog preflight rerun: 35 blockers, 16 warnings; no publication and zero database writes.
- Engineering estimate remains 63.05%; production/sales readiness remains 21%. No percentage inflation from this engineering block.

## Durable inbound FIFO queue and final validation ï¿½ 25/11/2026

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

## WhatsApp queue operations dashboard ï¿½ 25/11/2026

- Added local-admin queue summary and bounded job listing endpoints: `GET /api/v1/admin/whatsapp/queue/summary` and `GET /api/v1/admin/whatsapp/queue/jobs?status=...` (maximum 100 records).
- Queue listing exposes operational metadata only: job status, attempts, timestamps, conversation/job identifiers and sanitized error details; it does not select message body or recipient phone. Error details redact bearer credentials, API key/token/secret/password values and phone-like strings.
- Added `PATCH /api/v1/admin/whatsapp/queue/jobs/:id/replay`. Only `DEAD` jobs can be replayed; attempts/lease/error/completion are reset, and the state change plus `WHATSAPP_INBOUND_JOB_REPLAYED` audit event occur in one serializable transaction. A replay is refused when a newer inbound message in the same conversation has already completed, preventing stale responses.
- Added admin UI queue counters, status filter, recent job table, error display and explicit replay confirmation. Rendering uses DOM `textContent`; no message contents are rendered. Existing local-only `AdminLocalAccessGuard` remains on the controller.
- Automatic reconciliation now only considers inbound messages persisted in the last 10 minutes, bounding the webhook persist-before-enqueue recovery window and avoiding a historical full-table sweep. Added regression coverage for this cutoff.
- Added tests for queue metrics/list bounds, error redaction, invalid status, DEAD-only replay, atomic audit, stale replay rejection and recent reconciliation cutoff.
- Validation status: full `npm run validate` rerun after final redaction change is pending; previous run passed Prettier, ESLint, 444 unit tests (11 skipped), 5 E2E, NestJS build and Prisma validation. PostgreSQL integration suite passed 3/3 suites, 11/11 tests on isolated `treinador_ruan_test` before the final redaction-only change.
- API process was not restarted in this block; the source/build is updated, but runtime smoke of the new admin endpoints remains pending. No DB migration was required.
- No `.env` or credential changes, external WhatsApp/Meta calls, payment, deployment, commit or push.

## Queue operations validation and runtime smoke ï¿½ 25/11/2026

- Final `npm run validate` passed after error redaction: Prettier, ESLint, 445 unit tests passed / 11 skipped (52 suites passed / 3 skipped), 5/5 E2E, NestJS build and Prisma validation.
- Final PostgreSQL integration rerun after all source changes passed: 3/3 suites, 11/11 tests on isolated `treinador_ruan_test`. The test URL was derived in process memory from the local `.env` connection and changed only its database path; `.env` was not modified.
- Restarted local API from rebuilt `dist/src/main.js` using process-level `HOST=127.0.0.1`; current API PID 37516, exactly one listener on `127.0.0.1:3000`. `.env` remains untouched.
- Runtime smoke returned HTTP 200 for `/api/v1/health/live`, `/api/v1/admin/whatsapp/queue/summary`, `/api/v1/admin/whatsapp/queue/jobs` and `/admin.html`. New queue routes were confirmed in Nest route mapping.
- The original restart script itself timed out after completing its four HTTP checks because PowerShell did not exit cleanly; independent listener/process inspection and a second curl-based smoke confirmed API PID 37516 is healthy and loopback-only.
- No schema migration required, no main/test data mutation beyond integration test fixtures, no external WhatsApp/Meta calls, payments, deployment, commit or push.

## WhatsApp queue health alerts ï¿½ 25/11/2026

- Added a background health monitor to `WhatsAppInboundQueueService`: evaluates at startup and every 60 seconds; timer is unref'd and cleaned up on module shutdown. A process-local guard prevents overlapping evaluations.
- Alert conditions: `queue.dead_jobs` (one or more DEAD jobs, CRITICAL); `queue.pending_backlog` (20 or more PENDING jobs, WARNING); `queue.pending_latency` (oldest pending message at least 5 minutes old, CRITICAL); `queue.processing_lease` (oldest PROCESSING lease at least 5 minutes old, CRITICAL).
- Alert lifecycle is append-only in `audit_logs`, using `WHATSAPP_QUEUE_ALERT_OPENED` and `WHATSAPP_QUEUE_ALERT_RESOLVED`; transitions are deduplicated by reading the latest event for each stable alert key. No new schema migration required.
- Added local-only `GET /api/v1/admin/whatsapp/queue/alerts`; it returns only latest active alert state for each key, bounded to 100 audit events. Admin UI renders alert severity, title, description and opening timestamp with DOM `textContent`. No external notifications or outbound WhatsApp messages are sent.
- Health monitor has a capability guard for minimal test/application contexts without the queue/audit models.
- Validation after final code: `npm run validate` passed ï¿½ Prettier, ESLint, 448 unit tests passed (11 skipped), 5 E2E passed, NestJS build and Prisma schema validation passed. PostgreSQL integration passed 3 suites / 11 tests on isolated `treinador_ruan_test`.
- API restart/runtime smoke for the new alert endpoint is in progress in SentinelX job `job_5ed0c750fc47`; inspect its result before further restart attempts. Expected current old API PID 37516 on loopback 127.0.0.1:3000 until restart job completes.
- No `.env` or credential changes, no migration, external WhatsApp/Meta calls, payments, deployment, commit or push.

## Queue alerts runtime verification ï¿½ 25/11/2026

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

- Painel administrativo local ganhou inbox com filtros por status e telefone, lista limitada a 100 conversas, prÃ©via da Ãºltima mensagem, histÃ³rico cronolÃ³gico limitado a 500 mensagens e identificaÃ§Ã£o de atendente.
- Endpoints protegidos por AdminLocalAccessGuard: GET /api/v1/admin/whatsapp/conversations, GET /:id/messages, POST /:id/takeover, POST /:id/resume e POST /:id/replies.
- Takeover e retomada usam o serviÃ§o de domÃ­nio existente e preservam auditoria. Retomada da IA Ã© bloqueada se o contato registrou opt-out.
- Respostas humanas usam a mesma outbox durÃ¡vel, com coluna origin AI/HUMAN e migration 20261125090000_whatsapp_human_outbox_origin. Worker revalida estado da conversa antes do envio: AI sÃ³ em BOT_ACTIVE; HUMAN sÃ³ em HUMAN_ACTIVE. Ambos exigem ausÃªncia de opt-out e janela de 24h aberta.
- A fila humana registra WHATSAPP_HUMAN_REPLY_QUEUED sem gravar o corpo da mensagem nos metadados de auditoria. O conteÃºdo continua na outbox para entrega. O painel nÃ£o chama diretamente a Meta; sÃ³ enfileira.
- Backup prÃ©-migration criado em backups/database/treinador_ruan_pre_human_inbox_20261125-163918.dump (104420 bytes). Migration aplicada no banco local principal; schema up to date com 27 migrations.
- Nenhuma mensagem real foi enviada durante a implementaÃ§Ã£o; nenhum deploy/commit/push.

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

## 25/11/2026 â€” Reconhecimento de alertas da fila WhatsApp

- Adicionado `POST /api/v1/admin/whatsapp/queue/alerts/:key/acknowledge`, protegido pelo `AdminLocalAccessGuard` do controlador.
- A API aceita somente `queue.dead_jobs`, `queue.pending_backlog`, `queue.pending_latency` e `queue.processing_lease`.
- O reconhecimento gera evento `WHATSAPP_QUEUE_ALERT_ACKNOWLEDGED` em `audit_logs`, com `actorId=local-admin`; chamadas repetidas sÃ£o idempotentes e alertas resolvidos/inexistentes sÃ£o rejeitados.
- Painel atualizado para permitir reconhecer alertas e indicar os jÃ¡ reconhecidos; renderizaÃ§Ã£o continua usando `textContent`.
- Testes especÃ­ficos: 32/32; validaÃ§Ã£o completa: 468 testes unitÃ¡rios aprovados, 11 ignorados, 5 E2E aprovados, ESLint, Prettier, build NestJS e validaÃ§Ã£o Prisma concluÃ­dos.
- Sem migration, sem alteraÃ§Ã£o de `.env`, sem login/senha, sem chamadas reais Meta/WhatsApp e sem deploy/commit/push.
- ObservaÃ§Ã£o tÃ©cnica: a deduplicaÃ§Ã£o do monitor continua local ao processo; antes de executar mÃºltiplas rÃ©plicas, implementar coordenaÃ§Ã£o distribuÃ­da/lock PostgreSQL para eventos de abertura/resoluÃ§Ã£o.

## Corre??o de lat?ncia da fila WhatsApp - 25/11/2026

- O monitor de lat?ncia agora considera somente jobs PENDING cujo nextAttemptAt j? venceu. Retentativas em backoff deixam de gerar falso alerta de mensagem atrasada enquanto aguardam o pr?ximo hor?rio permitido.
- Adicionado teste de regress?o para garantir o filtro nextAttemptAt <= now.
- Teste direcionado: 8/8 aprovados. Valida??o completa npm run validate: Prettier, ESLint, 469 testes unit?rios aprovados, 11 ignorados, 5 testes E2E aprovados, build NestJS e Prisma validate conclu?dos.
- Sem migration, sem altera??o do .env/credenciais, sem chamadas externas, sem envio de WhatsApp, sem deploy/commit/push.

## Atomicidade e idempotÃªncia das respostas humanas WhatsApp - 25/11/2026

- Respostas HUMAN agora usam transaÃ§Ã£o Prisma com isolamento Serializable.
- A criaÃ§Ã£o da mensagem na outbox e o evento WHATSAPP_HUMAN_REPLY_QUEUED sÃ£o confirmados ou revertidos juntos.
- Reenvios com a mesma chave idempotente e mesmo conteÃºdo retornam a mensagem existente sem duplicar auditoria.
- ReutilizaÃ§Ã£o da chave com destinatÃ¡rio, conversa, conteÃºdo ou origem divergente continua sendo rejeitada.
- Corrida por chave Ãºnica P2002 Ã© reconciliada consultando o registro jÃ¡ criado, sem inserir auditoria duplicada.
- Testes adicionados para criaÃ§Ã£o transacional e repetiÃ§Ã£o idempotente.
- ValidaÃ§Ã£o final: Prettier, ESLint, 470 testes unitÃ¡rios aprovados (11 skipped), 5 E2E aprovados, build NestJS e Prisma validate.
- Nenhuma migration, alteraÃ§Ã£o no .env, chamada externa, envio real, deploy, commit ou push.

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

## Lead scoring e distribuiÃ§Ã£o â€” macrobloco 5 â€” 26/11/2026

- Criada polÃ­tica de domÃ­nio versionada qualification-completeness-v1, baseada somente nos seis campos comerciais explÃ­citos jÃ¡ coletados pelo agente COMMERCIAL.
- Score transparente de completude (0â€“100), com filas HUMAN_REVIEW, READY e NURTURE; sinais de saÃºde/lesÃ£o sempre vÃ£o para revisÃ£o humana, sem bÃ´nus de score comercial.
- Leads CONVERTED permanecem fora da prospecÃ§Ã£o; origem, UTM e consentimento nÃ£o sÃ£o usados para inferir intenÃ§Ã£o de compra.
- API CRM administrativa enriquece a listagem com score, banda, fila, justificativa, campos faltantes e versÃ£o da polÃ­tica; inclui filtro validado de fila e ordenaÃ§Ã£o determinÃ­stica.
- Painel local exibe score/fila e permite filtrar as filas.
- Score Ã© derivado em leitura, sem migration ou gravaÃ§Ã£o no banco.
- NÃ£o foi criada atribuiÃ§Ã£o automÃ¡tica a atendentes: o modelo atual nÃ£o possui roster/capacidade de equipe aprovado.
- Testes direcionados: 3 suites, 40/40 aprovados. ValidaÃ§Ã£o global pendente apÃ³s concluir o macrobloco.
- Nenhum provedor externo, mensagem, cobranÃ§a, deploy, commit ou push foi acionado.

## Macrobloco 6 â€” Follow-up e consentimento (26/11/2026)

ImplementaÃ§Ã£o local preparada no SentinelX para treinador-ruan-business.

- PreferÃªncia explÃ­cita de canal no formulÃ¡rio pÃºblico; leads legados sem canal nÃ£o sÃ£o agendados automaticamente.
- Tarefa interna inicial apÃ³s 15 minutos, com idempotÃªncia, fila administrativa, reagendamento, conclusÃ£o e cancelamento.
- ConversÃ£o/perda do lead cancela tarefas pendentes em ambas as rotas de alteraÃ§Ã£o de status.
- HistÃ³rico append-only de consentimento para leads e clientes, separado por finalidade e canal, com snapshot do texto exibido quando disponÃ­vel.
- Consentimento geral sem canal nÃ£o libera mensagens especÃ­ficas; marketing por WhatsApp exige manifestaÃ§Ã£o explÃ­cita de canal.
- Checkout grava consentimentos transacionais e de marketing separadamente; caixas desmarcadas nÃ£o geram evento.
- Opt-out PARAR recebido no WhatsApp grava revogaÃ§Ã£o no ledger e mantÃ©m a auditoria existente.
- Nenhum follow-up dispara mensagens externas; o macrobloco adiciona tarefas internas para a equipe.
- Migration 20261126085200_lead_follow_up_consent preparada com backfill dos timestamps legados.

A migration foi aplicada somente ao banco isolado treinador_ruan_test; quatro suÃ­tes PostgreSQL passaram (16/16 testes). npm run validate tambÃ©m passou: 516 testes unitÃ¡rios, 5 testes E2E, Prettier, ESLint, build e validaÃ§Ã£o Prisma. O backfill no banco de teste nÃ£o encontrou timestamps legados. O banco principal nÃ£o recebeu migration e a API ativa nÃ£o foi reiniciada. AplicaÃ§Ã£o controlada no banco principal e restart em janela aprovada permanecem gates de produÃ§Ã£o. Detalhes: docs/FOLLOW_UP_AND_CONSENT.md.

## Macrobloco 7 â€” Agentes, ferramentas e permissÃµes (26/11/2026)

- Mantidos os quatro agentes e o roteamento determinÃ­stico existente: COMMERCIAL, SUPPORT, ONBOARDING e RETENTION.
- Criada allowlist tipada de ferramentas por papel; o backend decide as permissÃµes e nÃ£o aceita ferramentas definidas pelo prompt.
- Consultas de pedido e acesso passaram a ocorrer somente apÃ³s o roteamento e apenas para agentes autorizados.
- COMMERCIAL nÃ£o recebe resumo de pedido nem status de acesso; SUPPORT e ONBOARDING podem consultar ambos; RETENTION consulta somente resumo do pedido.
- Reduzido o contexto financeiro enviado ao modelo: removidos valor total e moeda; mantidos status, data de pagamento e itens para verificaÃ§Ã£o de suporte.
- QualificaÃ§Ã£o e sincronizaÃ§Ã£o CRM permanecem aÃ§Ãµes determinÃ­sticas do backend e exclusivas do agente COMMERCIAL.
- Nenhuma ferramenta de cobranÃ§a, reembolso, alteraÃ§Ã£o de pedido, liberaÃ§Ã£o de acesso ou envio direto de mensagens foi disponibilizada ao modelo.
- Function calling nativo implementado no gateway para OpenAI Responses e provedores compatíveis com Chat Completions, com loop limitado, timeout e execução exclusiva no backend.
- Testes direcionados: 45/45 aprovados. Validação global: 530 testes unitários aprovados, 16 ignorados; 5/5 E2E; integração PostgreSQL 16/16; Prettier, ESLint, build NestJS e Prisma validate aprovados.
- Nenhuma migration, alteraÃ§Ã£o de .env, chamada externa, envio de WhatsApp, deploy, commit ou push foi executado nesta etapa.
- Detalhes: docs/AGENT_TOOLS_AND_PERMISSIONS.md.

### Macrobloco 7 — Function calling nativo (26/11/2026)

- Criado executor de ferramentas read-only com contratos estritos e schemas sem parâmetros.
- Implementado ciclo de function calling no OpenAI Responses API e adaptador compatível com Chat Completions (Gemini, Groq e OpenRouter quando explicitamente habilitados).
- O backend envia apenas ferramentas autorizadas pelo agente e valida novamente a permissão antes da execução.
- IDs de clientes não são aceitos nos argumentos; o escopo é sempre derivado do cliente vinculado à conversa.
- Limites: 4 chamadas por resposta, 5 turnos, timeout de 25 segundos, argumentos até 1 KB e saídas até 6 KB.
- Ferramentas de escrita não foram expostas; qualificação e CRM permanecem determinísticos.
- Testes direcionados: 45/45 aprovados. Validação global e integração PostgreSQL aprovadas.
- Sem migrations, alteração de .env, envio de mensagens, deploy, commit ou push.

- Estado de release: implementação e validação concluídas no código-fonte; API ativa não foi reiniciada e o deploy permanece pendente de autorização/janela operacional.

## Macrobloco 8 — Observabilidade e fila de exceções (26/11/2026)

- Adicionado `correlationId` seguro com propagação em `x-correlation-id` e `x-request-id`; logs HTTP estruturados sem query string, headers ou payloads.
- Criado registry em memória com janela móvel de 5 minutos para volume, 4xx/5xx, taxa de erro, latência média e máxima.
- Criado `OperationsAlertsService` com avaliação periódica a cada 60 segundos, deduplicação por chave/contagem, auditoria de abertura, reconhecimento e resolução.
- Monitorados pedidos pagos sem jornada (>15 min), triagens sem atualização (>24 h), WhatsApp Outbox DEAD/FAILED e filas paradas, inbound DEAD/stale, Stripe webhook DEAD/stale/orphan, divergências de checkout (7 dias) e eventos Meta FAILED/stale.
- Webhooks órfãos são sinalizados por amostra limitada aos últimos 100 eventos de checkout concluídos em 30 dias; não é uma reconciliação completa com Stripe.
- Painel administrativo local exibe uptime/memória, HTTP, pedidos, triagens, filas, IA (30 dias), custo estimado, alertas e reconhecimento.
- Alertas ficam no `AuditLog`, sem novo modelo/migration. O canal autorizado implementado nesta etapa é o painel local loopback; nenhum e-mail, webhook ou WhatsApp externo é enviado.
- Runbooks criados em `docs/OPERATIONS_RUNBOOKS.md`, incluindo limites, correlação, reprocessamento seguro, SLOs propostos e gates de retenção/backup.
- Métricas HTTP são em memória e reiniciam com o processo; p95/p99 e monitor externo de disponibilidade não estão implementados.
- Retenção formal depende de revisão LGPD; backup periódico automatizado, restore periódico e RPO/RTO ainda não implementados.
- Sem alteração de schema ou migration, sem alteração de `.env`, sem chamadas a provedores, sem envio externo, sem deploy ou restart da API ativa.

### Macrobloco 8 — validação técnica (26/11/2026)

- [x] `npm run validate`: Prettier, ESLint, 539 testes unitários aprovados / 16 ignorados (61 suites passaram, 4 suites skipped), 5/5 E2E, NestJS build e Prisma validate.
- [x] `node --check public/assets/admin.js` aprovado.
- [x] Smoke somente leitura na API ativa: `/api/v1/health/live` HTTP 200 e `/api/v1/health/ready` HTTP 200 com PostgreSQL `ok`.
- [x] Listener preservado em `127.0.0.1:3000`, PID 59556; nenhum restart foi realizado.
- [x] Backup pré-alteração verificado: `C:\ProgramData\SentinelX\workspace\treinador-ruan-macro8-prechange-20261126-124718.zip`, 1.120 entradas, 20.927.305 bytes.
- [ ] Smoke dos endpoints novos do painel após restart controlado; o processo ativo ainda executa a versão anterior do código.
- [ ] Canal externo de alerta, SLO/retention aprovados e backup/restore periódico permanecem pendentes.

## 26/11/2026 — Macrobloco 9: prévia de publicação controlada

Implementado endpoint administrativo protegido POST /api/v1/admin/catalog/protocol-versions/publication-preview. A entrada exige allowlist explícita de UUIDs v4 (1–50, sem duplicidade). A prévia lê o produto TREINO-ESSENCIAL, versões, séries e protocolos legados; verifica status/revisão, URL MFIT, coerência dos metadados e mapeamento das sessões. Retorna bloqueios, IDs ausentes e vínculos ProductProtocol candidatos, sem efetivar alterações. Contrato informa READ_ONLY_DRY_RUN, publicationPerformed=false, databaseWrites=0 e readyForPublication apenas quando a seleção inteira passa. Testes focados: 10/10 aprovados; build NestJS aprovado. Nenhuma publicação, vínculo, migration, alteração .env, restart, deploy ou chamada externa foi executada.

Prévia executada contra o banco local em 26/11/2026 com os 16 IDs de versão existentes: 16 encontrados, 0 elegíveis, 16 bloqueados, 16 vínculos candidatos, 0 já vinculados; readyForPublication=false. Todos os 16 mapas de sessões ainda exigem homologação; CAS-001 também possui divergência entre metadados da série e protocolo legado. O resultado confirmou READ_ONLY_DRY_RUN, publicationPerformed=false e databaseWrites=0.

## Macrobloco 10 — homologação inicial do mapa CAS-001 (26/11/2026)

- Conferido o inventário do PDF 16 contra as cinco sessões do CAS-001.
- Corrigidos os grupos primários/secundários nas sessões A e E: CORE foi classificado como secundário por aparecer nos exercícios abdominais, sem constar nos títulos dessas sessões.
- As cinco sessões CAS-001 passaram para `reviewRequired: false`, com evidência PDF/página preservada.
- Os outros 15 mapas continuam com revisão obrigatória; não foram homologados neste lote.
- Detectado erro histórico na migration `20261123130000_protocol_classification`: CAS-001 foi persistido como ABC, apesar da fonte e classificação tipada indicarem ABCDE/5.
- Criada migration corretiva idempotente `20261126170000_fix_cas001_training_split` para alinhar `protocols` e `protocol_series`. **Não executada**.
- Validação: Prettier, ESLint, 543 testes unitários passaram (16 skipped), 5 E2E passaram, build NestJS e Prisma validate passaram.
- Nenhuma migration foi executada, nenhum dado de banco foi alterado, nenhuma publicação/vinculação foi realizada e a API ativa não foi reiniciada.
- A homologação do mapa não libera distribuição semanal: volume efetivo, intensidade, sobreposição, recuperação e frequência continuam sujeitos a validação separada.

## Macrobloco 10 — lote EMG/HPA 001–003 (26/11/2026)

- Homologados EMG-001, EMG-002, EMG-003, HPA-001, HPA-002 e HPA-003 após conferência dos títulos/exercícios nos PDFs 01 a 06 e do inventário MFIT.
- Corrigida classificação do CORE para secundário quando a fonte contém abdominais; corrigido título da sessão D do HPA-003 para “Ombro + Trapézio”.
- Mantida a classificação global FULL_BODY do EMG-003.
- Teste de domínio ampliado para validar os seis mapas homologados, manter HPA-004 a HPA-012 bloqueados e conferir evidência por sessão.
- Teste focado: 5/5 passaram. Validação completa pendente neste checkpoint.
- A taxonomia exercício-a-exercício segue pendente de revisão; homologação dos mapas não autoriza cálculos de volume, agenda automática, publicação ou ProductProtocol links.
- Nenhuma escrita de banco, migration, restart, deploy, envio externo ou alteração .env foi executada.

### Revalidação dry-run após homologação EMG/HPA (26/11/2026)

Executado localmente contra o banco com os 16 IDs de versão, usando o build atualizado:

- `mode=READ_ONLY_DRY_RUN`
- 6 elegíveis e 10 bloqueados
- 16 vínculos candidatos, 0 já vinculados
- `readyForPublication=false`
- `publicationPerformed=false`
- `databaseWrites=0`

Os seis protocolos homologados no lote EMG/HPA passaram a elegíveis. CAS-001 segue bloqueado exclusivamente por `PROTOCOL_METADATA_MISMATCH` (ABC persistido no banco versus ABCDE da fonte); os nove HPA restantes seguem bloqueados por revisão do mapa. Nenhuma publicação ou vínculo foi efetuado.

## Macrobloco 10 — lote HPA-004 a HPA-008 (26/11/2026)

- Conferidos os inventários de exercícios dos PDFs 07 a 11 e atualizados os mapas com evidência URL/página.
- Homologados HPA-004 (Anterior/Posterior), HPA-005 (Fullbody), HPA-006 (Superior/Inferior), HPA-007 (ABC) e HPA-008 (ABCD); todos com `reviewRequired: false`.
- CORE foi movido para secundário onde há trabalho abdominal; ombros/trapézio/glúteos foram classificados conforme presença e papel dos exercícios. HPA-006 não recebeu ombros como primário por ausência de exercício direto no inventário.
- Testes de domínio e lifecycle direcionados: 21/21 aprovados após atualizar o cenário negativo para HPA-009, que continua pendente.
- HPA-009 a HPA-012 permanecem bloqueados para homologação. A taxonomia exercício-a-exercício, volume, intensidade, sobreposição, recuperação e frequência seguem com revisão independente.
- Nenhuma migration, escrita de banco, publicação, ProductProtocol link, restart, deploy, envio externo, alteração de `.env`, commit ou push foi executado.
- Próxima etapa: revisar HPA-009 a HPA-012 em lotes menores e reexecutar dry-run somente após validação global.

## Macrobloco 10 — lote final HPA-009 a HPA-012 (26/11/2026)

- Conferidos os inventários dos PDFs 12 a 15 e homologados HPA-009 (ABCDE), HPA-010 (Anterior/Posterior), HPA-011 (Fullbody) e HPA-012 (Superior/Inferior).
- Corrigida a classificação do CORE para secundário nas sessões HPA-010 e HPA-012, mantendo os grupos musculares diretos e evidência URL/página.
- Todos os 16 mapas de sessão do catálogo agora possuem `reviewRequired: false`; testes de domínio/lifecycle direcionados passaram 21/21.
- A validação global anterior a este último lote passou (543 unitários, 16 skipped, 5 E2E, Prettier, ESLint, build e Prisma validate). Após este lote, validação global será reexecutada antes de atualizar o dry-run.
- A taxonomia exercício-a-exercício continua separadamente pendente. Não inferir volume, séries equivalentes, intensidade, recuperação, sobreposição nem frequência semanal a partir da aprovação do mapa.
- Nenhuma migration, escrita de banco, publicação, ProductProtocol link, restart, deploy, envio externo, alteração de `.env`, commit ou push foi executado.

### Validação final dos 16 mapas (26/11/2026)

- `npm run validate` aprovado após homologação de HPA-009 a HPA-012: Prettier, ESLint, 543 testes unitários aprovados / 16 ignorados, 5 E2E aprovados, build NestJS e Prisma validate.
- `npm run catalog:essential:preflight` executado em modo `READ_ONLY_DRY_RUN`: 16 protocolos encontrados; 35 blockers, 0 warnings, 0 info; `publicationPerformed=false`, `databaseWrites=0`.
- Não há mais bloqueios de homologação dos mapas no preflight. Permanecem bloqueios de status comercial/publicação: produto TREINO-ESSENCIAL em DRAFT e sem vínculos, 16 protocolos legados DRAFT/inativos e versões DRAFT; CAS-001 ainda diverge no banco (ABC) versus classificação/fonte (ABCDE).
- Health live/ready HTTP 200; API ativa preservada no PID 59556, sem restart. A validação não altera banco nem ativa o código novo no processo atual.
- Nenhuma migration, publicação, vínculo ProductProtocol, escrita de banco, restart, deploy, envio externo, alteração `.env`, commit ou push executado.

## Auditoria da taxonomia — primeira rodada (26/11/2026)

- Cruzado o inventário de 16 PDFs: 455 ocorrências e 122 nomes de exercícios distintos após normalização de acentos/caixa.
- Identificados 18 nomes sem correspondência na taxonomia inicial; adicionados com o nome-fonte exato. Cobertura nominal agora 122/122, sem nomes faltantes.
- Classificações continuam explicitamente propostas (`COACH_RULE_PROPOSAL`, `reviewRequired: true`); não foram aprovadas em nome do treinador.
- Três nomes com detalhes insuficientes (Remada Alta na Polia Baixa com Corda, Levantamento Terra e Remada Alta com Carga) permanecem sem grupos primários/secundários, evitando atribuição especulativa e contagem de volume.
- Criado `docs/EXERCISE_TAXONOMY_AUDIT.md` com método, lista das 18 entradas, regras e gates.
- Testes da taxonomia: 7/7 aprovados; verificação automatizada independente: 455 ocorrências, 122 nomes distintos, 122 nomes cobertos, 0 faltantes.
- Não foram calculados volume, séries equivalentes, intensidade, recuperação ou frequência. Nenhuma migration, escrita no banco, publicação, restart, deploy, envio externo, alteração `.env`, commit ou push executado.

### Validação global após primeira rodada da taxonomia (26/11/2026)

- `npm run validate` concluído com exit code 0: Prettier e ESLint aprovados; 545 testes unitários passaram, 16 ignorados; 5 E2E passaram; build NestJS e Prisma validate aprovados.
- Health live/ready HTTP 200; API continua no PID 59556, sem restart.
- A taxonomia permanece inteiramente pendente de aprovação do treinador (`reviewRequired: true`); a cobertura 122/122 é apenas cobertura nominal, não homologação biomecânica.
- Nenhuma escrita no banco, migration, publicação, ProductProtocol link, restart, deploy, envio externo, alteração `.env`, commit ou push executado.

## Auditoria da taxonomia — segunda rodada (26/11/2026)

- Revisadas as classificações existentes de exercícios compostos e padrões de puxada/remada, agachamento, hinge e movimentos unilaterais.
- Identificados pontos que exigem decisão técnica do treinador: participação secundária de posteriores em agachamentos/leg press/passadas; variação da participação dos posteriores no hip thrust; ênfase variável no pullover e na remada alta; amplitude ampla demais do grupo BACK.
- Confirmado que `MuscleGroup` usa grupos amplos e que não há consumidor de runtime da taxonomia identificado em `src` fora dos arquivos de domínio/teste.
- Nenhuma classificação foi alterada ou aprovada nesta rodada. Todas seguem `COACH_RULE_PROPOSAL` e `reviewRequired: true`; os três exercícios ambíguos continuam sem grupos.
- Registrada a análise e os encaminhamentos em `docs/EXERCISE_TAXONOMY_AUDIT.md`.
- Não calcular volume, séries equivalentes, intensidade, recuperação, sobreposição ou frequência. Nenhuma migration, escrita DB, publicação, restart, deploy, envio externo, alteração `.env`, commit ou push executado.

## Auditoria da taxonomia — terceira rodada (26/11/2026)

- Revisadas as classificações de isoladores, membros superiores, CORE, cardio, mobilidade, alongamento e condicionamento funcional.
- Classificações nominais de supinos, crucifixos, roscas, extensora/flexora, panturrilhas, encolhimentos e exercícios de CORE parecem coerentes como propostas, sem aprovação automática.
- Pontos pendentes: CHEST secundário na elevação frontal; participação variável de peitoral/ombros em mergulhos; nome insuficiente em tríceps na parede; grupos amplos no Face Pull/crucifixo inverso; categoria do abdominal escalador; tratamento separado da exposição funcional (corda naval, burpee e swing).
- Nenhuma classificação foi aprovada ou alterada. Todas seguem `reviewRequired: true`.
- Relatório detalhado atualizado em `docs/EXERCISE_TAXONOMY_AUDIT.md`.
- Não calcular volume ou séries equivalentes; nenhuma operação de banco, publicação, restart, deploy, alteração `.env`, commit ou push.

## Auditoria da taxonomia — matriz individual (26/11/2026)

- Extraídas diretamente do código 50 entradas com grupos secundários propostos ou sem grupo primário definido.
- Criada matriz individual em `docs/EXERCISE_TAXONOMY_AUDIT.md`, com nome-fonte, grupos primários/secundários propostos e decisão do treinador pendente.
- A matriz cobre empurrar, puxar, ombros, agachamentos, hinge, leg press, passadas, exercícios de quadril e os três nomes ambíguos.
- As 72 demais entradas são classificações de grupo primário único ou categorias não resistidas; continuam igualmente pendentes de aprovação formal.
- Nenhuma classificação foi aprovada ou alterada no código. Nenhum cálculo de volume foi liberado.
- Sem DB writes, migrations, publicação, ProductProtocol links, restart, deploy, envio externo, alteração `.env`, commit ou push.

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

- Os 16 links fornecidos foram baixados com sucesso e o texto das fichas foi extraído.
- Encontradas evidências nominais específicas: Remada Alta na Polia Baixa com Corda (PDF 11), Remada Alta na Polia Baixa com Barra Reta (PDF 12), Remada Alta com Carga (PDF 16) e Levantamento Terra (PDF 12).
- Os pegadores corda e barra reta estão confirmados pelos nomes das fichas, mas a extração não trouxe figuras/imagens e não permitiu validar visualmente a trajetória.
- Remada Alta com Carga continua sem implemento definido. Levantamento Terra continua sem variante definida.
- Mantidas as propostas como hipóteses, sem aprovação automática, sem alteração do código e com reviewRequired: true.
- Sem alteração de banco, migration, publicação, ProductProtocol link, restart, deploy, envio externo, alteração .env, commit ou push; nenhum cálculo de volume foi liberado.

## Aprovação explícita — duas variantes de remada alta (26/11/2026)

- O treinador aprovou expressamente as classificações de `Remada Alta na Polia Baixa com Corda` e `Remada Alta na Polia Baixa com Barra Reta`.
- Ambas registradas com primários `SHOULDERS` (ênfase no deltoide lateral) e `TRAPEZIUS` (ênfase no trapézio superior), secundário `BICEPS`, `classificationBasis: COACH_APPROVED` e `reviewRequired: false`.
- O enum `MuscleGroup` não distingue cabeças do deltoide; o deltoide anterior não foi duplicado como secundário porque seria o mesmo grupo amplo `SHOULDERS`.
- Teste específico adicionado para garantir os grupos e o estado de aprovação das duas entradas.
- `Remada Alta com Carga` e `Levantamento Terra` continuam pendentes e sem grupos atribuídos. Nenhuma regra de volume foi criada ou liberada.
- Esta aprovação não altera mapas de sessão, banco, publicação, ProductProtocol links ou operação da API.

### Continuidade P0 — 26/11/2026

- Confirmada e aplicada a divisão `ABCDE` do CAS-001 em `Protocol` e `ProtocolSeries`; estados de publicação preservados.
- Auditoria dos 16 PDFs: 455 ocorrências, 45 sessões, 122 nomes distintos; cobertura da taxonomia 122/122, com 120 classificações ainda pendentes de aprovação explícita do treinador.
- Identificados dados que não podem ser inferidos: uma ocorrência de panturrilha sem série/repetição legível e carga `0 kg`; 66 registros com intervalo de 10 s identificados como combinados.
- Identificada divergência de objetivo/nome no EMG-003 (fonte/matriz Emagrecimento vs. registros de protocolo/versionamento Condicionamento). Mantida sem alteração até decisão profissional.
- Criado `docs/CONTINUITY_STATE.md` como referência canônica de retomada, decisões, estado do banco, testes, restrições e próximos passos.
- Produto permanece DRAFT; checkout e publicação continuam bloqueados.

## Atualização 26/11/2026 ? decisão EMG-003

Decisão confirmada: Condicionamento Físico como objetivo principal e Emagrecimento como secundário; Iniciante/Fullbody mantidos. Nomes de Protocol, ProtocolSeries e ProtocolVersion alinhados para `Condicionamento Físico e Emagrecimento - Iniciante - Fullbody 1`; descrição do protocolo/versão registra a hierarquia. `objective=CONDITIONING` e `trackKey=WEIGHT_LOSS_BEGINNER` preservados. Sem alteração de status, publicação, produto, checkout, MFIT ou conteúdo de treino.

## Atualização 26/11/2026 ? aprovação da taxonomia

O treinador aprovou explicitamente as 120 classifica??es que aguardavam revis?o. As 122 entradas da taxonomia agora est?o COACH_APPROVED e reviewRequired=false. As duas classifica??es anteriormente aprovadas foram preservadas. Levantamento Terra e Remada Alta com Carga continuam sem grupos musculares por falta de detalhe na fonte; s?ries/repeti??es da panturrilha no PDF 01 continuam ileg?veis. Escopo limitado ? taxonomia: n?o libera c?lculo de volume, agenda autom?tica, publica??o ou checkout. Testes direcionados: 7 su?tes/60 testes aprovados. Nenhuma escrita no banco.

## Decisao — campo de carga da panturrilha EMG-001 (26/11/2026)

O treinador determinou desconsiderar a carga registrada como   kg em Panturrilha no Leg Press Horizontal, PDF 01 / EMG-001. Esse valor nao deve ser tratado como carga prescrita nem utilizado em calculos. A pendencia de series/repeticoes ilegiveis permanece; nao preencher por inferencia.

## Regra técnica v1 — cálculo descritivo de volume muscular (26/11/2026)

Foi criada `docs/MUSCLE_VOLUME_POLICY.md` e implementada a função pura `calculatePrescribedMuscleVolume` em `src/modules/catalog/domain/muscle-volume.policy.ts`, com testes dedicados. A regra conta séries prescritas separando `directSets` (grupos primários) e `indirectSets` (grupos secundários), sem coeficiente fracionário automático. Grupos múltiplos aprovados recebem a contagem integral por músculo; os totais não são aditivos entre músculos. CARDIO/FUNCTIONAL/MOBILITY/STRETCHING são excluídos do volume resistido. Exercícios combinados permanecem linhas separadas.

O cálculo bloqueia o resultado inteiro quando séries estão ausentes/ilegíveis/invalidas, a classificação não está aprovada, o mapeamento muscular está vazio ou contém FULL_BODY/duplicidade/sobreposição. O campo 0 kg da panturrilha EMG-001 permanece desconsiderado por decisão do treinador; a falta de séries continua bloqueando o cálculo. Esta é uma métrica descritiva de séries prescritas, não de séries efetivas, hipertrofia, intensidade ou dose ótima. Não foi conectada a geração de agenda, prescrição, triagem, banco ou publicação.

Validação: 2 suítes/16 testes direcionados passaram e `npm run build` passou. A regra não altera o estado DRAFT de protocolos/produto nem os gates de checkout.

## Auditoria de dose e recuperação por sessão (27/11/2026)

Criado `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md` com cruzamento documental de HPA-002, HPA-003, HPA-008 e HPA-009. Foram identificadas exposições explícitas de CORE, trapézio, tríceps, quadríceps, glúteos e ombros nas transições que já estavam marcadas para revisão. Isometrias anotadas como “3 repetições; 40 s” não foram convertidas em séries. A sessão funcional E do HPA-009 continua com cálculo completo bloqueado porque Levantamento Terra tem séries legíveis, mas não possui grupos musculares aprovados. Todos os quatro protocolos permanecem `REVIEW_REQUIRED`, sem agenda; nenhum intervalo ou recuperação foi inferido. Próxima etapa: estender o cruzamento da dose CORE aos demais protocolos não-Fullbody. Nenhuma escrita DB ou ação de publicação/ativação.

### Extensão da auditoria CORE aos demais protocolos (27/11/2026)

A contagem documental CORE direta/indireta foi estendida para EMG-001, EMG-002, HPA-001, HPA-004, HPA-006, HPA-007, HPA-010, HPA-012 e CAS-001, com resultados por sessão em `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md`. CAS-001 não possui séries CORE contáveis porque a fonte descreve repetições associadas a duração; EMG-001 e HPA-012 têm séries de panturrilha ausentes/ilegíveis que bloqueiam o cálculo completo dessas sessões. Isometrias com “repetições + segundos” não foram convertidas em séries. Nenhuma liberação automática ou intervalo de recuperação foi inferido.

## Reconciliação completa do inventário e dose CORE por sessão (26/11/2026)

O inventário foi reconciliado programaticamente com a taxonomia: 16 protocolos, 45 sessões, 455 ocorrências e 122 nomes distintos, todos classificados como `COACH_APPROVED`. O JSON agora reflete essa aprovação sem preencher prescrições ausentes ou grupos musculares ambíguos. O relatório `docs/PROTOCOL_RECOVERY_DOSE_AUDIT.md` contém contagem CORE direta/indireta por todas as 45 sessões e bloqueios de completude. Retificações importantes: HPA-002 D=3 diretas+3 indiretas, HPA-003 B=3+3 e HPA-008 D=3+12; HPA-009 E=12+12, mas levantamento terra mantém grupos vazios. Foi adicionado teste de integridade do inventário à taxonomia. Nenhum intervalo de recuperação ou agenda automática foi aprovado; sem mutações DB ou publicação.
27/11/2026: interpreta��o confirmada de s�ries temporizadas registrada no invent�rio. Totais CORE anteriores afetados aguardam rec�lculo por sess�o. Nenhuma altera��o de DB, publica��o, agenda, ativa��o ou classifica��o anat�mica.

## WhatsApp AI - deterministic health-review handoff (2026-11-27)

- `src/modules/whatsapp-access/application/whatsapp-ai.service.ts` now persists `qualificationStage=REVIEW_REQUIRED`, `status=HUMAN_PENDING`, and `automationEnabled=false` when commercial qualification detects `HEALTH_REVIEW_REQUIRED`.
- Processing returns before prompt construction or provider invocation. No automated reply is generated or queued, including when the initial message classifier labeled the inbound message `GENERAL`.
- New leads remain `NEW`; existing lead statuses are not downgraded.
- Regression coverage in `whatsapp-ai.service.spec.ts` verifies the handoff and absence of provider/outbox calls.
- Validation: 63 suites passed, 4 skipped; 562 tests passed, 16 skipped. Global ESLint, targeted Prettier check, and production build passed.
- No direct database writes, migrations, deployment, restart, outbound message, commercial activation, or Git operation.

## Atualização consolidada — 27/11/2026

Esta seção é a referência operacional mais recente e prevalece sobre os estados antigos deste histórico quando houver divergência.

### Percentuais atuais

- **Implementação de engenharia: 68%** — estimativa ponderada do escopo de lançamento, incluindo módulos locais, testes e documentação.
- **Prontidão para venda/produção: 25%** — continua menor porque faltam homologação externa, credenciais de produção, revisão legal, operação e liberação formal.
- Percentuais são estimativas de planejamento, não métricas de cobertura automatizada.

### Estado real dos principais blocos

- **Catálogo:** 16 protocolos legados ACTIVE/APPROVED; 16 versões PUBLISHED/APPROVED/CURRENT e 16 associações de séries verificadas. O produto TREINO-ESSENCIAL permanece DRAFT intencionalmente. Preflight read-only: zero warnings e um blocker intencional ESSENTIAL_PRODUCT_NOT_ACTIVE.
- **Checkout/Stripe:** idempotência, sessão, confirmação autenticada, token HMAC de triagem e webhook durável implementados. Stripe Sandbox CLI autorizada em modo test e Product/Price de homologação criados; ainda não vinculados ao DB de teste e sem webhook/session/pagamento de teste executados. Checkout segue false.
- **Triagem:** formulário público pós-pagamento, token HMAC de 48h, rate limit, validação de pedido PAID, matcher determinístico e atribuição/acesso/Journey transacionais implementados. Falta validar jornada ponta a ponta com Stripe Sandbox e entrega.
- **WhatsApp:** webhook Meta, classificação, fila inbound, roteador de agentes, qualificação determinística, CRM, gateway IA, outbox, envio Graph API, retries, dead-letter e callbacks implementados no código. Meta externa não homologada; workers de envio permanecem disabled por padrão.
- **IA e privacidade:** provider gateway com fallback condicionado a flags, ferramentas com allowlist, ledger de custo, bounded context, handoff de saúde e exclusão de mensagens classificadas como saúde do histórico enviado ao modelo. Falta terminar continuidade comercial sanitizada para conversas que passaram por revisão humana, sem encaminhar conteúdo clínico ao provider.
- **Operação:** health/readiness, correlação de requisições, painel/alertas, workers com leases e shutdown gracioso, documentação de incidentes e segurança. WAF, rate limiting de borda, monitoramento externo, RPO/RTO aprovados e tarefa agendada de produção pendentes.
- **Legal/privacidade:** inventário e rascunhos internos; revisão jurídica, bases legais, retenção, contratos com operadores e documentos públicos pendentes.

### Melhorias desta rodada

- Worker inbound agora interrompe timers e aguarda processamento e monitoramento ativos antes de o Nest encerrar conexões.
- Retry inbound recebe jitter limitado; erros inbound/outbound removem tokens, credenciais, e-mails e telefones antes de persistência.
- Helmet foi movido antes dos arquivos estáticos, protegendo também HTML, JS e CSS.
- Página pós-checkout valida o shape das respostas JSON e aceita links apenas de HTTPS wa.me com caminho numérico.
- Callbacks de status Meta com timestamp mais de cinco minutos no futuro são descartados.
- Documentação de segurança e WhatsApp consolidada com as novas regras.

### Validação completa mais recente

npm run validate — exit code 0, 69,52 segundos:

- Prettier: aprovado.
- ESLint: aprovado.
- Jest: 67 suítes aprovadas, 4 ignoradas; 636 testes aprovados, 16 ignorados (652 total).
- E2E: 6/6 aprovados, incluindo cabeçalhos Helmet em páginas estáticas do checkout.
- Build NestJS: aprovado.
- Prisma validate: aprovado.
- node --check public/assets/checkout-success.js: aprovado.
- git diff --check: aprovado.

### Segurança e limites preservados

- Branch main, HEAD e0c9608a394a; alterações locais ainda não commitadas.
- Nenhum commit, push, deploy, reinício da API ou migration executada nesta rodada.
- Nenhuma gravação de banco, pagamento de teste, webhook endpoint, sessão Stripe, mensagem Meta ou chamada MFIT real foi executada.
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

## Hardening de isolamento de contexto clínico — 27/11/2026

- O processamento do inbound valida sinais de saúde no corpo da mensagem independentemente da intenção persistida. Mensagens com pedido humano combinado a conteúdo de saúde são bloqueadas antes de qualquer chamada ao provedor; sinais não classificados são tratados deterministicamente pelo backend e encaminhados para revisão humana.
- O histórico enviado à IA remove conteúdo com sinais de saúde mesmo quando o classificador anterior atribuiu outra intenção.
- O contexto de qualificação comercial enviado ao prompt agora usa allowlist estrita de campos e enums. Marcadores de revisão de saúde e campos livres/desconhecidos são omitidos.
- Testes de regressão cobrem intenção mista, filtragem de histórico e retomada comercial com dados exclusivamente allowlisted.
- Implementação de engenharia estimada atualizada para **70%**; prontidão para venda/produção permanece em **25%**, pois homologação externa, credenciais e operação continuam bloqueadores.

## 27/11/2026 — Stripe Payment Links sem domínio próprio

- Implementado modo STRIPE_CHECKOUT_MODE=payment_link, preservando o modo Checkout Session existente.
- Cada pedido cria um Payment Link exclusivo com idempotência Stripe, metadata de pedido/cliente/produto e limite de uma sessão concluída.
- A confirmação é processada exclusivamente por webhook assinado. O pedido passa a PAID somente após validação do Payment Link associado, valor e moeda; a Journey PENDING é criada na mesma transação.
- Sessões expiradas ou falhas de um Payment Link mantêm o pedido pendente para permitir nova tentativa.
- Após pagamento, a Stripe pode redirecionar para a página pública de confirmação/triagem usando CHECKOUT_PUBLIC_URL e o placeholder CHECKOUT_SESSION_ID. Sem URL pública, usa fallback WhatsApp com token HMAC vinculado ao pedido e telefone.
- Validação de token tolera a corrida entre o redirect e o worker do webhook consultando a Stripe em modo read-only para confirmar uma sessão paga do Payment Link.
- Configuração local não secreta: STRIPE_CHECKOUT_MODE=payment_link; CHECKOUT_ENABLED=false; STRIPE_WEBHOOK_WORKER_ENABLED=false; WHATSAPP_OUTBOX_WORKER_ENABLED=false. HMAC interno foi gerado localmente sem exposição.
- Homologação desta rodada: format, lint, 679 testes aprovados, 16 skipped, E2E 6/6, build e Prisma validate aprovados.
- Pendências: inserir STRIPE_SECRET_KEY de teste pelo link seguro, obter STRIPE_WEBHOOK_SECRET com Stripe CLI, vincular Price Sandbox ao produto, ativar produto após revisão, configurar URL HTTPS de hospedagem gratuita para a triagem e homologar workers/webhooks. Nenhum pagamento real, deploy, migration ou DB write executado.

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

## 29/11/2026 — Aprovação e ativação local do Treino Essencial

- Confirmação do responsável: Treino Essencial aprovado para produção; escopo inicial permanece somente esse produto, R$ 27,90 pagamento único BRL.
- Produto mudou de DRAFT para ACTIVE em transação Serializable com AuditLog; os 16 protocolos/versões/séries já estavam elegíveis e foram preservados.
- Catálogo preflight: 0 blockers, 0 warnings. Oferta publicada na base de conhecimento WhatsApp com limites e orientação de não inventar links.
- Stripe Live: os IDs de Product/Price cadastrados no banco não foram encontrados em Live nem Test; nenhum produto Ruan existe na lista Live consultada. STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET não estão no .env; o modelo IntegrationConfiguration ainda não tem tabela no banco atual.
- CHECKOUT_ENABLED=false preservado. GET /api/v1/checkout/products 200; POST /api/v1/checkout/sessions 503 como esperado e zero pedidos Stripe criados. Workers Stripe/WhatsApp permanecem desligados.
- Bloqueios para abrir cobrança real: criar ou localizar Product/Price Live válidos, configurar credenciais Stripe via canal seguro, registrar webhook em URL HTTPS pública, validar worker e fluxo de confirmação/entrega. Checar se o responsável recolhe impostos via Stripe Tax antes de criar Product/Price Live. Sem pagamento, mensagem externa ou deploy nesta etapa.
## Stripe Live catalog synchronization — 29/11/2026

- Created Stripe Live Product prod_ViYyS0gHxlENr5 and one-time BRL Price price_1Uh7rBJKSqr8gbEa3aGYemcF at R$ 27,90 for TREINO-ESSENCIAL.
- Local database Stripe references synchronized in a serializable transaction; audit log STRIPE_PRODUCT_PRICE_SYNCED created.
- Stripe Tax is not configured, per owner decision; no tax automation is enabled.
- Catalog preflight reports zero blockers/warnings. Targeted checkout and webhook tests: 74/74 passed.
- Production remains blocked by missing webhook signing secret, missing stable public HTTPS deployment/API, and pending runtime/permission end-to-end validation. Checkout remains disabled.


## Validação Local-First — 29/11/2026

- Diretriz do responsável: manter o Treinador Ruan Business local até comprovar viabilidade comercial. Sem deploy, Git remoto ou custo de infraestrutura pública.
- Landing page tratada em outra conversa; este workspace foca backend, CRM, Evolution API, IA, triagem e operação.
- API local saudável (live/ready OK); Evolution API 2.3.8 com Atendente open e webhook MESSAGES_UPSERT ativo.
- CRM sem dados reais: leads/clientes/pedidos/triagens/conversas/filas/webhooks Stripe em zero no snapshot de início da validação.
- Testes direcionados: 39 suítes / 380 testes aprovados. Validação completa: 71 suítes / 783 testes aprovados, 16 testes ignorados, E2E 6/6, Prettier, ESLint, build e Prisma validate aprovados.
- PostgreSQL integration suite: 4 suítes / 16 testes aprovados em treinador_ruan_test.
- Backup local do DB principal verificado antes das migrações; as três migrações pendentes foram aplicadas. Banco treinador_ruan agora está atualizado com 33/33 migrações.
- Preflight Essencial: 16 protocolos ativos, 16 versões publicadas/aprovadas/atuais, 16 vínculos de série, 0 bloqueios/avisos.
- OpenAI permanece primário; Gemini/Groq/OpenRouter estão configurados, porém os fallbacks permanecem desabilitados sem aprovação para compartilhamento externo de dados.
- Checkout, workers e mensagens reais permanecem desativados. A chave Stripe Live segue no .env; validar separação segura antes de reiniciar a API em desenvolvimento.
