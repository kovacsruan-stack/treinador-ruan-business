# Supabase schema and migration audit

**Audit date:** 30/11/2026
**Project:** treinador-ruan-business-db (txvgnjsmzdpmzlxvuwfj)
**Method:** read-only inspection of the remote migration ledger, public table metadata, RLS flags, grants and Supabase advisors. No remote DDL, DML, migration, policy or privilege changes were executed.

## Executive result
- Local Prisma migration directories: **34**.
- Remote Supabase migration ledger: **34**.
- Migration names: **34/34 exact matches**; no local-only or remote-only migration name was detected.
- Local Prisma models: **33**.
- Remote public tables: **33**.
- Table names: **33/33 exact matches**.
- Remote tables with RLS enabled: **33/33**; without RLS: **0**.
- Security, performance and health advisor checks completed; no warning-or-higher findings were returned.

The earlier uncertainty about pending local migrations is resolved at the migration-name and table-name level. This is not a byte-for-byte schema equivalence proof: column definitions, defaults, indexes, constraints, enum values, triggers and functions still need a structured diff before any production migration is considered.

## Security findings
### RLS is enabled, but there are no policies
The remote catalog reports **33 RLS-enabled tables and 0 policies**. Supabase's info-level advisor flags all 33 tables for this condition.

The same read-only catalog query found anon and authenticated grants on all 33 public tables for SELECT, INSERT, UPDATE and DELETE. With RLS enabled and no applicable policies, those roles are currently subject to default-deny row access. However, the broad grants are unnecessary for the current server-side-only access model and increase the chance of accidental exposure if policies are added later.

**Recommended remediation before exposing the Data API:** revoke table and sequence privileges from anon and authenticated unless a documented client-side use case requires them; keep privileged database access on the server using a secret connection credential; if direct client access is later required, design least-privilege grants and per-table ownership/consent policies first. Do not add blanket auth.uid() policies to all tables.

No grants or policies were changed during this audit.

## Performance findings
Supabase's info-level advisor identified **6 foreign keys without covering indexes**:
1. customer_protocol_access.product_id
2. customer_protocol_access.protocol_version_id
3. essential_triage_submissions.selected_protocol_id
4. order_items.product_id
5. product_protocol_access.series_id
6. whatsapp_outbox.conversation_id

These are candidates for reviewed indexes, not automatic changes. The remote tables currently report no application rows, so index usage statistics are not representative of production load. Before adding indexes, inspect existing composite indexes and query plans to avoid redundant indexes and unnecessary write overhead.

The advisor also reported 51 unused indexes. This is expected on an empty or recently provisioned database and is not a reason to drop them.

## Current decision
- Keep the project local-first, as recorded in docs/RELEASE_GATE.md.
- Do not run prisma migrate deploy, db push, or remote DDL as part of this audit.
- Do not enable checkout, outbound WhatsApp, Meta events or public API access as a side effect of this work.
- Before a future public launch, complete a full schema diff, review the RLS/grant model, benchmark the six foreign-key index candidates, verify a restorable backup, and execute a controlled release window.

## Verification record
| Check | Result |
|---|---|
| Local Prisma migration count | 34 |
| Remote migration count | 34 |
| Migration name parity | 34/34 |
| Local Prisma model count | 33 |
| Remote public table count | 33 |
| Table name parity | 33/33 |
| Remote RLS enabled | 33/33 |
| Remote RLS policies | 0 |
| Public views / routines | 0 / 0 |
| Warning-or-higher advisor findings | 0 |
| Info-level FK index findings | 6 |
| Remote schema writes | None |
### Proposed least-privilege SQL (review only; not executed)

If the owner confirms that browser clients must not access application tables directly, a DBA can review this transaction in a controlled maintenance window:

```sql
begin;
revoke all privileges on all tables in schema public from anon, authenticated;
revoke all privileges on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
commit;
```

Before running it, verify that the application uses a server-side database role and that no supported client flow relies on the Supabase Data API. This does not remove RLS or create policies; it removes the unnecessary SQL grants. Keep service-role/server credentials out of browsers and client bundles. The command is intentionally documentation-only and has not been applied.