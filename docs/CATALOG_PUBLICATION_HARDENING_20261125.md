# Catalog publication hardening — 25/11/2026

## Scope

P0.1 — Catalog, protocol matrix and controlled publication. This change is a safety improvement only; it does not approve or publish any protocol.

## Change

`ProtocolVersioningService.publishVersion` now validates the linked legacy protocol session map through `hasCompleteProtocolSessionMapping` before any publication side effect. Publication is rejected unless:

- The map exists and its session count matches the technical classification.
- Every session has primary muscle-group coverage.
- No session remains marked `reviewRequired`.

The guard runs before changing the current version, publishing the draft, activating the legacy protocol, migrating Club assignments or writing the publication audit event.

## Regression coverage

The lifecycle test verifies that an otherwise approved Full Body legacy protocol is not published while its session mapping still requires coach approval. The test also verifies that no version update, legacy activation or audit write occurs.

## Validation

- Targeted Jest: 19 passed.
- Full Jest: 476 passed, 11 skipped.
- E2E: 5 passed.
- Prettier check: passed.
- ESLint: passed.
- NestJS build: passed.
- Prisma validation: passed.
- Full `npm run validate`: exit code 0.

## Catalog state after validation

Read-only preflight: 35 blockers and 16 warnings. TREINO-ESSENCIAL remains DRAFT with zero linked series; all 16 protocol versions remain DRAFT / APPROVED / NOT_CURRENT. No publication or database write was performed.

## Operational safety

- Checkout remains disabled.
- No external Meta/WhatsApp calls or messages were made.
- No payments, migrations, deployment, commit or push were performed.
- `.env` was not changed; SHA-256 remained `33900235B1759B10F6143A86E1C0CD0CD8A558CE72BD74C26A41A3AAB4C1C974`.
- Local API remains bound exclusively to `127.0.0.1:3000`; liveness returned HTTP 200.

## Remaining P0.1 decisions

Coach approval is still required for the session maps, weekly frequency rules, Full Body recovery/repetition, and any unresolved protocol classification. The guard deliberately keeps publication blocked until those facts are approved; it does not infer them from ABC/ABCD/ABCDE labels or PDF session counts.
