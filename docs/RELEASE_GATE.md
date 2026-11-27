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
