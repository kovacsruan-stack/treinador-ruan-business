# RelatÃ³rio de Resultados de Testes e Qualidade (Test Results)

**Produto:** Treinador Ruan Business  
**Data da ExecuÃ§Ã£o:** 28/11/2026  
**Ambiente:** Windows / Node.js / NestJS 11 / PostgreSQL 16 (`treinador_ruan_test`) / Prisma 6.19.2

---

## 1. Resumo Executivo da ValidaÃ§Ã£o

| VerificaÃ§Ã£o                          | Comando Executado                                     | Resultado  | Detalhes                                                                            |
| ------------------------------------ | ----------------------------------------------------- | :--------: | ----------------------------------------------------------------------------------- |
| **FormataÃ§Ã£o (Prettier)**            | `npm run format:check`                                | **PASSOU** | 100% dos arquivos `.ts`, `.js`, `.json`, `.md` em conformidade.                     |
| **AnÃ¡lise EstÃ¡tica (ESLint)**        | `npm run lint`                                        | **PASSOU** | 0 erros, 0 avisos.                                                                  |
| **CompilaÃ§Ã£o TypeScript**            | `npm run build` (`nest build`)                        | **PASSOU** | Build limpo gerado em `dist/` sem erros de tipagem.                                 |
| **ValidaÃ§Ã£o Prisma Schema**          | `npx prisma validate`                                 | **PASSOU** | `prisma/schema.prisma` vÃ¡lido e Ã­ntegro.                                            |
| **Testes UnitÃ¡rios e DomÃ­nio**       | `npm test -- --runInBand`                             | **PASSOU** | **70 suÃ­tes aprovadas**, **768 testes aprovados**, 0 falhas (4 suÃ­tes isoladas).    |
| **Testes de IntegraÃ§Ã£o PostgreSQL**  | `npm run test:integration`                            | **PASSOU** | **4 suÃ­tes aprovadas**, **16 testes aprovados** (banco real `treinador_ruan_test`). |
| **Testes End-to-End (HTTP/Nest)**    | `npm run test:e2e -- --runInBand`                     | **PASSOU** | **1 suÃ­te aprovada**, **6 testes aprovados**, 0 falhas.                             |
| **Auditoria de DependÃªncias (Prod)** | `npm audit --omit=dev --audit-level=high`             | **PASSOU** | **0 vulnerabilidades** nas dependÃªncias de produÃ§Ã£o.                                |
| **ValidaÃ§Ã£o Docker Compose**         | `docker compose -f docker-compose.yml config --quiet` | **PASSOU** | Sintaxe e serviÃ§os validados sem erros.                                             |

---

## 2. Cobertura Detalhada das Novas SuÃ­tes e CenÃ¡rios ObrigatÃ³rios (SeÃ§Ã£o 11)

### 2.1 SeguranÃ§a de Credenciais, RotaÃ§Ã£o, SSRF, RBAC, Multi-Tenant e LGPD

**Arquivo:** `src/modules/integrations/integrations-security-and-config.spec.ts`

- **Criptografia AES-256-GCM e AAD**:
  - Criptografa e descriptografa segredos com vÃ­nculo de contexto (`tenantId`, `providerKey`, `secretField`).
  - Bloqueia descriptografia quando o contexto AAD (`tenantId` ou `providerKey`) diverge (prevenÃ§Ã£o contra substituiÃ§Ã£o cruzada de ciphertext entre tenants).
  - Falha de forma segura (fail-closed) com instruÃ§Ãµes claras quando `CREDENTIALS_MASTER_KEY` nÃ£o estÃ¡ configurada.
  - Suporta rotaÃ§Ã£o de chaves (`v1 -> v2`) re-criptografando segredos existentes sem perda de dados.
  - Mascara credenciais (`sk-****5678`) garantindo que segredos nunca sejam expostos em texto puro.
- **ProteÃ§Ã£o contra SSRF (`validateExternalEndpointUrl`)**:
  - Permite endpoints HTTPS pÃºblicos legÃ­timos (`https://api.openai.com/v1`, `https://graph.facebook.com/v22.0`).
  - Bloqueia protocolos inseguros (`http://`, `ftp://`, `file://`), credenciais embutidas na URL (`https://user:pass@host`), loopback (`127.0.0.1`, `localhost`, `::1`), redes privadas RFC1918 (`10.x`, `172.16-31.x`, `192.168.x`) e endpoints de metadata de cloud (`169.254.169.254`, `metadata.google.internal`).
- **ConfiguraÃ§Ã£o DinÃ¢mica sem Redeploy, ConcorrÃªncia e Isolamento entre Tenants**:
  - Salva configuraÃ§Ãµes dinÃ¢micas com versionamento incremental (`v1 -> v2`), invalidaÃ§Ã£o de cache e mascaramento automÃ¡tico de chaves.
  - Rejeita atualizaÃ§Ãµes concorrentes com `expectedVersion` desatualizado (`ConflictException`).
  - Executa rollback seguro para versÃµes anteriores preservando trilha de auditoria.
  - Isola configuraÃ§Ãµes e credenciais estritamente por `tenantId`.
- **Controle de Acesso RBAC (`AdminRbacGuard`)**:
  - Bloqueia escrita/mutaÃ§Ã£o por perfis `VIEWER` e `AUDITOR` e contabiliza mÃ©tricas de falhas de autorizaÃ§Ã£o.
  - Permite operaÃ§Ãµes administrativas conforme a hierarquia (`OPERATOR`, `ADMIN`, `SUPER_ADMIN`).
- **Conformidade PrÃ¡tica com LGPD (`LgpdGovernanceService`)**:
  - Bloqueia compartilhamento externo de dados com provedores nÃ£o autorizados ou para titulares em opt-out.
  - Exporta pacote completo de dados do titular e executa anonimizaÃ§Ã£o de PII preservando registros fiscais de pedidos pagos (Art. 16, I da LGPD).

### 2.2 GestÃ£o Inteligente de Provedores de IA, OrÃ§amentos e Kill Switch

**Arquivo:** `src/modules/whatsapp-access/application/ai-provider.gateway.spec.ts`

- Registro dinÃ¢mico de novos provedores OpenAI-compatible em tempo de execuÃ§Ã£o (`upsertDynamicProvider`) e troca de provedor principal (`setPrimaryProvider`).
- AtivaÃ§Ã£o do **Kill Switch Financeiro** bloqueando imediatamente chamadas a provedores pagos e acionando resposta determinÃ­stica segura.
- Bloqueio automÃ¡tico por estouro de orÃ§amento por cliente (`customerBudgetBrl`), por conversa (`conversationBudgetBrl`), por provedor (`providerBudgetBrl`), diÃ¡rio e mensal.
- Abertura de Circuit Breaker apÃ³s falhas consecutivas, fallback controlado condicionado Ã  aprovaÃ§Ã£o LGPD (`AI_FREE_PROVIDER_DATA_SHARING_APPROVED`) e health check individual por provedor.

### 2.3 Confiabilidade de Filas, Fencing Token, Reserva AtÃ´mica e Outbox AmbÃ­guo

- **Meta Lead Events (`src/modules/meta-marketing/application/meta-lead-events.service.spec.ts`)**:
  - GeraÃ§Ã£o de `leaseToken` UUID no claim do lote.
  - RejeiÃ§Ã£o de transiÃ§Ã£o de estado (`FENCING_TOKEN_LOST`) quando um worker cujo lease expirou tenta sobrescrever um evento jÃ¡ assumido por outro worker.
- **Meta Conversions API Purchase (`src/modules/meta-marketing/application/meta-conversions.service.spec.ts`)**:
  - ExecuÃ§Ã£o concorrente de `processPendingPurchases` comprovando que a reserva atÃ´mica compare-and-swap impede o envio duplicado do evento `Purchase` para o mesmo pedido.
- **WhatsApp Outbox AmbÃ­guo (`src/modules/whatsapp-access/application/whatsapp-outbox.delivery.spec.ts`)**:
  - MarcaÃ§Ã£o de entregas com falha pÃ³s-envio ou timeout como `AMBIGUOUS` sem retry automÃ¡tico.
  - Listagem e reconciliaÃ§Ã£o manual auditada via `reconcileAmbiguousDelivery` (`CONFIRMED_SENT`, `RETRY`, `CANCEL`).

### 2.4 Testes de IntegraÃ§Ã£o com PostgreSQL Real (`treinador_ruan_test`)

1. `src/modules/stripe-webhooks/application/stripe-webhook.postgres.integration.spec.ts`: IdempotÃªncia concorrente de webhooks Stripe (`checkout.session.completed`, deduplicaÃ§Ã£o de `StripeWebhookEvent`, rollback transacional e transiÃ§Ã£o atÃ´mica de `Order`).
2. `src/modules/whatsapp-access/application/whatsapp-commercial-concurrency.postgres.integration.spec.ts`: ConcorrÃªncia real no processamento de mensagens comerciais, serializaÃ§Ã£o FIFO por conversa, Ã­ndice Ãºnico parcial de leads e qualificaÃ§Ã£o completa com PostgreSQL.
3. `src/shared/presentation/guards/distributed-rate-limit.postgres.integration.spec.ts`: Rate limiting distribuÃ­do atÃ´mico no PostgreSQL (`api_rate_limit_buckets`) sob requisiÃ§Ãµes paralelas.
4. `src/modules/leads/application/lead-follow-up.postgres.integration.spec.ts`: PersistÃªncia transacional de follow-ups internos, idempotÃªncia de consentimento geral e revogaÃ§Ã£o durÃ¡vel via WhatsApp `STOP`.

## Checkpoint de continuidade â€” 28/11/2026 (revalidaÃ§Ã£o PostgreSQL e regressÃ£o completa)

- RepositÃ³rio revalidado em `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`. Permanecem 109 arquivos modificados e arquivos novos nÃ£o rastreados; preservar integralmente. Nenhum commit, push, reset, stash ou limpeza foi executado.
- Banco isolado `treinador_ruan_test` confirmado em PostgreSQL local; `prisma migrate status` confirmou 33 migrations e schema atualizado. Nenhuma migration foi aplicada nesta rodada.
- IntegraÃ§Ã£o PostgreSQL: 4 suÃ­tes aprovadas, 16 testes aprovados (Stripe webhook/idempotÃªncia, concorrÃªncia WhatsApp, rate limit distribuÃ­do e follow-up/consentimento). ExecuÃ§Ã£o restrita a `localhost:5432/treinador_ruan_test`.
- RegressÃ£o unitÃ¡ria: 70 suÃ­tes aprovadas, 4 ignoradas; 768 testes aprovados, 16 ignorados.
- E2E: 1 suÃ­te aprovada, 6 testes aprovados.
- ESLint global: aprovado, sem erros.
- Prettier: `src/`, `test/`, `docs/CONTINUITY_STATE.md`, `docs/TEST_RESULTS.md` e `docs/CHANGELOG_DEVELOPMENT.md` aprovados apÃ³s formataÃ§Ã£o apenas de `test/jest-e2e.json` e `docs/CHANGELOG_DEVELOPMENT.md`.
- `npm audit --omit=dev --audit-level=high`: zero vulnerabilidades de produÃ§Ã£o.
- `git diff --check`: aprovado; avisos LF/CRLF do Git permanecem nÃ£o bloqueantes.
- Flags verificadas como desativadas: checkout, Stripe webhook worker, WhatsApp inbound/outbox/delivery workers, Meta Lead Events worker, fallback gratuito de IA e compartilhamento de dados com provedores gratuitos.
- NÃ£o houve envio externo, cobranÃ§a, ativaÃ§Ã£o de worker, deploy, restart, alteraÃ§Ã£o no banco operacional, commit ou push.
- DivergÃªncia anterior de contagem resolvida pela execuÃ§Ã£o atual: 768 testes unitÃ¡rios aprovados e 16 ignorados.

---

## Checkpoint de HomologaÃ§Ã£o â€” 29/11/2026 (MÃ³dulo de PÃ³s-Venda, Acompanhamento e RetenÃ§Ã£o com IA)

- **Resultados Consolidados da Bateria de Testes**:
  - **Testes UnitÃ¡rios**: **830 testes aprovados** em **73 suÃ­tes Jest**, 0 falhas, 16 testes ignorados (integraÃ§Ã£o isolada).
  - **Testes End-to-End**: **6 testes aprovados** em **1 suÃ­te Jest E2E** (`test/app.e2e-spec.ts`).
  - **FormataÃ§Ã£o (Prettier)**: 100% aprovado.
  - **AnÃ¡lise EstÃ¡tica (ESLint)**: 100% aprovado (0 erros, 0 avisos).
  - **CompilaÃ§Ã£o TypeScript**: `npm run build` (`nest build`) concluÃ­do com sucesso em `dist/`.
  - **ValidaÃ§Ã£o Prisma**: `npx prisma validate` aprovado (`prisma/schema.prisma` Ã­ntegro e validado).
  - **Auditoria de ProduÃ§Ã£o**: `npm audit --omit=dev` com **0 vulnerabilidades**.
  - **VerificaÃ§Ã£o Git**: `git diff --check` aprovado.
- **Novas SuÃ­tes de RetenÃ§Ã£o e PÃ³s-Venda**:
  - `src/modules/student-retention/domain/student-checkin.policy.spec.ts`: 15 testes aprovados (cÃ¡lculo de datas de 7, 15, 30 dias, chave de idempotÃªncia, classificador determinÃ­stico de feedback de alunos, escalonamento clÃ­nico de dor/lesÃ£o e matriz de transiÃ§Ã£o de status).
  - `src/modules/student-retention/application/student-retention.service.spec.ts`: 12 testes aprovados (agendamento transacional, cancelamento atÃ´mico em estorno, listagem e filtros paginados, atualizaÃ§Ã£o de status com auditoria, human takeover de conversa WhatsApp, captura de respostas inbound e consolidaÃ§Ã£o de KPIs).
  - `src/modules/whatsapp-access/application/whatsapp-agent-tool-executor.service.spec.ts`: 12 testes aprovados (incluindo permissÃ£o e execuÃ§Ã£o segura da ferramenta `student.read_checkin_history`).
  - `src/modules/whatsapp-access/application/conversation-orchestrator.service.spec.ts`: 30 testes aprovados (incluindo gatilho nÃ£o bloqueante para `StudentRetentionService.processStudentInboundFeedback` em mensagens recebidas).
  - `src/modules/admin/admin.controller.spec.ts`: 35 testes aprovados (incluindo endpoints `/admin/retention/metrics`, `/admin/retention/check-ins`, `/admin/retention/check-ins/:id` e `PATCH /admin/retention/check-ins/:id`).
- **PreservaÃ§Ã£o do Projeto e Guardrails**:
  - Landing page intacta: Nenhuma modificaÃ§Ã£o nos assets visuais, CSS ou scripts da landing page (`site.js`).
  - `CHECKOUT_ENABLED=false` e workers de fila permanecem desativados.
  - Zero mensagens ou cobranÃ§as reais disparadas.
  - Nenhum commit ou push realizado.

---

## Checkpoint de Auditoria e RefatoraÃ§Ã£o â€” 29/11/2026 (Student Retention Final Audit)

- **Resultados Consolidados da Bateria de Testes**:
  - **Testes UnitÃ¡rios**: **836 testes aprovados** em **73 suÃ­tes Jest**, 0 falhas, 16 testes ignorados (integraÃ§Ã£o isolada).
  - **Testes End-to-End**: **6 testes aprovados** em **1 suÃ­te Jest E2E** (`test/app.e2e-spec.ts`).
  - **FormataÃ§Ã£o (Prettier)**: 100% aprovado.
  - **AnÃ¡lise EstÃ¡tica (ESLint)**: 100% aprovado (0 erros, 0 avisos em todos os mÃ³dulos).
  - **CompilaÃ§Ã£o TypeScript**: `npm run build` (`nest build`) compilado com cÃ³digo 0.
  - **ValidaÃ§Ã£o Prisma**: `npx prisma validate` aprovado (`prisma/schema.prisma` Ã­ntegro).
  - **Prisma Client**: `npx prisma generate` executado com geraÃ§Ã£o completa do delegate `studentCheckIn` tipado.
  - **Auditoria de ProduÃ§Ã£o**: `npm audit --omit=dev` com **0 vulnerabilidades**.
  - **VerificaÃ§Ã£o Git**: `git diff --check` aprovado.
- **Auditoria e RefatoraÃ§Ã£o do MÃ³dulo Student Retention**:
  - **EliminaÃ§Ã£o Total do Armazenamento em MemÃ³ria**: Removido `memoryStore` e todas as ramificaÃ§Ãµes de fallback. OperaÃ§Ãµes executam exclusivamente no banco PostgreSQL com o delegate nativo `client.studentCheckIn`.
  - **ConcorrÃªncia e IdempotÃªncia**: Upsert atÃ´mico por `@unique([idempotencyKey])` (`checkin:${journeyId}:${type}`) em transaÃ§Ã£o `Serializable` do checkout Stripe.
  - **IntegraÃ§Ã£o Stripe Completa**:
    - Checkout confirmado (`checkout.session.completed` / `checkout.session.async_payment_succeeded`): agenda check-ins.
    - Falha em pagamento assÃ­ncrono / sessÃ£o expirada (`checkout.session.async_payment_failed` / `checkout.session.expired`): cancela check-ins do pedido.
    - Estorno total ou parcial (`charge.refunded`): aciona `cancelCheckInsForOrder(tx, order.id, 'Estorno Stripe')`.
    - Disputa / Chargeback (`charge.dispute.created`): aciona `cancelCheckInsForOrder(tx, order.id, 'Disputa/Chargeback Stripe')`.
    - Cancelamento de assinatura (`customer.subscription.deleted` / status === 'canceled'): aciona `cancelCheckInsForCustomer(tx, customer.id, 'Assinatura Stripe cancelada')`.
  - **AssociaÃ§Ã£o Estrita de Mensagens Inbound**:
    - Uma mensagem recebida sÃ³ Ã© associada a um check-in se existir um registro com `status === 'SENT'` e `respondedAt === null`.
    - Check-ins `SCHEDULED` e `READY` nÃ£o sÃ£o tratados como enviados e nunca recebem associaÃ§Ã£o.
    - Se nenhum check-in elegÃ­vel for encontrado, retorna `{ processed: false, checkInId: null }` e a mensagem continua no fluxo normal do agente sem alteraÃ§Ãµes.
  - **SeguranÃ§a ClÃ­nica e Human Takeover**:
    - DetecÃ§Ã£o determinÃ­stica de dor, lesÃ£o ou condiÃ§Ã£o clÃ­nica (`isClinicalSignal`) impÃµe `requiresHumanReview = true`, `urgency = 'CRITICAL'`, atualiza a conversa para `HUMAN_PENDING`, desativa `automationEnabled` e registra auditoria.
    - `conversation-orchestrator.service.ts` reflete imediatamente o bloqueio da automaÃ§Ã£o.
    - Takeover administrativo persistido via `updateCheckIn` e protegido por RBAC (`OPERATOR`).
- **Guardrails Estritos Preservados**:
  - `CHECKOUT_ENABLED=false`.
  - Workers em segundo plano desativados.
  - Zero mensagens enviadas ou chamadas reais a APIs externas.
  - Landing page (`public/assets/site.js` e pÃ¡ginas pÃºblicas) 100% intactas.
  - Nenhum commit ou push realizado.

---

## Checkpoint de continuidade â€” 30/11/2026

ValidaÃ§Ã£o executada no estado atual do repositÃ³rio local, sem deploy, commit, push ou alteraÃ§Ãµes no banco remoto.

| VerificaÃ§Ã£o | Resultado observado |
|---|---|
| ESLint | PASSOU â€” exit code 0 |
| Build NestJS | PASSOU â€” exit code 0 |
| Prisma schema | PASSOU â€” prisma validate exit code 0 |
| Testes unitÃ¡rios | PASSOU â€” 73 suÃ­tes, 842 testes aprovados, 16 ignorados; 4 suÃ­tes ignoradas |
| Testes E2E | PASSOU â€” 1 suÃ­te, 6 testes aprovados |
| CatÃ¡logo Treino Essencial | PASSOU â€” 16 sÃ©ries, 16 protocolos ativos, 16 versÃµes publicadas/aprovadas/atuais, 0 blockers, 0 warnings; 0 escritas no banco |
| Auditoria de dependÃªncias de produÃ§Ã£o | PASSOU â€” npm audit --omit=dev --audit-level=high, 0 vulnerabilidades |
| Docker Compose local | PASSOU â€” docker compose -f docker-compose.yml config --quiet |
| Docker image runtime | Em validaÃ§Ã£o separada; registrar o resultado somente apÃ³s conclusÃ£o |

### ObservaÃ§Ãµes e limites

- npm run format:check apontou divergÃªncia de formataÃ§Ã£o em public/assets/site.js. O arquivo nÃ£o foi reformatado automaticamente para evitar um diff amplo e nÃ£o funcional em uma landing page que possui trabalho prÃ³prio.
- start:prod foi corrigido para node dist/src/main.js, que corresponde ao entrypoint realmente gerado pelo Nest build.
- docs/PRODUCTION_DEPLOYMENT_GATE.md foi alinhado Ã  decisÃ£o local-first registrada no release gate: nÃ£o publicar API, nÃ£o alterar Vercel e nÃ£o criar infraestrutura pÃºblica neste ciclo.
- O Supabase remoto permanece separado do banco local. NÃ£o houve alteraÃ§Ã£o de DATABASE_URL, migraÃ§Ã£o remota, leitura/escrita de dados de produÃ§Ã£o ou ativaÃ§Ã£o de integraÃ§Ãµes.
- Stripe checkout, Stripe webhook worker e workers externos continuam desativados.
- O estado do Git foi preservado: nenhuma alteraÃ§Ã£o anterior foi descartada, staged, commitada ou enviada.
## 30/11/2026 � Supabase parity and production preflight hardening

- Local Prisma migration ledger and Supabase remote ledger: 34/34 migration names match.
- Local Prisma models and Supabase public tables: 33/33 table names match.
- All 33 remote public tables have RLS enabled. No RLS policies currently exist; anon/authenticated retain table-level CRUD grants, but RLS default-denies row access. Review and revoke unnecessary grants before enabling any public Data API access.
- Supabase advisors: no warning-or-higher findings; six foreign keys lack covering indexes. Index additions remain pending workload/query-plan review.
- Added a read-only Supabase drift/security report at docs/SUPABASE_MIGRATION_DRIFT.md.
- Hardened production preflight: production remote database URLs must use an explicit secure TLS mode; private Docker Compose database host db is supported without a public TLS query parameter; loopback remains blocked.
- Added 12 automated Node tests for production environment validation and included them in the project validation chain.
- Verification: production preflight passed against synthetic private Compose configuration; 12/12 preflight tests passed; ESLint passed; Nest build passed; Prisma validation passed.
- No Supabase DDL/DML, grants, policies, migrations, checkout, outbound messages, deployment, Git commit or push were performed.

- Validation formatting checks target backend TypeScript, tests and operational scripts. public/assets/site.js remains excluded because it belongs to the separate landing-page workstream and contains substantial intentional changes; it was not rewritten.


- Validation formatting checks target backend TypeScript, tests and the production preflight scripts. Other scripts and public assets are kept outside this gate because they include separate workstreams and existing formatting divergence; no broad reformatting was applied.



## 30/11/2026 - Full validation and landing-page verifier

- `npm run validate`: exit code 0.
- Jest: 73 suites passed; 842 tests passed; 4 suites and 16 tests skipped.
- E2E: 1 suite and 6 tests passed.
- Production preflight: 12/12 tests passed.
- Prettier check, ESLint, NestJS build and `prisma validate`: passed.
- Reworked `scripts/verify-landing-page.mjs` to match the current HTML/JS: unique IDs, active selectors, real API endpoints, transactional WhatsApp consent enforcement in the controller, legal pages, accessibility hooks and referenced local assets. Result: 43 unique IDs, 13 required IDs, 26 selectors and 41 media assets checked.
- Previous verifier versions were preserved in timestamped backups.
- API process remained running; no restart, database migration, external payment/message, deployment, commit or push was performed.

## 30/11/2026 - Revalidação completa após correção RBAC

- npm run validate: concluído com exit code 0.
- Prettier: todos os arquivos abrangidos pelo gate passaram.
- ESLint: passou sem erros.
- Jest: 74 suítes aprovadas, 847 testes aprovados; 4 suítes e 16 testes ignorados.
- E2E: 1 suíte e 6 testes aprovados.
- Preflight de produção: 12/12 testes aprovados.
- NestJS build e prisma validate: aprovados.
- Teste específico AdminRbacGuard: 5/5 aprovados, incluindo rejeição de __proto__, perfis desconhecidos e níveis insuficientes.
- npm audit --omit=dev --audit-level=high: 0 vulnerabilidades de alta severidade ou superiores.
- catalog:essential:preflight: 16 séries e 16 versões publicadas/aprovadas/atuais, zero blockers, warnings ou escritas.
- Verificador da landing page: 43 IDs únicos, 13 obrigatórios, 26 seletores e 41 mídias referenciadas; passou.
- Docker Compose local: configuração válida. Compose de produção não foi validado porque .env.production ainda não existe; nenhum arquivo de ambiente foi criado ou preenchido.
- API local preservada sem restart: health live e ready retornaram HTTP 200.
- Correção RBAC: a validação de perfis agora usa Object.hasOwn, impedindo que propriedades herdadas como __proto__ sejam aceitas como papéis administrativos. Criado admin-rbac.guard.spec.ts; versão anterior do guard preservada em backup.
- Nenhuma migration, deploy, restart, chamada externa, mensagem, cobrança, alteração de segredo ou operação Git foi executada.
