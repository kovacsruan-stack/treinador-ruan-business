# Seguranca e operacao - Treinador Ruan Business

## Escopo e premissas

Este documento descreve os controles locais e os requisitos para uma exposicao publica futura. A API ainda nao esta homologada para producao. Checkout deve permanecer desabilitado e os workflows de envio WhatsApp devem permanecer inativos ate a aprovacao formal da homologacao.

## Configuracao e segredos

- Nunca versionar `.env`, `infra/n8n/.env.local`, dumps, backups ou exports de credenciais.
- Usar segredos diferentes para `INTERNAL_API_KEY` e `CATALOG_ADMIN_API_KEY`, cada um com pelo menos 32 caracteres aleatorios.
- Configurar `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` em conjunto. Usar exclusivamente chaves `sk_test_`/`rk_test_` e segredo de endpoint de teste durante homologacao.
- Configurar `META_APP_SECRET` e `META_WHATSAPP_VERIFY_TOKEN` em conjunto; o token de verificacao deve ser aleatorio e nao reutilizado.
- Nao imprimir variaveis secretas em logs, diagnosticos, tickets ou conversas.
- Rotacionar credenciais apos suspeita de exposicao, revogando primeiro a credencial antiga e validando a nova em ambiente isolado.
- A validacao de ambiente falha no startup para portas/URLs invalidas, chaves fracas, pares de credenciais incompletos e tentativa de habilitar checkout sem Stripe e URLs HTTPS.

## Superficie de rede

### Desenvolvimento local

- PostgreSQL deve permanecer publicado apenas em `127.0.0.1:5432`.
- n8n local deve permanecer publicado apenas em `127.0.0.1:5678`.
- A API pode escutar em `0.0.0.0` quando necessario para acesso entre containers Docker, mas a regra de firewall do Windows deve restringir a porta 3000 as sub-redes Docker autorizadas.
- Nao publicar portas do banco, n8n, broker ou ferramentas administrativas na internet.

### Futuro ambiente publico

- Terminar TLS em proxy reverso/WAF gerenciado e encaminhar para a API por rede privada.
- O checkout possui rate limiting distribuido por IP/rota persistido no PostgreSQL, com contadores atomicos e limites especificos para produtos, confirmacao e criacao de sessao. Manter WAF/rate limiting adicional na borda e estender politicas a webhooks e demais rotas publicas; a camada da aplicacao nao substitui protecao de rede.
- Definir limites de conexao, timeout de leitura/escrita, tamanho maximo de corpo e protecao contra slow clients no proxy.
- Configurar `trust proxy` somente para os hops conhecidos. Nao confiar em `X-Forwarded-For` enviado diretamente por clientes.
- Restringir acesso administrativo por VPN/allowlist de IP, alem da chave administrativa. Nao expor a chave em frontend, query string ou URL.
- Permitir apenas HTTPS publico; configurar HSTS no proxy quando todos os dominios estiverem prontos para HTTPS.
- Manter PostgreSQL em rede privada, com usuario de aplicacao de privilegio minimo, backups criptografados e acesso operacional auditado.

## Webhooks e integracoes

- Stripe: validar assinatura no corpo bruto; usar segredo especifico do endpoint e modo (test/live); deduplicar por provedor + event ID; verificar pedido/sessao local antes de alterar estado financeiro.
- Meta: validar `X-Hub-Signature-256` sobre o corpo bruto e o challenge de verificacao; limitar tamanho e quantidade de itens; manter idempotencia por ID externo. Mensagens acima de 4096 caracteres sao descartadas antes de persistir no CRM.
- Responder sucesso apenas depois da persistencia duravel dos efeitos do evento. Falhas transitórias devem permitir retry pelo provedor sem duplicar efeitos.
- Nunca tratar payload externo como fonte de preco, permissao, identidade local ou autorizacao administrativa.
- Nao ativar workers ou enviar mensagens reais sem credenciais de teste, destinatarios controlados e aprovacao explicita.

## Checkout e protecao contra abuso

- `CHECKOUT_ENABLED=false` e o estado padrao e esperado no ambiente local atual.
- Antes de habilitar, validar catalogo, precos Stripe, URLs HTTPS, termos, privacidade, cancelamento e reembolso.
- O endpoint publico exige `Idempotency-Key` UUID v4. A chave e um fingerprint HMAC-SHA-256 do payload (com segredo do servidor) persistido no pedido; retries com a mesma chave/payload recuperam a mesma Stripe Session, enquanto payload divergente retorna conflito. O limiter PostgreSQL por IP protege produtos, confirmacao e criacao de sessao; WAF de borda e demais rotas publicas ainda precisam de politica.
- O checkout publico nao deve sobrescrever nome, e-mail, consentimentos ou opt-out de um cadastro preexistente: o `upsert` usa `update: {}` para registros existentes. A associacao do pedido pelo telefone permanece uma correlacao, nao autenticacao previa. O onboarding posterior usa token HMAC de 48 horas vinculado ao pedido/telefone e exige remetente correspondente antes de encaminhar a mensagem a IA.
- Nao considerar o consentimento informado no formulario como prova suficiente de identidade do titular do telefone. O token pos-pagamento libera somente o onboarding WhatsApp para o remetente correspondente; qualquer fluxo futuro de alteracao de dados pessoais ou consulta de pedidos precisa de autenticacao apropriada.
- Nunca conceder acesso com base no retorno do navegador; somente eventos Stripe assinados e correlacionados ao pedido local podem confirmar pagamento.

## Privacidade e LGPD - requisitos operacionais

- Coletar somente dados necessarios para compra, entrega e atendimento.
- Separar consentimento transacional de consentimento de marketing. Registrar origem, instante e versao do texto de consentimento antes de iniciar campanhas.
- Respeitar opt-out e handoff humano antes de enfileirar e imediatamente antes do envio.
- Definir prazo de retencao por categoria (cadastro, pedido, auditoria, conversas, webhooks e logs) antes de producao; nao manter payload bruto de webhook por conveniencia.
- Disponibilizar processo autenticado para acesso, correcao, exportacao e exclusao/anonimizacao quando legalmente aplicavel, preservando registros que precisem ser mantidos por obrigacao legal.
- Restringir acesso a conversas e triagens; evitar registrar texto integral de mensagens ou dados potencialmente sensiveis em logs tecnicos.
- Tratar historico, links, documentos e base de conhecimento como dados nao confiaveis para a IA. Tentativas de prompt injection nao podem alterar identidade, politicas, limites de seguranca ou solicitar segredos; revisar conteudo publicado antes de liberar.
- Formalizar controlador, operadores, bases legais, contratos com provedores e canal de solicitacoes do titular antes de abrir vendas.

## Observabilidade e resposta a incidentes

- Centralizar logs estruturados com `requestId`/correlation ID, rota, status HTTP, duracao e identificadores internos nao sensiveis.
- Nunca registrar tokens, headers de autenticacao, assinatura de webhook, dados completos de cartao, payload bruto ou conteudo sensivel de triagem.
- Monitorar taxa de 4xx/5xx, latencia, falhas de webhook, idade e tamanho da outbox, retries, dead-letter, falhas de entrega e disponibilidade do PostgreSQL.
- Criar alertas para aumento de 401/403/429, eventos Stripe sem correlacao, outbox em estado DEAD, atraso do worker, falhas de backup e indisponibilidade de readiness.
- Em suspeita de incidente: restringir trafego, preservar logs de auditoria, revogar/rotacionar segredos afetados, avaliar impacto e titulares, documentar linha do tempo e seguir o plano formal de resposta/notificacao.

## Backup e recuperacao

- Executar backup automatizado com retencao definida, criptografia e ACL restrita.
- Verificar hashes e realizar restauracao periodica em ambiente isolado; backup sem restore testado nao e evidencia suficiente.
- Preservar a chave de criptografia n8n junto do backup usando protecao DPAPI da mesma maquina/usuario ou mecanismo equivalente de custodia. Nao regenerar a chave de uma base n8n existente.
- Confirmar integridade PostgreSQL, SQLite n8n, descriptografia de credenciais e estado inativo dos workflows durante o teste de restore.
- Registrar RPO/RTO aprovados pelo negocio e medir o tempo real de recuperacao.

## Checklist de liberacao

- [x] Rate limiting PostgreSQL testado nas rotas de produtos, confirmacao e criacao de checkout.\n- [ ] WAF de borda e politicas para triagem/demais rotas publicas configurados; webhooks devem aceitar retries legitimos.
- [ ] TLS, proxy confiavel, limites de payload e firewall revisados.
- [ ] Credenciais de teste homologadas; credenciais live segregadas em secret manager.
- [x] Onboarding WhatsApp com token HMAC vinculado ao pedido pago e verificacao do telefone remetente implementado; homologacao Meta real pendente.
- [ ] Definir autenticacao previa caso sejam expostas alteracoes de perfil ou consulta de pedidos antes do onboarding.
- [x] Inventario tecnico preliminar de dados e fornecedores documentado em docs/LEGAL_COMPLIANCE_DRAFT.md.
- [ ] Politica de privacidade, bases legais, consentimentos e retencao aprovados por revisao juridica.
- [ ] Alertas, dashboards, on-call e procedimento de incidentes definidos.
- [ ] Backup/restore com RPO/RTO documentados e teste recente aprovado.
- [ ] Deploy, rollback, migrations e estrategia de compatibilidade revisados.
- [ ] Nenhuma vulnerabilidade critica/alta aberta; revisao de seguranca independente concluida.
- [ ] Responsavel pelo negocio aprovou explicitamente a liberacao.

## Correlação de requisições

O middleware HTTP adiciona x-request-id e gera logs JSON de conclusão sem registrar dados pessoais ou segredos. O identificador serve somente para correlação operacional, nunca como credencial. Consulte docs/HTTP_OBSERVABILITY.md para detalhes e limitações. O limiter PostgreSQL protege as rotas de checkout; WAF e politicas adicionais continuam obrigatorios no proxy de borda.

## Runbooks e observabilidade consolidada

Consulte [OPERATIONS_RUNBOOKS.md](./OPERATIONS_RUNBOOKS.md) para endpoints locais, limiares de alertas, procedimento de incidente, reprocessamento seguro e gates de retenção/backup. Alertas externos permanecem desabilitados até aprovação de destino e credenciais.

## Hardening adicional — 27/11/2026

- Helmet é executado antes do middleware de arquivos estáticos; páginas HTML, JavaScript e CSS recebem os cabeçalhos de segurança, não apenas as rotas da API.
- A página pós-checkout valida o formato do JSON de confirmação e da triagem antes de acessar propriedades, evitando falhas não tratadas com respostas nulas ou malformadas.
- O link externo de WhatsApp só é exibido quando usa HTTPS, host exato `wa.me`, caminho numérico E.164 e parâmetro de mensagem; URLs arbitrárias não são aceitas.
- O worker inbound encerra timers e aguarda os ciclos de processamento e monitoramento ativos antes do Nest fechar as conexões.
- Retentativas da fila inbound usam backoff exponencial com jitter limitado para reduzir sincronização de retries entre instâncias.
- Mensagens de erro persistidas pelas filas inbound e outbound removem credenciais, Bearer tokens, e-mails e telefones antes de logging/auditoria.
- Callbacks de status da Meta com timestamp mais de cinco minutos no futuro são descartados antes da persistência, evitando avanço indevido do estado de entrega.
- Testes E2E verificam os cabeçalhos Helmet nas páginas estáticas do checkout. A homologação externa, WAF e rate limiting de borda continuam pendentes.

## Health-signal classification hardening - 27/11/2026

- The deterministic health handoff policy now also detects explicit disclosures of diabetes, asthma, epilepsy, cancer/tumors, hypertension/hypotension, stroke, heart attack, osteoporosis, fibromyalgia, kidney/autoimmune disease, postpartum recovery and breastfeeding.
- Explicit denials for the newly covered conditions are tested to avoid unnecessary handoffs. Positive disclosures remain human-review cases; the classifier does not diagnose or provide clinical guidance.
- Focused regression tests: 43/43 passed. Full validation: 654 Jest tests passed, 16 skipped; E2E 6/6 passed.

## Stripe environment mode isolation - 27/11/2026

- Environment validation now rejects `sk_test_`/`rk_test_` credentials when `NODE_ENV=production` and rejects `sk_live_`/`rk_live_` credentials in non-production environments.
- This is a fail-fast configuration guard against accidental test checkout in production and accidental live billing from development/test deployments. Webhook signing secrets remain paired with the API key and must be stored outside source control.

## AI tool-provider deadline - 27/11/2026

- Tool-enabled AI requests now share one 25-second deadline across OpenAI and approved fallback providers; each provider receives only the remaining budget and each HTTP round is capped at eight seconds.
- This prevents sequential provider fallbacks from multiplying the intended request latency. Regression coverage verifies the remaining timeout is propagated to the fallback provider.

## Meta CAPI delivery and shutdown hardening - 27/11/2026

- Purchase and WhatsApp business-messaging conversion handlers now require a valid JSON response with an integer `events_received` value greater than zero before marking delivery as successful.
- Upstream Meta error response bodies are no longer copied into logs or persisted error fields; diagnostics retain only the HTTP status and a fixed validation message.
- Meta lead events re-check the customer's current marketing consent after acquiring the event lock. Completion and retry updates are conditional on the event still being `PROCESSING`, so a concurrent opt-out cannot be overwritten by a late worker update.
- Meta lead-event and operations-alert workers now stop scheduling work and await active cycles during graceful Nest shutdown.
- Full validation: 654 Jest tests passed, 16 skipped; E2E 6/6 passed; formatting, lint, build and Prisma validation passed.

## Stripe webhook error redaction - 27/11/2026

- Persisted Stripe webhook processing errors now also redact Bearer credentials and `access_token`, `refresh_token`, `client_secret` and `authorization` values, in addition to Stripe keys, webhook secrets, emails and phone numbers.
- Regression coverage verifies that credential values are not retained in dead-letter or retry diagnostics.

## WhatsApp Outbox retry resilience - 27/11/2026

- Transient outbound delivery failures now use exponential backoff with deterministic per-message jitter (0-20%), capped at one hour. The stable seed distributes retry traffic across workers while keeping schedules reproducible for incident analysis.
- Persisted WhatsApp delivery errors redact Bearer credentials and `access_token`, `refresh_token`, `client_secret` and `authorization` values, alongside configured Meta tokens, Stripe keys, emails and phone numbers.
- Unit coverage validates retry-delay bounds, determinism, cap behavior and credential redaction. Full validation after these changes: 664 Jest tests passed, 16 skipped; E2E 6/6 passed; Prettier, ESLint, NestJS build and Prisma validation passed.

## AI context isolation after health handoff - 27/11/2026

- The current inbound body is checked for health signals independently of its stored intent. A mixed human-request/health message is blocked from AI processing; an unclassified health signal is handled by deterministic qualification and forced human review before any provider call.
- Conversation history is filtered by both stored intent and body-level health-signal detection, so historical health content is excluded even when an earlier classifier assigned another intent.
- Commercial qualification context is projected through an explicit allowlist of enum values before prompt construction. Health-review markers and unknown/free-form fields are never serialized into AI instructions.
- Regression coverage verifies mixed-intent blocking, historical content removal and safe continuation with only allowlisted commercial fields after an explicit human handoff.
- Full validation after this hardening: 667 Jest tests passed, 16 skipped; E2E 6/6 passed; Prettier, ESLint, NestJS build and Prisma validation passed.

## Worker activation gates — 27/11/2026

- `STRIPE_WEBHOOK_WORKER_ENABLED`, `WHATSAPP_INBOUND_WORKER_ENABLED`, `WHATSAPP_OUTBOX_WORKER_ENABLED`, `META_LEAD_EVENTS_WORKER_ENABLED` and `WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED` must remain `false` until their respective Sandbox homologation and explicit operational approval.
- Meta lead-event and WhatsApp delivery-status workers are opt-in at module startup; missing flags default to disabled. The delivery-status service can still be reconciled by an explicitly invoked outbox batch, so enabling the standalone worker is not required for local unit tests.
- Environment validation accepts only the literal strings `true` or `false` for each worker flag.
- Local `.env` explicitly keeps inbound, Meta lead-event and Meta delivery-status workers disabled. Stripe webhook and WhatsApp outbox workers remain disabled as well. Checkout remains disabled.
- Do not interpret unit tests or local queue processing as permission to call Meta/Stripe in a live environment.

### Open concurrency and delivery risks

- Meta Purchase currently checks `metaPurchaseSentAt` before the external request; two application instances can race before either persists the sent timestamp. A durable atomic reservation/lease is required before live CAPI use.
- Meta lead-event processing uses a local in-process guard and status-based claims. Cross-instance fencing with a lease owner/token remains a required hardening item.
- WhatsApp outbox cannot always distinguish a Meta-accepted request from a network timeout that occurred before the response/ID was persisted. Keep retries conservative and add provider-side reconciliation or a manual uncertain-delivery state before live high-volume use.
- Provider fallback currently re-enters tool-enabled generation. Current registered tools are read-only; any future write tool must use backend authorization and a stable idempotency key independent of provider/model attempt.

## Stripe worker lease renewal — 27/11/2026

- O worker Stripe renova `locked_at` a cada 30 segundos enquanto processa um evento, usando `id + lease_token + status=PROCESSING` como fencing da atualização.
- O heartbeat é encerrado e aguardado antes da finalização do evento; falhas de heartbeat são registradas sem expor payloads ou credenciais.
- Teste unitário determinístico cobre renovação da lease durante processamento prolongado. A proteção reduz reprocessamento concorrente por expiração prematura da lease, mas não substitui idempotência dos handlers nem monitoramento de falhas prolongadas do PostgreSQL.
- Validação focada: 7/7 testes do StripeWebhookQueueWorker passaram; ESLint e Prettier passaram nos dois arquivos alterados.

## Admin local-origin regression coverage — 27/11/2026

- O `AdminLocalAccessGuard` rejeita `Forwarded`, `X-Forwarded-For`, `X-Forwarded-Host`, `X-Forwarded-Port`, `X-Forwarded-Prefix`, `X-Forwarded-Proto` e `X-Real-IP`; os testes também cobrem metadados Fetch Metadata `cross-site`, divergência de esquema em `Origin`, loopback e DNS rebinding.
- Validação focada final: 13/13 testes passaram após ampliar a matriz de headers encaminhados; Prettier e ESLint também passaram nos arquivos do guard.
- O controle continua sendo uma barreira de acesso local, não autenticação de identidade. Não expor o painel administrativo à internet; qualquer acesso remoto futuro exige VPN/allowlist e autenticação forte independente.

## AI usage cost estimation hardening — 27/11/2026

- A estimativa de custo normaliza contadores de tokens: valores negativos, não finitos e fracionários não podem reduzir artificialmente o custo calculado; tokens em cache são limitados ao total de entrada.
- Testes de regressão cobrem contadores negativos, fracionários e não finitos. Validação focada: 7/7 testes passaram, com Prettier e ESLint aprovados.
- Esta proteção melhora a integridade da telemetria de custo; não implementa teto financeiro, quota por cliente ou bloqueio preventivo de consumo. Esses controles continuam pendentes antes de tráfego pago em escala.

## Dependency audit — 27/11/2026

- `npm audit --omit=dev --audit-level=high` não identificou vulnerabilidades nas dependências de produção (0 advisories).
- A auditoria completa identificou 19 advisories moderados no conjunto de desenvolvimento, concentrados em Jest e dependências transitivas da toolchain NestJS/CLI. Não há severidades high/critical reportadas.
- A atualização sugerida pelo npm envolve mudança major do Jest/Nest CLI; não foi aplicada automaticamente para evitar quebra da suíte e da toolchain sem migração controlada. Revisar versões, changelogs e compatibilidade em tarefa dedicada antes da liberação.

## n8n local configuration gate — 27/11/2026

- A validação estática do Compose principal passou. A validação do Compose local do n8n foi bloqueada porque `N8N_ENCRYPTION_KEY` não está configurada no arquivo de ambiente local esperado.
- Não foi gerada nem substituída uma chave automaticamente: a chave de criptografia precisa ser persistente e protegida, pois trocá-la pode impedir a descriptografia das credenciais já armazenadas no n8n.
- Antes de iniciar o n8n, definir a chave por canal seguro, preservar sua custódia junto dos backups protegidos e validar o restore de credenciais. Nenhum container foi iniciado nesta verificação.

## Full validation baseline — 27/11/2026

- `npm run validate` concluiu com exit code 0 após as alterações de segurança: Prettier, ESLint, 68 suites Jest aprovadas (4 suites opcionais ignoradas), 695 testes aprovados (16 ignorados), E2E 6/6, build NestJS e `prisma validate`.
- `git diff --check` também concluiu sem erros. Avisos de Git sobre conversão futura LF/CRLF foram emitidos para arquivos modificados; não impediram a validação nem o diff check.
- A suíte PostgreSQL de integração não foi executada: o script aplica migrations ao banco isolado. Nenhuma migration ou escrita em banco foi realizada nesta rodada.
- Esta validação comprova formato, lint, testes automatizados disponíveis, build e schema Prisma; não substitui homologação de integrações reais, teste de carga, revisão LGPD, verificação de infraestrutura de produção ou recuperação de backup.

## Focused security regression run — 27/11/2026

- Reexecutados os testes de `MetaConversionsService`, `WhatsAppOutboxService`, `WhatsAppOutboxWorker`, `AdminLocalAccessGuard` e `AiUsagePricingService`: 5 suítes e 48 testes aprovados.
- `npm audit --omit=dev --audit-level=high` reportou 0 vulnerabilidades nas dependências de produção.
- `docker compose -f docker-compose.yml config --quiet` passou novamente. O worker WhatsApp permaneceu desativado durante os testes; nenhum envio real foi executado.
- Os testes de Meta confirmam consentimento, supressão CTWA, validação de confirmação de recebimento e ausência de persistência de corpos de erro upstream. A concorrência entre instâncias para Purchase ainda requer claim/lease atômica persistida e não está resolvida por esta validação.

## WhatsApp agent tool allowlist hardening — 27/11/2026

- Tool definitions are now emitted only for own properties of the static backend registry; inherited object properties (for example `toString` and `__proto__`) are ignored.
- Duplicate tool names in a runtime allowlist are removed before sending definitions to the model.
- Execution uses an own-property check before dispatch, preventing prototype-chain properties from being treated as registered tools.
- Regression coverage: `whatsapp-agent-tool-executor.service.spec.ts` validates inherited-name rejection and duplicate filtering. Focused Jest: 11/11 passed; ESLint passed.
- This is defense in depth: the active role permissions remain defined by the backend router, and tool arguments remain schema-restricted to empty objects.

## Meta CAPI error redaction — 27/11/2026

- Meta lead-event failures now pass through a bounded sanitizer before the error is persisted to `lastError` or written to application logs.
- The sanitizer redacts bearer credentials, `access_token`/`token` values, known key prefixes, email addresses and phone-like values; it also flattens control characters and caps the stored message at 450 characters.
- Regression test simulates a rejected network request containing credential-like values and verifies that persisted error text contains redaction markers rather than the original values.
- Focused Meta lead-event suite: 14/14 passed; Prettier and ESLint passed for the changed files.

## Meta lead-event claim fencing — 27/11/2026

- Each Meta lead-event claim now records one claim timestamp and uses that exact timestamp in conditional cancellation, success and retry updates.
- A worker whose five-minute claim was reclaimed cannot overwrite the newer worker's state using only the shared `PROCESSING` status; updates must still match the original claim timestamp.
- Regression coverage verifies the completion update uses the exact timestamp created by the claim. Meta lead-event suite: 15/15 passed; Prettier and ESLint passed.
- Limitation: the current schema has no dedicated random lease-token column for `MetaLeadEvent`. Timestamp fencing is a compatibility hardening step, not a substitute for a persisted UUID lease token plus migration. A narrow same-millisecond claim collision remains theoretically possible; full fencing remains a production-readiness item.

## Full project validation — 27/11/2026 (22:25 local)

- `npm run validate` completed with exit code 0 after the Meta claim-fencing changes.
- Prettier format check and ESLint passed.
- Jest: 68 suites passed, 4 optional suites skipped; 698 tests passed, 16 skipped.
- E2E: 6/6 passed.
- NestJS build passed; Prisma schema validation passed; `git diff --check` passed.
- PostgreSQL integration suites were not run because they perform database setup/migrations, which remain explicitly unauthorized.
- Git emitted LF/CRLF working-copy warnings only; no validation failure resulted.

## WhatsApp outbox ambiguous-delivery protection — 28/11/2026

- A recuperação automática de leases expiradas agora exige `providerMessageId` persistido. Uma mensagem cujo POST à Meta terminou em timeout/queda de conexão antes de persistir a resposta não é reenviada cegamente, pois a Meta pode já tê-la aceitado.
- Eventos ambíguos permanecem em `PROCESSING` e exigem reconciliação operacional antes de qualquer reenvio. Isso privilegia evitar mensagens duplicadas; não é um mecanismo automático de confirmação e requer runbook/alerta operacional antes de ativar o worker.
- Mensagens com ID Meta confirmado continuam elegíveis à recuperação e reconciliação local sem novo POST.
- Teste de regressão verifica que somente registros com `providerMessageId` são recuperados. Não houve migration nem alteração de schema.

- Validação completa após esta proteção: Prettier, ESLint, 68 suítes Jest aprovadas (4 opcionais ignoradas), 699 testes aprovados (16 ignorados), E2E 6/6, build NestJS e `prisma validate`; `git diff --check` passou. A suíte PostgreSQL de integração não foi executada porque aplica migrations.

## CRM input hardening and diagnostic redaction — 28/11/2026

- `LeadService.capture` now rejects non-object/array payloads and fields outside the explicit capture allowlist before opening a transaction, preventing mass assignment of internal CRM state and consent timestamps.
- Lead follow-up scheduling and updates now enforce request allowlists; scheduled timestamps must be valid future ISO 8601 values with an explicit timezone.
- Admin endpoints for human WhatsApp replies and lead status changes reject arrays, malformed objects and unexpected fields before invoking application services or persistence.
- Health endpoints declare `Cache-Control: no-store, no-cache, must-revalidate` and `Pragma: no-cache` to prevent intermediaries from caching operational state.
- Queue diagnostic sanitization now flattens control characters and redacts email addresses in addition to bearer credentials, API tokens and phone numbers, reducing PII leakage and log-line injection risk.
- Regression tests cover allowlist rejection, explicit timezone validation, health response cache metadata and diagnostic redaction. Focused validation status is recorded after the current run completes.

## Evolução de Segurança, Cofre AES-256-GCM, RBAC, SSRF e Governança LGPD — 28/11/2026

- **Cofre de Credenciais AES-256-GCM e Rotação de Chaves**:
  - Implementado `CredentialCryptoService` com AES-256-GCM, IV aleatório de 96 bits, Auth Tag de 128 bits, derivação HKDF-SHA256 e AAD contextual (`tenantId + category + providerKey + fieldName + keyVersion`).
  - Quando `CREDENTIALS_MASTER_KEY` não está configurada fora do banco, o sistema bloqueia (fail-closed) qualquer gravação de segredo com instruções explícitas de configuração, sem jamais gerar chave efêmera em memória.
  - Endpoints administrativos retornam apenas máscaras (`sk-****1234`, `whsec_****5678`) e nunca permitem leitura reversa da chave salva.
- **Proteção Anti-SSRF (`validateExternalEndpointUrl`)**:
  - Todos os endpoints configuráveis (IA, Meta, Stripe URLs, n8n, SMTP, S3, Analytics, Monitoramento) exigem HTTPS, proíbem credenciais embutidas (userinfo) e bloqueiam loopback (`127.0.0.0/8`, `::1`, `localhost`), redes privadas RFC 1918 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), link-local e endpoints de metadados de nuvem (`169.254.169.254`, `100.100.100.200`, `metadata.google.internal`, `fd00:ec2::254`, IPv4-mapped IPv6 `::ffff:169.254.169.254`) e TLDs internos (`.internal`, `.local`, `.lan`, `.corp`).
- **Controle de Acesso RBAC (`AdminRbacGuard`) e Isolamento Multi-Tenant**:
  - Hierarquia formal de perfis: `VIEWER` (10), `AUDITOR` (20), `OPERATOR` (30), `ADMIN` (40) e `SUPER_ADMIN` (50).
  - Operações críticas (salvar credenciais, trocar provedor principal, rollback, exportar dados LGPD) exigem `ADMIN` ou `SUPER_ADMIN`; rotação de chaves mestras e anonimização/expurgo LGPD exigem `SUPER_ADMIN`.
  - Falhas de autorização alimentam o contador `securityAuthMetrics` e disparam o alerta operacional `security.auth_failures`.
- **Resolução dos Riscos de Concorrência em Filas e CAPI**:
  - `MetaConversionsService`: reserva atômica compare-and-swap antes do POST à Meta CAPI, eliminando race condition de `Purchase` duplicado entre instâncias.
  - `MetaLeadEventsService`: lease UUID persistida (`leaseToken`) e fencing token validado em todas as transições de estado (`PROCESSING -> SENT / RETRY / FAILED / CANCELLED`).
  - `WhatsAppOutboxService`: fluxo transacional `Serializable` de reconciliação para entregas ambíguas (`CONFIRMED_SENT`, `RETRY`, `CANCEL`) e alerta crítico `whatsapp.outbox_ambiguous`.
- **Motor de Governança LGPD (`LgpdGovernanceService`)**:
  - Política formal de finalidades, bases legais e prazos de retenção (`GET /api/v1/admin/lgpd/policy`).
  - Validador determinístico de compartilhamento externo (`evaluateExternalSharing`) que bloqueia qualquer envio de dados de saúde/lesão (Art. 11 LGPD) ou titulares em opt-out.
  - Portabilidade e exportação auditada dos dados do titular (`POST /api/v1/admin/lgpd/export`).
  - Anonimização irreversível de PII (`POST /api/v1/admin/lgpd/anonymize`) preservando pedidos fiscais obrigatórios (Art. 16, I LGPD), encerrando conversas e cancelando follow-ups/outbox pendentes.
  - Rotina de retenção e expurgo com modo `dryRun` e execução auditada (`POST /api/v1/admin/lgpd/retention/run`).
