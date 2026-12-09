# Checklist de qualidade e liberaÃ§Ã£o

AtualizaÃ§Ã£o: 24/11/2026
Escopo: Treinador Ruan Business â€” MVP comercial
Regra: validaÃ§Ã£o local nÃ£o equivale a homologaÃ§Ã£o externa ou autorizaÃ§Ã£o para produÃ§Ã£o.

## Gate automatizado local

Comando executado na raiz do projeto: npm run validate

Resultado mais recente:

- ESLint: aprovado.
- Jest: 208 testes aprovados, 2 ignorados por configuraÃ§Ã£o; 29 suÃ­tes aprovadas e 1 suÃ­te opcional ignorada.
- E2E: 3 testes aprovados (liveness, readiness saudÃ¡vel e readiness com banco indisponÃ­vel).
- Build NestJS: aprovado.
- Prisma validate: aprovado.
- Banco de testes: webhook_events=0 apÃ³s execuÃ§Ã£o; nenhum resÃ­duo dos testes.
- Banco operacional local: migrations aplicadas e schema atualizado na Ãºltima verificaÃ§Ã£o.
- .env permanece ignorado pelo Git.
- Checkout segue desabilitado (CHECKOUT_ENABLED=false).

## Cobertura automatizada

MediÃ§Ã£o Jest sem executar a suÃ­te PostgreSQL opcional:

- Statements: 84,47%.
- Linhas: 87,46%.
- Branches: 79,56%.
- FunÃ§Ãµes: 91,18%.

Cobertura dos serviÃ§os crÃ­ticos:

- CheckoutService: 100% statements, linhas e funÃ§Ãµes.
- ConversationOrchestratorService: 100% statements, linhas e funÃ§Ãµes.
- WhatsAppOutboxService: 95,45% statements e 96,29% linhas.
- CatalogService: 93,67% statements e 95,65% linhas.
- PrismaEssentialTriageRepository: 94% statements e 93,61% linhas.
- StripeWebhookService: 79,91% statements e 85,92% linhas.
- PrismaCatalogRepository: 86,56% statements e 86,66% linhas.

A cobertura nÃ£o substitui homologaÃ§Ã£o dos provedores, restore de backup ou testes de carga.

## SeguranÃ§a e comportamento cobertos

- Stripe: assinatura do webhook, deduplicaÃ§Ã£o, transaÃ§Ã£o/rollback, checkout, faturas, falha de pagamento, perÃ­odo pago, reembolso parcial/integral, disputa e alerta Radar.
- Bloqueio de risco: bloqueio persistente na assinatura, revogaÃ§Ã£o imediata de entitlements e proteÃ§Ã£o contra reativaÃ§Ã£o automÃ¡tica.
- Checkout: flag fail-closed, URLs configuradas, normalizaÃ§Ã£o de dados, preÃ§o do catÃ¡logo, pagamento Ãºnico/recorrente e cancelamento em falhas.
- WhatsApp: HMAC, tamanho do corpo, limite de mensagens, parsing, opt-out, handoff, janela de 24h, idempotÃªncia e sanitizaÃ§Ã£o de token; callbacks sent/delivered/read/failed, concorrÃªncia e eventos atrasados.
- Outbox: envio, retry 429, falha de rede, dead-letter, credenciais invÃ¡lidas, lease abandonado e corrida de claim.
- Conversas: timestamps monotÃ´nicos para eventos atrasados e auditoria transacional de takeover/resume.
- MFIT: domÃ­nio oficial HTTPS, bloqueio de credenciais/portas customizadas e revalidaÃ§Ã£o de dados legados.
- Versionamento: geraÃ§Ã£o da prÃ³xima versÃ£o em transaÃ§Ã£o serializÃ¡vel e bloqueio de acesso para assinaturas com risco.
- Banco: migrations aplicadas, Prisma schema vÃ¡lido e teste PostgreSQL isolado.

## HomologaÃ§Ã£o externa obrigatÃ³ria

### Stripe em modo de teste

- [x] Runbook de homologacao local documentado em `docs/stripe-webhooks.md`; execucao com credenciais de teste ainda pendente.
- [ ] Configurar produtos e preÃ§os de teste correspondentes ao catÃ¡logo aprovado.
- [ ] Configurar endpoint HTTPS de homologaÃ§Ã£o e segredo de assinatura.
- [ ] Simular compra Ãºnica aprovada, pendente, expirada e falha assÃ­ncrona.
- [ ] Simular assinatura criada, renovada, pagamento recusado, cancelamento e fim do perÃ­odo pago.
- [ ] Simular reembolso integral/parcial, disputa e alerta de fraude.
- [ ] Reenviar eventos duplicados e fora de ordem.
- [ ] Conferir pedido, assinatura, acesso MFIT, acesso WhatsApp e auditoria apÃ³s cada cenÃ¡rio.

### Meta WhatsApp

- [ ] Configurar Meta App, WABA, nÃºmero de teste, token e App Secret.
- [ ] Validar challenge e assinatura em endpoint HTTPS.
- [ ] Testar mensagens inbound duplicadas e mensagens de texto.
- [ ] Testar envio em janela de 24h e bloqueio fora da janela.
- [ ] Testar opt-out e takeover humano antes de enfileirar e antes de enviar.
- [ ] Testar 429, 4xx, 5xx, timeout e recuperaÃ§Ã£o de leases com Meta.
- [x] Implementar processamento local de callbacks de entrega/erro, com proteÃ§Ã£o contra eventos atrasados.
- [ ] Homologar callbacks reais de entrega/erro com o provedor Meta.
- [~] Script PowerShell para acionar a outbox preparado; criar tarefa agendada, configurar conta de serviÃ§o e alertas de itens DEAD/FAILED no ambiente de homologaÃ§Ã£o.

### Produto, operaÃ§Ã£o e privacidade

- [ ] Confirmar ofertas, preÃ§os, escopo e capacidade operacional.
- [ ] Publicar somente versÃµes MFIT aprovadas apÃ³s autorizaÃ§Ã£o do treinador.
- [ ] Preparar biblioteca inicial e calendÃ¡rio editorial do Clube.
- [ ] Preparar operaÃ§Ã£o Premium e atendimento humano.
- [ ] Publicar termos, privacidade, cancelamento, reembolso e consentimentos.
- [x] Criar rascunho interno de conformidade e inventÃ¡rio de dados em docs/LEGAL_COMPLIANCE_DRAFT.md.
- [ ] Revisar juridicamente o rascunho, definir bases legais, retenÃ§Ã£o, transferÃªncias internacionais e canal do titular; nÃ£o publicar antes da aprovaÃ§Ã£o.
- [ ] Definir retenÃ§Ã£o, anonimizaÃ§Ã£o e exclusÃ£o de dados.
- [x] Rate limiting distribuido PostgreSQL implementado e testado nas rotas publicas de checkout.
- [ ] Configurar WAF/rate limiting de borda, politicas para webhooks e demais rotas publicas, observabilidade e alertas.
- [x] Executar restauraÃ§Ã£o de backup em ambiente isolado (PostgreSQL 22 tabelas; segunda instÃ¢ncia n8n healthy; credencial descriptografada; arquivos temporÃ¡rios removidos).
- [ ] Executar revisÃ£o de seguranÃ§a e teste ponta a ponta com dados sintÃ©ticos.

## EvidÃªncia de recuperaÃ§Ã£o local â€” 24/11/2026

- Backup validado: backups/local/20261124-110625.
- SHA-256 vÃ¡lido para dump PostgreSQL, arquivo do volume n8n e chave DPAPI.
- PostgreSQL restaurado em banco temporÃ¡rio isolado: 22 tabelas; banco temporÃ¡rio removido.
- SQLite do n8n restaurado em diretÃ³rio separado; integridade quick_check=ok.
- Segunda instÃ¢ncia n8n iniciou em portas internas temporÃ¡rias, sem publicar portas no host; health endpoint aprovado.
- Dois workflows existentes permaneceram inativos; credencial descriptografada com a chave DPAPI correta sem exibir valores.
- Processo temporÃ¡rio, logs, SQLite extraÃ­do e export descriptografado removidos; n8n operacional permaneceu healthy.
- A chave DPAPI foi comparada por SHA-256 com .env.local e com a chave carregada pelo container.
- A interpolaÃ§Ã£o do compose foi corrigida sem alterar a chave efetiva jÃ¡ usada nos dados persistidos.

## CritÃ©rios para produÃ§Ã£o

- [ ] Todos os itens de homologaÃ§Ã£o obrigatÃ³rios concluÃ­dos.
- [ ] Nenhuma falha crÃ­tica ou alta aberta.
- [ ] Checkout habilitado por decisÃ£o explÃ­cita.
- [ ] Credenciais live guardadas no secret manager do ambiente de produÃ§Ã£o.
- [ ] Deploy e rollback documentados e testados.
- [ ] AprovaÃ§Ã£o final do responsÃ¡vel pelo negÃ³cio.

## Limites preservados

- NÃ£o executar alteraÃ§Ãµes de treinos no MFIT.
- NÃ£o enviar mensagens reais durante testes locais.
- NÃ£o realizar cobranÃ§as reais durante homologaÃ§Ã£o.
- NÃ£o aplicar migrations em produÃ§Ã£o sem backup, revisÃ£o e autorizaÃ§Ã£o.
- NÃ£o expor rotas internas ou chaves administrativas publicamente.
- NÃ£o criar commits, push ou deploy sem autorizaÃ§Ã£o explÃ­cita.

## Validacao de configuracao local - 24/11/2026

- [x] Validacao de ambiente no startup para PORT, HOST, DATABASE_URL, tamanho minimo de chaves, pares de credenciais Stripe/Meta e URLs HTTPS obrigatorias quando checkout e habilitado.
- [x] Testes unitarios da validacao de ambiente: 13 cenarios aprovados.
- [x] Runbook de seguranca e operacao criado em `docs/SECURITY_OPERATIONS.md`.
- [ ] WAF de borda e politicas de rate limit para triagem/demais rotas publicas e webhooks pendentes.
- [x] Token HMAC pos-pagamento vinculado ao pedido/telefone e validacao do remetente no webhook implementados; nao e OTP nem autenticacao previa ao pagamento.
- [x] Idempotencia HTTP do checkout: chave UUID v4, fingerprint HMAC-SHA-256 persistido, recuperacao da Stripe Session e rejeicao de payload divergente.
- [x] Checkout nao sobrescreve nome, e-mail ou consentimentos de clientes existentes quando reutiliza o cadastro pelo telefone.
- [ ] Homologar fluxo real com Meta e revisar risco de associacao de pedido pelo telefone antes de ativar vendas.

## Gate de qualidade apos hardening de ambiente â€” 24/11/2026

- [x] `npm run validate`: ESLint, 233 testes Jest aprovados (2 ignorados), 3 testes E2E aprovados, build NestJS e Prisma validate aprovados.
- [x] `npm run test:cov`: 85,31% statements; 81,19% branches; 91,34% functions; 88,12% lines.
- [x] StripeWebhookService: 82,15% statements; 72,41% branches; 100% functions; 87,73% lines.
- [x] `environment.validation.ts`: 96,05% statements; 96,66% branches; 100% functions; 96% lines.
- [x] Smoke test de startup com instancia temporaria da API na porta 3001; `/api/v1/health/ready` retornou HTTP 200; processo temporario e logs removidos.

- [x] Inventario de rotas e controles documentado em `docs/API_SECURITY_MATRIX.md`; rate limiting PostgreSQL do checkout implementado. WAF e restricao de ingress continuam abertas.
- [x] API local reiniciada com o novo build; processo atual escutando na porta 3000 e readiness HTTP 200. n8n local permaneceu healthy; nenhum workflow foi ativado.

## Hardening adicional Stripe â€” 24/11/2026

- [x] VÃ­nculo de cliente Stripe ao cadastro local protegido por compare-and-set, com confirmaÃ§Ã£o apÃ³s gravaÃ§Ã£o concorrente.
- [x] Conflito com outro `stripeCustomerId` nÃ£o sobrescreve o vÃ­nculo existente; o webhook falha de forma recuperÃ¡vel para reconciliaÃ§Ã£o manual.
- [x] Testes unitÃ¡rios focados do serviÃ§o Stripe executados; lint e build executados apÃ³s a alteraÃ§Ã£o.
- [ ] Homologar esse fluxo com Stripe em modo de teste antes de qualquer liberaÃ§Ã£o comercial.

## Hardening adicional Stripe â€” 24/11/2026

- [x] VÃ­nculo de cliente Stripe ao cadastro local protegido por compare-and-set, com confirmaÃ§Ã£o apÃ³s gravaÃ§Ã£o concorrente.
- [x] Conflito com outro `stripeCustomerId` nÃ£o sobrescreve o vÃ­nculo existente; o webhook falha de forma recuperÃ¡vel para reconciliaÃ§Ã£o manual.
- [x] Testes unitÃ¡rios focados do serviÃ§o Stripe executados; lint e build executados apÃ³s a alteraÃ§Ã£o.
- [ ] Homologar esse fluxo com Stripe em modo de teste antes de qualquer liberaÃ§Ã£o comercial.

## ImplementaÃ§Ã£o local â€” fila e atribuiÃ§Ã£o manual de triagem (24/11/2026)

- [x] Criar endpoint interno para listar triagens `AWAITING_PROTOCOL`.
- [x] Criar atribuiÃ§Ã£o manual idempotente para versÃ£o atual publicada/aprovada com URL MFIT validada.
- [x] Validar pedido PAID e snapshot TREINO-ESSENCIAL antes de conceder acesso.
- [x] Gravar acesso, status MATCHED e auditoria na mesma transaÃ§Ã£o serializÃ¡vel.
- [x] Proteger endpoints com `InternalApiKeyGuard`.
- [x] Testes focados do fluxo de atribuiÃ§Ã£o: sucesso e bloqueio de protocolo indisponÃ­vel.
- [ ] Homologar chamadas reais com uma triagem de teste e versÃ£o publicada no banco de homologaÃ§Ã£o.
- [ ] Homologar token HMAC e vÃ­nculo do remetente no WhatsApp; configurar WAF de borda e rate limiting nas rotas pÃºblicas restantes antes de expor qualquer fluxo pÃºblico.
- [ ] NÃ£o usar a fila interna via frontend pÃºblico nem inserir `INTERNAL_API_KEY` em cÃ³digo cliente.

## Hardening de rate limiting e validacao final â€” 25/11/2026

- [x] Rate limiting distribuido PostgreSQL por IP/rota ativo em produtos, confirmacao e criacao de checkout.
- [x] Contador atomico, janela, expiracao, limpeza, cabecalhos RateLimit e HTTP 429 cobertos por testes unitarios e integracao PostgreSQL.
- [x] TRUST_PROXY_HOPS validado entre 0 e 5; default 0, sem confiar implicitamente em X-Forwarded-For.
- [x] Current validation: 403 unit tests passed, 6 skipped; 5 E2E; build; Prisma validate; Prettier; ESLint.
- [x] Isolated PostgreSQL integration: 6 tests passed; 23 migrations applied to treinador_ruan_test.
- [ ] Apply the two new CRM/AI migrations to the local development database after an explicit local DB change window; no production migration was run.
- [ ] Configurar WAF de borda e rate limiting adicional para webhooks e demais rotas publicas.
- [ ] Configurar TRUST_PROXY_HOPS com a topologia real do proxy antes de expor a API.
- [ ] Homologar Stripe e Meta com credenciais de teste, numero oficial e destinatarios controlados.
- [ ] Aprovar termos, privacidade, bases legais, retencao e politica de menores com revisao juridica.
- [ ] Aprovar catalogo/protocolos do TREINO-ESSENCIAL antes de conceder acesso real.

## CRM and AI release delta - 25/11/2026

- Lead capture, UTM attribution, checkout association and paid conversion are implemented and covered by tests.
- Four-role AI routing and verified payment/access context are implemented.
- AI usage ledger and protected provider usage aggregation are implemented; model-specific pricing is configured for GPT-6 Luna.
- Free provider fallbacks remain disabled until provider credentials, data-sharing review and legal approval are complete.
- Admin CRM UI, provider live homologation and official WhatsApp number remain pending.

- [x] Internal AI provider readiness endpoint is protected and does not expose credentials.

## AtualizaÃ§Ã£o de qualificaÃ§Ã£o comercial IA â€” 25/11/2026

- [x] Persistir qualificaÃ§Ã£o comercial e etapa da conversa no PostgreSQL.
- [x] Sincronizar qualificaÃ§Ã£o ao CRM somente no agente COMMERCIAL.
- [x] Preservar status CONVERTED ao concluir qualificaÃ§Ã£o.
- [x] Isolar erros de sincronizaÃ§Ã£o CRM para nÃ£o interromper resposta da IA.
- [x] Normalizar disponibilidade em enums canÃ´nicos e priorizar revisÃ£o humana em sinais de dor/lesÃ£o.
- [x] Painel administrativo exibe mÃ©tricas por etapa sem conteÃºdo de mensagens.
- [x] Testes de negaÃ§Ã£o de objetivo/modalidade/experiÃªncia e prioridade de risco de saÃºde.
- [x] Full validate: 424 testes Jest aprovados, 6 ignorados; 5 E2E aprovados; Prettier, ESLint, build NestJS e Prisma validate aprovados.
- [ ] Testes concorrentes/idempotÃªncia de atualizaÃ§Ã£o da conversa e criaÃ§Ã£o de lead.
- [ ] HomologaÃ§Ã£o da jornada com dados sintÃ©ticos, provedor mockado e banco isolado de ponta a ponta.
- [ ] RevisÃ£o humana de conversas reais antes de ativar a IA comercial em produÃ§Ã£o.

A qualificaÃ§Ã£o determinÃ­stica nÃ£o substitui homologaÃ§Ã£o do WhatsApp nem libera checkout, provedores alternativos, compartilhamento de dados ou publicaÃ§Ã£o em produÃ§Ã£o.

## VerificaÃ§Ã£o integrada e preflight de catÃ¡logo â€” 25/11/2026

- [x] ValidaÃ§Ã£o global apÃ³s hardening do parser: 424 testes Jest aprovados, 6 ignorados; 5 E2E aprovados; Prettier, ESLint, build e Prisma validate aprovados.
- [x] Backup do banco PostgreSQL isolado antes da migration; 24 migrations aplicadas em treinador_ruan_test.
- [x] Testes PostgreSQL de integraÃ§Ã£o: 6/6 aprovados.
- [x] Smoke local: health/live, admin/ai/qualification e admin.html HTTP 200.
- [ ] Resolver 35 blockers e 16 warnings do preflight de catÃ¡logo antes de publicar qualquer produto/protocolo.
- [ ] NÃ£o publicar versÃµes, ativar checkout ou enviar mensagens reais sem aprovaÃ§Ã£o do responsÃ¡vel e homologaÃ§Ã£o dos provedores.

## IdempotÃªncia CRM e concorrÃªncia WhatsApp â€” 25/11/2026

- [x] Auditoria prÃ©via de duplicidade: zero leads source=whatsapp e zero grupos de telefone duplicados no banco local.
- [x] Advisory transaction lock por conversationId antes de reler e atualizar qualificationData.
- [x] Advisory transaction lock por phoneE164 durante sincronizaÃ§Ã£o CRM; reconsulta qualificationData atual para evitar snapshot obsoleto.
- [x] CRM restringe correspondÃªncia a source=whatsapp e nÃ£o altera leads de outras origens.
- [x] Ãndice Ãºnico parcial para telefone de lead WhatsApp; migration 20261125070000 aplicada no banco local e no banco isolado de testes.
- [x] Testes PostgreSQL de concorrÃªncia e unique index; teste de fluxo inbound completo com provedor IA simulado, PostgreSQL real e outbox real.
- [x] Testes de integraÃ§Ã£o PostgreSQL: 10/10 aprovados.
- [ ] HomologaÃ§Ã£o com trÃ¡fego real de WhatsApp somente apÃ³s configuraÃ§Ã£o de credenciais, consentimento, revisÃ£o legal e aprovaÃ§Ã£o explÃ­cita.

## Latest WhatsApp inbound ordering and parser hardening â€” 25/11/2026

- [x] Suppress inbound work when a newer customer message is already persisted.
- [x] Recheck for newer inbound after AI generation and suppress stale generated responses.
- [x] Order conversation context by occurredAt, with createdAt as deterministic tie-breaker.
- [x] Prevent a newly detected pain/injury signal from being hidden by an earlier non-health obstacle.
- [x] Avoid treating explicitly denied pain/injury or negated guidance needs as positive qualification.
- [x] Recognize explicit "N dias por semana" frequency without inferring weekly frequency from "N dias livres".
- [x] Regression tests: stale-before-generation, stale-during-generation, converted-lead preservation and CRM failure isolation.
- [ ] Durable FIFO processing/claim for every conversation; current stale checks reduce but do not eliminate the final-check/enqueue race.
- [ ] Human review of parser edge cases and health handoff before live activation.

## Final validation and operational state â€” 25/11/2026

- [x] Full npm run validate: 433 unit tests passed, 10 skipped; 5 E2E passed; Prettier, ESLint, NestJS build and Prisma validation passed.
- [x] PostgreSQL integration suite on isolated treinador_ruan_test: 10/10 passed across 3 suites after final code changes.
- [x] Targeted WhatsApp and commercial qualification suites: 30/30 passed.
- [x] Main local database: 25 migrations, schema up to date; local health/admin smoke HTTP 200.
- [x] Read-only catalog preflight rerun; no database writes or publication.
- [ ] Resolve 35 catalog blockers and 16 warnings with trainer/business approval.
- [ ] Implement durable FIFO inbound processing; current stale suppression still has a narrow final-check-to-enqueue race.
- [ ] Complete Meta/Stripe test-mode homologation, legal/privacy approvals, edge WAF, production monitoring, deploy and rollback rehearsal.

## Durable inbound queue ï¿½ 25/11/2026

- [x] Durable PostgreSQL inbound job table with unique message id and per-conversation FIFO ordering.
- [x] Concurrent-safe claim with `FOR UPDATE SKIP LOCKED`; later messages cannot pass an earlier PENDING/PROCESSING job in the same conversation.
- [x] Automatic worker, retry/backoff, lease recovery and recent inbound reconciliation after webhook interruption.
- [x] Dead-letter state after six attempts; outbox idempotency remains the guard against duplicate response creation.
- [x] Unit coverage for enqueue, health exclusion, completion and retry; PostgreSQL FIFO integration test.
- [x] Migration applied to isolated test DB and local main DB after backup.
- [x] Final validation: 437 unit passed, 11 skipped; 5 E2E passed; 11 PostgreSQL integration passed; Prettier, ESLint, build and Prisma validate passed.
- [ ] Add operational admin visibility/replay controls for DEAD inbound jobs before production launch.
- [ ] Validate retry policy, provider timeout handling and human review under controlled Meta test-mode traffic.

## WhatsApp queue operations ï¿½ 25/11/2026

- [x] Add local-only queue summary and bounded job listing endpoints.
- [x] Expose only operational metadata; redact secrets and phone-like values in error details; do not expose message body or recipient phone.
- [x] Add DEAD-only replay with serializable state transition and audit log.
- [x] Refuse stale replay when a newer inbound message has already completed.
- [x] Add queue metrics, status filter, recent jobs and confirmed replay action to local admin UI.
- [x] Limit automatic reconciliation to the recent 10-minute webhook crash window.
- [x] Add unit tests for queue API, sanitization, replay and reconciliation cutoff.
- [ ] Complete final full validation after the last redaction change and rerun PostgreSQL integration.
- [ ] Restart local API with `HOST=127.0.0.1` process override; verify listener remains loopback and smoke-test new endpoints/UI.
- [ ] Add operational alerting for growing PENDING/DEAD counts before production launch.

## Queue operations final verification ï¿½ 25/11/2026

- [x] Full `npm run validate` after final code: 445 unit passed, 11 skipped; 5 E2E; Prettier, ESLint, build and Prisma validate passed.
- [x] PostgreSQL integration after final code: 3 suites, 11/11 passed on isolated `treinador_ruan_test`.
- [x] Restart local API using process-level `HOST=127.0.0.1`; verified single listener at 127.0.0.1:3000 (PID 37516).
- [x] HTTP 200 smoke: health/live, queue summary, queue jobs and admin.html.
- [ ] Add operational alerting for growing PENDING/DEAD counts before production launch.

## Queue health alerts ï¿½ 25/11/2026

- [x] Background monitor runs at startup and every 60 seconds with overlap guard and graceful timer cleanup.
- [x] Detect DEAD jobs, pending backlog (20+), pending age (5+ minutes), and expired processing lease (5+ minutes).
- [x] Persist deduplicated alert open/resolve transitions in append-only audit log.
- [x] Expose bounded active alerts through local-only admin API and dashboard.
- [x] Full validation: 448 unit tests, 5 E2E, formatting, lint, build and Prisma validation passed.
- [x] PostgreSQL integration: 3 suites, 11/11 tests passed.
- [ ] Complete runtime restart and HTTP smoke for queue alerts endpoint; check SentinelX job `job_5ed0c750fc47`.
- [ ] Consider distributed advisory locking before running multiple API replicas; current overlap guard is process-local.
- [ ] Configure external alert delivery only after explicit provider approval and production readiness review.

## Queue alerts runtime verification ï¿½ 25/11/2026

- [x] Restart rebuilt API with process-level `HOST=127.0.0.1`; listener verified as one process at 127.0.0.1:3000 (PID 56072).
- [x] HTTP 200: health/live, queue alerts API and admin.html.
- [x] Active alert endpoint returned zero alerts at verification time.

### AI provider resilience - local implementation

- [x] Per-provider circuit breaker with CLOSED/OPEN/HALF_OPEN and single half-open probe.
- [x] Bounded provider timeout and total generation deadline.
- [x] HTTP retryability classification; non-retryable 4xx prevents fallback routing.
- [x] Fallbacks remain gated by both explicit policy flags and credential/model readiness.
- [x] Local dashboard exposes circuit state and last latency.
- [ ] Shared circuit state required before horizontal API scaling.
- [ ] Provider SLA, pricing and data-processing terms must be approved before enabling any alternate provider.

### Inbox e atendimento humano

- [x] Inbox local com filtro de status e busca por telefone.
- [x] HistÃ³rico de mensagens com limite de leitura e renderizaÃ§Ã£o segura via textContent.
- [x] Takeover pausa a IA e registra auditoria.
- [x] Retomada da IA protegida contra opt-out.
- [x] Resposta humana enfileirada com idempotÃªncia e origem HUMAN explÃ­cita.
- [x] Worker revalida status HUMAN_ACTIVE/BOT_ACTIVE, opt-out e janela de 24 horas antes de enviar.
- [ ] Homologar envio real com credenciais Meta e ambiente de teste, mediante autorizaÃ§Ã£o.
- [ ] Antes de produÃ§Ã£o: identidade individual de atendentes, RBAC e sessÃµes por operador (atualmente ator local-admin).

## Event log e automacoes - 25/11/2026

- [x] Reaproveitar WebhookEvent, MetaLeadEvent e AuditLog; evitar event bus duplicado.
- [x] Adicionar endpoint local protegido de consulta de auditoria com filtros validados, cursor e limite maximo.
- [x] Excluir metadata/payloads privados da resposta do registro de eventos.
- [x] Adicionar painel de eventos com paginacao incremental e renderizacao segura.
- [x] Mapear workers existentes e suas condicoes de execucao sem ativar integracoes externas.
- [x] Validacao completa e integracao PostgreSQL confirmadas em 26/11/2026; consultar a secao de validacao atualizada abaixo.
- [ ] Antes de multiplas replicas, introduzir coordenacao distribuida para workers atualmente protegidos apenas por flags locais.
- [ ] Antes de producao, definir scheduler central e catalogo de automacoes configuraveis com RBAC, auditoria e idempotencia, se os requisitos comerciais exigirem.

## Event log - validacao - 25/11/2026

- [x] npm run validate: Prettier, ESLint, 466 unit tests, 5 E2E, NestJS build e Prisma validate.
- [x] PostgreSQL integration: 3 suites, 11/11 tests on isolated treinador_ruan_test; DATABASE_URL scoped to process memory only.
- [x] Smoke HTTP de /api/v1/health/live e /api/v1/admin/events?limit=2 confirmado em 26/11/2026, sem reiniciar a API.

## Event log - smoke final - 25/11/2026

- [x] API rebuild reiniciada com HOST=127.0.0.1 no processo; exatamente um listener loopback (PID 23600).
- [x] HTTP 200 em health/live, admin/events?limit=2 e admin.html.
- [x] Endpoint retornou itens e cursor; payload sem metadata ou conte?do de mensagem.
- [x] Reconhecimento de alertas da fila WhatsApp implementado e validado localmente (25/11/2026).

## Event log e automacoes - validacao consolidada - 26/11/2026

- [x] Prettier check, ESLint, build NestJS e Prisma validate aprovados via npm run validate.
- [x] Testes unitarios: 55 suites aprovadas, 483 testes aprovados, 13 ignorados; 3 suites continuam explicitamente skipped.
- [x] E2E: 1 suite, 5/5 testes aprovados.
- [x] PostgreSQL integration: 3 suites, 13/13 testes aprovados em treinador_ruan_test, com DATABASE_URL limitado ao processo de teste.
- [x] Smoke HTTP somente leitura: /api/v1/health/live e /api/v1/admin/events?limit=2 retornaram HTTP 200; resposta contem cursor e somente campos publicos selecionados, sem metadata/payload.
- [x] API permaneceu no listener 127.0.0.1:3000, PID 8508; nenhum restart executado.
- [x] Hash SHA-256 de .env permaneceu 33900235b1759b10f6143a86e1c0cd0cd8a558ce72bd74c26a41a3aab4c1c974.
- [x] Nenhuma migration aplicada ao banco principal; nenhum envio Meta/WhatsApp, cobranca, deploy, commit ou push executado.
- [ ] Coordenacao distribuida dos workers continua requisito antes de operar com multiplas replicas.
- [ ] Scheduler central e catalogo configuravel permanecem condicionais a requisitos comerciais; nao foram introduzidos sem RBAC/escopo aprovado.

## Stripe durable queue engineering delta ? 25/11/2026

- [x] Signature-verified HTTP webhook persists sanitized event to durable PENDING queue before acknowledgement.
- [x] Background worker uses SKIP LOCKED, lease/fencing, stale lease recovery, retry with exponential backoff/jitter and dead-letter.
- [x] Financial transaction remains atomic; retries after commit do not repeat financial writes; Meta Purchase runs after commit with order idempotency.
- [x] Focused Stripe/worker tests: 44/44; full Jest: 480 passed, 11 skipped; E2E: 5 passed; full ESLint, build, Prettier and Prisma validate passed.
- [ ] Apply migration 20261125110000_stripe_durable_webhook_queue to the isolated homologation database and verify PostgreSQL integration.
- [ ] Configure Stripe TEST and run full event matrix; production activation remains prohibited.
- [ ] Add operational metrics/alerts and Stripe?local order reconciliation.
- Worker remains disabled by default; CHECKOUT_ENABLED=false. No live provider calls or messages.

## Stripe queue PostgreSQL and operations follow-up ? 25/11/2026

- [x] Remove UTF-8 BOM from Stripe migration; apply successfully to isolated treinador_ruan_test.
- [x] PostgreSQL tests cover concurrent SKIP LOCKED claims, unique lease tokens and expired lease recovery.
- [x] Add loopback/local-admin queue health endpoint without exposing payloads or PII.
- [x] Isolated PostgreSQL integration: 13/13 passed.
- [ ] Main local database migration requires an explicit maintenance window and backup.
- [ ] Stripe TEST provider homologation, reconciliation and operational alert delivery remain pending.

## Stripe local reconciliation engineering ? 25/11/2026

- [x] Add local-admin-only, read-only Stripe/order reconciliation report with bounded samples and truncation indicators.
- [x] Flag stale pending temporary references, paid orders without CHECKOUT_PAID audit evidence, and recent session mismatch audit events as REVIEW only.
- [x] Unit regression coverage and full validation: 483 passed / 13 skipped; 5 E2E status remains from prior run, not rerun in this block.
- [x] Isolated PostgreSQL integration: 13/13 across three suites.
- [ ] Runtime smoke test for the new endpoint after a controlled loopback-only API restart.
- [ ] Stripe TEST remote reconciliation and operational alert delivery remain pending; this local report does not query Stripe.

## Lead scoring e distribuiÃ§Ã£o â€” macrobloco 5 â€” 26/11/2026

- [x] Score de completude comercial determinÃ­stico e versionado, sem inferir intenÃ§Ã£o de compra.
- [x] Filas HUMAN_REVIEW, READY e NURTURE com prioridade para revisÃ£o humana em sinais de saÃºde/lesÃ£o.
- [x] API CRM e painel local com score, fila, justificativa e filtro.
- [x] Testes direcionados: 40/40 aprovados em 3 suites.
- [x] PostgreSQL integration: 3 suites, 13/13 testes aprovados em treinador_ruan_test.
- [x] JavaScript do painel validado com node --check; sem restart da API ativa.
- [ ] AtribuiÃ§Ã£o automÃ¡tica por responsÃ¡vel depende de roster/capacidade comercial aprovados.
- [x] Validação global: 530 testes unitários aprovados, 16 ignorados; 5/5 E2E; 4 suítes PostgreSQL, 16/16 testes; Prettier, ESLint, build NestJS e Prisma validate aprovados.

## Macrobloco 6 â€” Follow-up e consentimento

- [x] Aplicar 20261126085200_lead_follow_up_consent somente no banco isolado treinador_ruan_test.
- [x] Executar 4 suÃ­tes PostgreSQL: 16/16 testes aprovados; backfill validado (sem timestamps legados no banco de teste).
- [x] Captura com canal explÃ­cito cria tarefa interna; lead sem canal nÃ£o recebe tarefa.
- [x] Tarefas internas suportam agendamento, reagendamento, conclusÃ£o, cancelamento e idempotÃªncia.
- [x] ConversÃ£o/perda cancela tarefas pendentes.
- [x] RevogaÃ§Ã£o por PARAR grava evento REVOKED no ledger de clientes.
- [x] RevogaÃ§Ã£o administrativa de marketing para leads grava evento e auditoria.
- [x] Consentimento geral sem canal nÃ£o autoriza mensagens especÃ­ficas; consentimento transacional e marketing sÃ£o separados.
- [x] Nenhum follow-up cria mensagem na outbox ou dispara contato externo.
- [x] npm run validate: 516 testes unitÃ¡rios, 5 E2E, Prettier, ESLint, build e Prisma validate.
- [x] npm run test:integration: 16/16 testes PostgreSQL no banco isolado.
- [ ] Aplicar a migration no banco principal somente em janela controlada, apÃ³s backup e aprovaÃ§Ã£o.
- [ ] Reiniciar a API ativa em janela controlada apÃ³s migration no banco principal.

## Macrobloco 7 â€” Agentes, ferramentas e permissÃµes

- [x] Matriz de ferramentas por agente definida no backend.
- [x] Consultas de pedidos e acesso condicionadas Ã  allowlist do papel.
- [x] COMMERCIAL sem acesso ao resumo de pedido e status de acesso.
- [x] Removidos valor total e moeda do contexto enviado ao modelo.
- [x] QualificaÃ§Ã£o e sincronizaÃ§Ã£o CRM limitadas ao fluxo comercial determinÃ­stico.
- [x] Nenhuma ferramenta financeira ou mutaÃ§Ã£o crÃ­tica exposta ao modelo.
- [x] Testes direcionados de gateway, executor, roteador e serviço WhatsApp: 45/45 aprovados.
- [x] Validação global: 530 testes unitários aprovados, 16 ignorados; 5/5 E2E; 4 suítes PostgreSQL, 16/16 testes; Prettier, ESLint, build NestJS e Prisma validate aprovados.
- [x] Function calling nativo implementado para OpenAI Responses e provedores compatíveis com Chat Completions.

- [x] Executor read-only com argumentos estritos, escopo de cliente pelo backend e limite de saída.
- [x] Loop de ferramentas limitado a 4 chamadas, 5 turnos e 25 segundos.
- [x] Revisão de segurança: allowlist por agente, argumentos estritos, escopo do cliente no backend, somente leitura e limites de execução.

- [x] Macrobloco 7 — implementação e validação de código concluídas.
- [ ] Deploy/restart da API ativa em janela controlada (não executado nesta etapa).

## Macrobloco 8 — Observabilidade e fila de exceções

- [x] Logs estruturados com correlationId e proteção contra log injection.
- [x] Métricas HTTP em janela móvel de 5 minutos e métricas de IA em 30 dias.
- [x] Painel operacional local com métricas de filas, pagamentos, triagens, custos e exceções.
- [x] Monitoramento de Outbox DEAD/FAILED, jobs inbound parados, webhooks Stripe DEAD/stale/orphan e eventos Meta falhos/atrasados.
- [x] Alertas persistidos com deduplicação, reconhecimento e resolução automática.
- [x] Runbooks de incidente e reprocessamento documentados.
- [ ] Canal de alerta externo homologado (não enviar mensagens externas sem autorização).
- [ ] SLOs e retenção formalmente aprovados; p95/p99 e uptime externo ainda pendentes.
- [ ] Backup periódico automatizado e restore isolado com RPO/RTO aprovados.
- [x] Validação global concluída em 26/11/2026: 539 testes unitários aprovados, 16 ignorados; 5/5 E2E; Prettier, ESLint, build NestJS, Prisma validate e node --check do painel aprovados.
- [ ] Deploy/restart da API ativa em janela operacional aprovada; os endpoints novos ainda não foram ativados no processo atual.

- [ ] Manter uma única réplica ativa até adicionar coordenação distribuída para o monitor periódico de alertas.

### Catálogo — prévia de publicação (26/11/2026)

- [x] Endpoint de prévia protegido pelo CatalogAdminGuard.
- [x] Allowlist explícita e limitada de versões.
- [x] Dry-run sem gravações; bloqueios técnicos apresentados por item.
- [ ] Matriz, frequência semanal e mapas musculares homologados pelo responsável técnico.
- [ ] Publicação efetiva e vínculos Essencial continuam bloqueados até aprovação explícita e janela controlada.

## Macrobloco 10 — CAS-001

- [x] Conferir o mapa das cinco sessões contra o inventário do PDF 16.
- [x] Homologar os grupos musculares primários/secundários do CAS-001.
- [x] Adicionar teste de domínio para a homologação do CAS-001.
- [x] Preparar migration corretiva para ABCDE em `protocols` e `protocol_series`.
- [ ] Executar a migration após autorização e janela controlada.
- [ ] Revalidar o dry-run de publicação após corrigir os metadados.
- [ ] Homologar os 15 mapas restantes, em lotes rastreáveis.
- [ ] Aprovar separadamente volume, intensidade e regras de recuperação antes de liberar distribuição semanal.

## Macrobloco 10 — lote EMG/HPA

- [x] Homologar mapas EMG-001 a EMG-003 (PDFs 01 a 03).
- [x] Homologar mapas HPA-001 a HPA-003 (PDFs 04 a 06).
- [x] Registrar CORE e sinergistas como secundários conforme exercícios-fonte.
- [x] Corrigir o título da sessão D do HPA-003 conforme o PDF 06.
- [ ] Revisar taxonomia de exercícios individualmente antes de calcular volume.
- [x] Homologar HPA-004 a HPA-008 (PDFs 07 a 11), com evidência por sessão.
- [x] Homologar HPA-009 a HPA-012 (PDFs 12 a 15), com evidência por sessão.
- [x] Homologar os 16 mapas de sessão; manter taxonomia exercício-a-exercício, volume, intensidade e recuperação como gates independentes.
- [ ] Corrigir metadados CAS-001 via migration somente em janela autorizada.

### Validação final dos mapas — 26/11/2026

- [x] HPA-009 a HPA-012 homologados com evidência por sessão; os 16 mapas têm `reviewRequired: false`.
- [x] `npm run validate`: Prettier, ESLint, 543 unitários aprovados / 16 ignorados, 5 E2E aprovados, build NestJS e Prisma validate.
- [x] Preflight read-only: 16 protocolos, 35 blockers, 0 warnings; nenhuma gravação/publicação executada.
- [ ] Corrigir metadados CAS-001 no banco (ABC → ABCDE) somente após autorização e janela controlada.
- [ ] Ativar produto, aprovar e publicar versões e criar vínculos somente após revisão comercial/técnica e autorização explícita.
- [ ] Homologar separadamente taxonomia exercício-a-exercício, volume, intensidade, sobreposição, recuperação e frequência semanal.

### Auditoria da taxonomia — primeira rodada

- [x] Cruzar inventário dos 16 PDFs com taxonomia: 122/122 nomes cobertos; 455 ocorrências de origem.
- [x] Adicionar os 18 nomes-fonte ausentes, preservando nomenclatura original.
- [x] Manter todas as classificações como propostas e `reviewRequired: true` até aprovação do treinador.
- [x] Deixar três exercícios ambíguos sem grupos musculares atribuídos.
- [ ] Revisar e aprovar individualmente músculos primários/secundários, começando por exercícios compostos e variações técnicas.
- [ ] Somente após aprovação, desenhar regras de séries equivalentes e análise de volume/recuperação.
- [x] Validação global após a primeira rodada: 545 unitários aprovados / 16 ignorados, 5 E2E aprovados, Prettier, ESLint, build NestJS e Prisma validate.

### Auditoria da taxonomia — segunda rodada

- [x] Revisar tecnicamente os principais exercícios compostos e registrar classificações que exigem confirmação do treinador.
- [x] Confirmar ausência de consumidor de runtime da taxonomia antes de qualquer integração com cálculo de volume.
- [x] Manter todas as classificações como propostas, sem aprovação automática.
- [ ] Validar individualmente com o treinador a participação primária/secundária, principalmente nos exercícios sinalizados em `docs/EXERCISE_TAXONOMY_AUDIT.md`.
- [ ] Definir contrato semântico de grupo primário/secundário e regras de contagem antes de integrar a taxonomia a qualquer cálculo.

### Auditoria da taxonomia — terceira rodada

- [x] Revisar isoladores, membros superiores, CORE, cardio, mobilidade, alongamento e condicionamento.
- [x] Registrar casos em que execução/estabilização não deve ser confundida com estímulo direto.
- [ ] Confirmar com o treinador os casos pendentes descritos em `docs/EXERCISE_TAXONOMY_AUDIT.md`.
- [ ] Definir se exercícios funcionais terão trilha de carga/condicionamento separada de séries de hipertrofia.

### Matriz individual da taxonomia

- [x] Extrair 50 exercícios com secundários propostos ou primários indefinidos para matriz de revisão.
- [x] Registrar grupos atuais e decisão pendente do treinador por exercício.
- [ ] Obter decisão explícita para cada linha da matriz e para as 72 entradas restantes de grupo único/categoria.
- [ ] Atualizar taxonomia e testes apenas após decisão aprovada.
- [ ] Manter volume bloqueado até aprovação e definição semântica de séries/grupos.

### Cobertura integral da matriz de aprovacao da taxonomia

- [x] Criar matriz complementar para as 72 entradas restantes (grupo unico e categorias especificas).
- [x] Verificar cobertura automatizada: 122/122 nomes-fonte unicos, 0 faltantes e 0 extras.
- [x] Manter todas as 122 decisoes pendentes; nenhuma classificacao aprovada automaticamente.
- [ ] Obter aprovacao explicita do treinador para as 50 linhas com grupos secundarios/primarios indefinidos.
- [ ] Obter aprovacao explicita do treinador para as 72 linhas complementares.
- [ ] Definir semantica de grupos primarios/secundarios e regras de contagem antes de qualquer integracao com volume.

### Cruzamento com fichas adicionais MFIT

- [x] Baixar e extrair texto dos 16 PDFs adicionais.
- [x] Identificar ficha e contexto de Remada Alta na Polia Baixa com Corda.
- [x] Identificar ficha e contexto de Remada Alta na Polia Baixa com Barra Reta.
- [x] Identificar ficha e contexto de Remada Alta com Carga.
- [x] Identificar ficha e contexto de Levantamento Terra.
- [ ] Obter demonstração visual/descrição cinemática para confirmar trajetória das três remadas altas.
- [ ] Identificar variante exata do Levantamento Terra.
- [ ] Obter aprovação explícita do treinador antes de alterar a taxonomia ou liberar qualquer cálculo de volume.

### Aprovação explícita da taxonomia — duas remadas altas (26/11/2026)

- [x] Registrar aprovação do treinador para Remada Alta na Polia Baixa com Corda.
- [x] Registrar aprovação do treinador para Remada Alta na Polia Baixa com Barra Reta.
- [x] Atualizar taxonomia com `COACH_APPROVED` e `reviewRequired: false` somente nessas duas entradas.
- [x] Adicionar teste específico das classificações aprovadas.
- [ ] Revisar Remada Alta com Carga e identificar a variante do Levantamento Terra.
- [ ] Definir contrato semântico de grupos primários/secundários e regras de contagem antes de qualquer integração com volume.
- [ ] Validar toda a taxonomia restante individualmente; esta aprovação não homologa os demais exercícios.

Observação: o grupo `SHOULDERS` não separa deltoide lateral e anterior. A ênfase anatômica está documentada em `docs/EXERCISE_TAXONOMY_AUDIT.md`; o código conserva o grupo amplo e usa `BICEPS` como único secundário para evitar duplicidade.

## Atualização do gate local — 27/11/2026

A validação abaixo substitui os números antigos registrados nas seções históricas deste documento:

- [x] `npm run validate`: Prettier, ESLint, Jest, E2E, build NestJS e Prisma validate aprovados.
- [x] Jest: 67 suítes aprovadas, 4 ignoradas; 654 testes aprovados e 16 ignorados.
- [x] E2E: 6/6 testes aprovados, incluindo cabeçalhos Helmet nas páginas estáticas de checkout.
- [x] `node --check public/assets/checkout-success.js` aprovado.
- [x] `git diff --check` aprovado.
- [x] Segurança do webhook Meta: timestamps inbound e callbacks de entrega acima de cinco minutos no futuro são rejeitados.
- [x] Workers: ciclos não sobrepostos e shutdown gracioso; fila inbound com backoff/jitter e sanitização de erros.
- [x] Checkout success: JSON validado e links externos restritos a HTTPS `wa.me`.

### Estado externo preservado

- [ ] Stripe Sandbox: configurar secrets/URLs localmente, vincular o Price Sandbox ao produto no banco de teste, configurar webhook e executar cenários completos.
- [ ] Meta Sandbox: configurar app/número/template, testar inbound, envio, callbacks, opt-out e retries.
- [ ] Entrega MFIT: fechar fluxo pós-triagem com consentimento e janela/template aplicável.
- [ ] Revisão LGPD/jurídica, WAF/rate limiting de borda, monitoramento externo, RPO/RTO e rollback.
- Produto TREINO-ESSENCIAL permanece DRAFT e `CHECKOUT_ENABLED=false`.
- Nenhuma migration, escrita de banco, mensagem real, cobrança, deploy, commit ou push foi executado nesta rodada.

## Stripe key-mode isolation - 27/11/2026

- [x] Environment validation rejects Stripe test keys in production and live keys outside production.
- [ ] Before release, verify the deployed `NODE_ENV` and Stripe key mode together; never enable checkout until the correct live credentials and webhook secret are installed through the approved secret-management path.

## Meta CAPI and worker lifecycle - 27/11/2026

- [x] Meta CAPI success requires a confirmed integer `events_received` count greater than zero.
- [x] Upstream Meta error bodies are excluded from persisted errors and application logs.
- [x] Meta lead-event worker re-checks consent after claim and protects cancellation from late SENT/RETRY writes.
- [x] Meta lead-event and operations-alert workers await active cycles during shutdown.
- [ ] Run multi-instance PostgreSQL integration tests for opt-out races and delivery idempotency before external homologation.

- [x] Stripe webhook retry/dead-letter diagnostics redact Bearer credentials and token/authorization values.

## Revalidação técnica - 27/11/2026

- [x] Prettier e ESLint aprovados.
- [x] Jest: 68 suítes aprovadas, 4 ignoradas; 664 testes aprovados e 16 ignorados.
- [x] E2E: 6/6 aprovados.
- [x] Build NestJS aprovado.
- [x] Prisma schema validado.
- [x] Retry do WhatsApp Outbox com backoff exponencial e jitter determinístico coberto por testes.
- [x] Sanitização de credenciais em erros persistidos do WhatsApp ampliada e coberta por testes.

## Revalidação de isolamento clínico — 27/11/2026

- [x] Mensagens com sinal de saúde, mesmo com intenção mista ou classificação anterior divergente, não entram no contexto do provedor de IA.
- [x] Campos de qualificação comercial enviados ao prompt passam por allowlist de enums; campos desconhecidos e marcadores de revisão de saúde são removidos.
- [x] Jest: 68 suítes aprovadas, 4 ignoradas; 667 testes aprovados e 16 ignorados.
- [x] E2E: 6/6 aprovados.
- [x] Prettier, ESLint, build NestJS e Prisma validate aprovados.

## Stripe Payment Links — implementação de engenharia

- [x] Payment Link individual por pedido com idempotência, metadata e limite de uma compra concluída.
- [x] Retorno opcional para a página existente de confirmação/triagem usando CHECKOUT_PUBLIC_URL e CHECKOUT_SESSION_ID.
- [x] Fallback sem domínio próprio para WhatsApp com token HMAC de acesso vinculado ao pedido e telefone.
- [x] Webhook associa Payment Link ao pedido, valida valor/moeda e mantém pedidos pendentes quando uma tentativa expira/falha.
- [x] Testes unitários para criação, retry, retorno público, corrida de webhook, validação de pagamento e configuração sem URLs.
- [ ] Configurar STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET de Sandbox.
- [ ] Vincular o Price Sandbox ao produto no banco e aprovar/ativar o produto.
- [ ] Configurar um subdomínio HTTPS gratuito do host em CHECKOUT_PUBLIC_URL para habilitar o formulário de triagem após o pagamento.
- [ ] Homologar webhook worker e outbox em ambiente isolado antes de habilitar vendas.
- [ ] Executar matriz completa de testes exclusivamente em Sandbox.
