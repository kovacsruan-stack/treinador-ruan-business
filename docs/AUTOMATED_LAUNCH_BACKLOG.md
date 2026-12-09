# Backlog de lanÃ§amento automatizado â€” Treinador Ruan Business

Data da auditoria: 25/11/2026
Produto inicial: Treino Essencial â€” R$ 27,90, pagamento Ãºnico.
Objetivo: jornada de venda, pagamento, triagem, seleÃ§Ã£o, acesso e entrega sem tarefas manuais por venda.

## 1. Diretriz operacional

O fluxo normal deve ser 100% automatizado. O responsÃ¡vel pelo negÃ³cio nÃ£o deve conferir pedidos, copiar links, atribuir protocolos, enviar mensagens ou reconciliar pagamentos individualmente.

TrÃªs classes de execuÃ§Ã£o:

1. AutomÃ¡tico: identidade verificada, pagamento confirmado, triagem elegÃ­vel, protocolo selecionado, acesso concedido e entrega confirmada.
2. RecuperaÃ§Ã£o automÃ¡tica: retries idempotentes, reconciliaÃ§Ã£o de webhooks, reprocessamento seguro e alertas.
3. ExceÃ§Ã£o humana: somente ambiguidade tÃ©cnica, risco, fraude/disputa, reclamaÃ§Ã£o, questÃ£o clÃ­nica ou indisponibilidade prolongada. O sistema deve notificar e agrupar exceÃ§Ãµes.

AprovaÃ§Ã£o Ãºnica da matriz de elegibilidade e das regras de treino continua necessÃ¡ria. NÃ£o automatizar decisÃµes tÃ©cnicas ainda nÃ£o aprovadas. Depois da aprovaÃ§Ã£o, os casos cobertos devem ser processados sem intervenÃ§Ã£o por aluno.

## 2. EvidÃªncias do estado atual

- API local /api/v1/health/ready respondeu HTTP 200.
- Latest validation 25/11: 403 unit tests passed, 6 skipped; 5 E2E; 6 PostgreSQL integration tests; build, lint, format and Prisma validation passed.
- Isolated test database: 23 migrations applied. Development database: two new CRM/AI migrations pending. No production migration was run.
- CHECKOUT_ENABLED=false.
- Produtos Essencial, Clube e Premium estÃ£o DRAFT.
- 16 versÃµes MFIT estÃ£o APPROVED, mas DRAFT e isCurrent=false.
- Zero vÃ­nculos ProductProtocol para o Essencial.
- 16 ProductProtocolAccess pertencem ao Clube.
- Nenhum pedido, triagem, acesso de cliente, conversa ou item de conhecimento no banco local auditado.
- Stripe, Meta, URLs pÃºblicas e Pixel/CAPI nÃ£o estavam configurados no .env local. A presenÃ§a da chave OpenAI foi confirmada sem ler seu valor.
- NÃ£o foi confirmado commit, push, deploy ou homologaÃ§Ã£o externa.
- Landing page: public/index.html, public/assets/site.css e public/assets/site.js.
- RepositÃ³rio sem histÃ³rico de commits; arquivos nÃ£o rastreados na auditoria.

## 3. Invariantes de seguranÃ§a e negÃ³cio

- Primeiro lanÃ§amento: somente TREINO-ESSENCIAL.
- PreÃ§o vem do backend; nunca confiar em valor enviado pelo browser.
- Pagamento confirmado por webhook Stripe autenticado, nÃ£o pela pÃ¡gina de sucesso.
- Nenhum acesso antes do pagamento confirmado.
- IdempotÃªncia em checkout, webhook, triagem, seleÃ§Ã£o, acesso e mensagens.
- Selecionar somente versÃ£o publicada, atual, elegÃ­vel e vinculada ao produto.
- NÃ£o inferir frequÃªncia semanal de ABC/ABCD/ABCDE ou da quantidade de sessÃµes do PDF.
- Dados de saÃºde/lesÃ£o fora de analytics de marketing e do contexto do provedor de IA.
- Nunca expor chaves internas no frontend.
- Checkout, credenciais live, mensagens reais, campanhas e deploy continuam desligados atÃ© autorizaÃ§Ã£o explÃ­cita.
- Clube e Premium permanecem fora do catÃ¡logo pÃºblico inicial.

## 4. Backlog P0 â€” obrigatÃ³rio para lanÃ§amento automatizado

### P0.1 â€” CatÃ¡logo, matriz e publicaÃ§Ã£o controlada

Arquivos:

- docs/ESSENTIAL_PROTOCOL_MATRIX.md, docs/DECISIONS.md
- src/modules/catalog/domain/protocol-classification.ts
- src/modules/catalog/domain/weekly-distribution.policy.ts
- src/modules/catalog/application/protocol-versioning.service.ts
- src/modules/catalog/application/catalog.service.ts
- src/modules/catalog/infrastructure/prisma-catalog.repository.ts
- src/modules/catalog/presentation/protocol-versioning.controller.ts
- prisma/schema.prisma

Tarefas:

- [ ] Finalizar elegibilidade por objetivo, local, experiÃªncia e dias de treino.
- [ ] Resolver classificaÃ§Ã£o AdaptaÃ§Ã£o/Iniciante e divergÃªncia HPA-009.
- [ ] Definir frequÃªncia semanal autorizada por protocolo; os PDFs atuais nÃ£o informam essa frequÃªncia.
- [ ] Homologar distribuiÃ§Ã£o/recuperaÃ§Ã£o Fullbody e divisÃµes rotativas.
- [ ] Validar URL MFIT, versÃ£o, status, trilha e critÃ©rios.
- [ ] Criar publicaÃ§Ã£o em lote com dry-run, allowlist explÃ­cita, transaÃ§Ã£o e auditoria.
- [ ] Publicar apenas protocolos aprovados para o Essencial e criar seus vÃ­nculos.
- [ ] Bloquear publicaÃ§Ã£o se houver metadado obrigatÃ³rio ausente ou contraditÃ³rio.

Aceite: versÃµes elegÃ­veis publicadas e atuais, vÃ­nculos do Essencial conferidos, testes de todas as combinaÃ§Ãµes, nenhum acesso para combinaÃ§Ã£o invÃ¡lida. Clube/Premium continuam DRAFT.

DependÃªncia: aprovaÃ§Ã£o Ãºnica do treinador sobre matriz e frequÃªncia. NÃ£o Ã© trabalho manual por venda.

Implementado nesta continuidade: `publishVersion` agora bloqueia a publicaÃ§Ã£o de protocolo legado quando o mapa de sessÃµes ainda contÃ©m `reviewRequired=true` ou nÃ£o cobre a quantidade de sessÃµes classificada. A validaÃ§Ã£o ocorre antes de alterar versÃ£o atual, ativar protocolo legado, migrar acessos ou gravar auditoria. Teste de regressÃ£o cobre o bloqueio. Isso nÃ£o homologa os mapas nem libera publicaÃ§Ã£o.

### P0.2 â€” Identidade e proteÃ§Ã£o de checkout sem OTP

Arquivos:

- src/modules/checkout/application/checkout.service.ts
- src/modules/checkout/presentation/checkout.controller.ts
- src/modules/checkout/presentation/dto/create-checkout.dto.ts
- src/modules/triage/presentation/essential-triage.controller.ts
- src/modules/triage/presentation/essential-triage.dto.ts
- src/modules/whatsapp-access/application/whatsapp-access.service.ts
- src/modules/whatsapp-access/application/conversation-orchestrator.service.ts
- src/main.ts, docs/API_SECURITY_MATRIX.md, docs/SECURITY_OPERATIONS.md

Tarefas:

- [x] NÃ£o exigir OTP no onboarding pÃ³s-compra: a posse do telefone Ã© validada quando o cliente envia a mensagem com token assinado pelo WhatsApp correspondente ao telefone do pedido.
- [ ] Rate limiting distribuÃ­do em checkout, triagem e endpoints sensÃ­veis; idempotÃªncia nÃ£o substitui proteÃ§Ã£o contra abuso.
- [ ] WAF/ingress HTTPS, limite de payload, proteÃ§Ã£o contra bots e restriÃ§Ã£o de rotas internas.
- [x] `Idempotency-Key` UUID v4 obrigatÃ³ria no checkout pÃºblico; chave Ãºnica e fingerprint HMAC do payload persistidos no pedido; retries recuperam a mesma Stripe Session e payload divergente recebe 409.
- [ ] Consentimentos transacionais e de marketing separados.

Aceite: a associaÃ§Ã£o ao atendimento sÃ³ Ã© liberada apÃ³s validaÃ§Ã£o do token assinado e correspondÃªncia do telefone remetente; tokens expirados/invÃ¡lidos sÃ£o rejeitados; abuso recebe 429; rotas internas nÃ£o sÃ£o pÃºblicas; retry nÃ£o cria pedido duplicado.

### P0.3 â€” Stripe TEST e ciclo financeiro

Arquivos:

- src/modules/checkout/application/checkout.service.ts
- src/modules/stripe-webhooks/application/stripe-webhook.service.ts
- src/modules/stripe-webhooks/presentation/stripe-webhook.controller.ts
- src/modules/stripe-webhooks/application/stripe-webhook.postgres.integration.spec.ts
- docs/stripe-webhooks.md, docs/RELEASE_CHECKLIST.md

Tarefas:

- [ ] Configurar Stripe TEST e preÃ§o Ãºnico de R$ 27,90.
- [ ] Homologar assinatura do webhook, raw body, duplicidade e eventos fora de ordem.
- [ ] Testar pagamento aprovado, pendente, expirado, falha assÃ­ncrona, reembolso parcial/integral e disputa.
- [ ] Criar reconciliaÃ§Ã£o automÃ¡tica Stripe â†” pedidos locais.
- [ ] Mover efeitos pÃ³s-pagamento para outbox/worker durÃ¡vel.
- [ ] Garantir transiÃ§Ãµes monotÃ´nicas: evento antigo nÃ£o reativa acesso bloqueado.
- [ ] Alertar divergÃªncias e eventos em dead-letter.

Aceite: cenÃ¡rios de teste aprovados; webhook duplicado nÃ£o duplica pedido/acesso; falhas transitÃ³rias recuperam; reembolso/disputa revoga acesso; reconciliaÃ§Ã£o identifica pedidos pagos sem conclusÃ£o.

### P0.4 â€” Jornada e triagem automÃ¡ticas

Arquivos:

- src/modules/triage/application/essential-triage.service.ts
- src/modules/triage/domain/essential-triage.policy.ts
- src/modules/triage/infrastructure/prisma-essential-triage.repository.ts
- src/modules/triage/presentation/essential-triage.controller.ts
- src/modules/catalog/application/catalog.service.ts
- src/modules/stripe-webhooks/application/stripe-webhook.service.ts
- prisma/schema.prisma

Tarefas:

- [ ] Pagamento confirmado cria jornada e solicita triagem automaticamente.
- [ ] Link de triagem com token Ãºnico, expiraÃ§Ã£o e proteÃ§Ã£o contra terceiros.
- [ ] Validar respostas obrigatÃ³rias, consistÃªncia e domÃ­nios.
- [ ] Selecionar protocolo deterministicamente, usando polÃ­tica fail-closed.
- [ ] Sem protocolo elegÃ­vel: abrir exceÃ§Ã£o estruturada e alertar; nunca aproximar/inventar seleÃ§Ã£o.
- [ ] Persistir versÃ£o da regra, decisÃ£o e correlaÃ§Ã£o.
- [ ] Retry retoma a jornada sem duplicar seleÃ§Ã£o/acesso.
- [ ] Lembretes automÃ¡ticos para triagem incompleta, com consentimento e opt-out.

Aceite: caso elegÃ­vel percorre a jornada sem operador; triagem incompleta nÃ£o libera acesso; casos nÃ£o elegÃ­veis geram alerta; retries sÃ£o idempotentes e decisÃ£o auditÃ¡vel.

### P0.5 â€” Entrega MFIT e worker resiliente

Arquivos:

- src/modules/triage/application/essential-triage.service.ts
- src/modules/triage/infrastructure/prisma-essential-triage.repository.ts
- src/modules/whatsapp-access/application/whatsapp-outbox.service.ts
- src/modules/whatsapp-access/application/meta-whatsapp-delivery-status.service.ts
- scripts/process-whatsapp-outbox.ps1
- docs/WHATSAPP_CONVERSATION.md

Tarefas:

- [ ] Estados de entrega PENDING, PROCESSING, DELIVERED, RETRYING e FAILED/DEAD.
- [ ] Enviar MFIT sÃ³ apÃ³s protocolo selecionado e acesso concedido.
- [ ] Outbox transacional e chave idempotente por pedido/versÃ£o/destinatÃ¡rio.
- [ ] Validar domÃ­nio do link.
- [ ] Reconciliar callbacks Ã³rfÃ£os e eventos de entrega.
- [ ] Worker persistente com lock/lease, retry exponencial, jitter, dead-letter e recuperaÃ§Ã£o apÃ³s restart.
- [ ] Reprocessamento seguro e alerta de entrega parada.
- [ ] Mensagem automÃ¡tica de confirmaÃ§Ã£o e instruÃ§Ãµes de acesso.

Aceite: entrega sem intervenÃ§Ã£o; retry nÃ£o duplica mensagem; falha transitÃ³ria recupera; falha permanente alerta; health check e mÃ©tricas do worker disponÃ­veis.

### P0.6 â€” WhatsApp e Ruan IA em operaÃ§Ã£o

Arquivos:

- src/modules/whatsapp-access/application/meta-whatsapp-webhook.service.ts
- src/modules/whatsapp-access/application/meta-whatsapp-delivery-status.service.ts
- src/modules/whatsapp-access/application/whatsapp-ai.service.ts
- src/modules/whatsapp-access/application/treinador-ruan-prompt.builder.ts
- src/modules/whatsapp-access/application/conversation-orchestrator.service.ts
- src/modules/whatsapp-access/application/whatsapp-outbox.service.ts
- src/modules/whatsapp-access/presentation/meta-whatsapp-webhook.controller.ts
- src/modules/whatsapp-access/presentation/whatsapp-admin.controller.ts
- docs/WHATSAPP_CONVERSATION.md, docs/RUAN_IA_TRAINING_BLUEPRINT.md

Tarefas:

- [ ] Configurar Meta App, WABA, nÃºmero, token, App Secret e webhook de teste.
- [ ] Homologar challenge, HMAC, inbound e callbacks.
- [ ] Templates aprovados para mensagens fora da janela de 24h.
- [ ] Worker e reconciliaÃ§Ã£o de callbacks em execuÃ§Ã£o monitorada.
- [ ] Publicar base de conhecimento comercial aprovada e versionada.
- [ ] IA recebe contexto factual do backend, nunca infere pagamento, preÃ§o ou entrega.
- [ ] Timeout, limite de custo, rate limit, fallback e circuit breaker.
- [ ] Preservar opt-out, handoff e pausa de automaÃ§Ã£o.
- [ ] ExceÃ§Ãµes geram notificaÃ§Ã£o; nÃ£o exigir monitoramento contÃ­nuo.
- [ ] NÃ£o incluir dados de saÃºde/lesÃ£o em prompts ou analytics.

Aceite: mensagens homologadas; templates respeitam janela; opt-out Ã© respeitado; IA nÃ£o inventa aÃ§Ãµes; temas clÃ­nicos/reclamaÃ§Ãµes sÃ£o escalados; falhas de provedor recuperÃ¡veis.

### P0.7 â€” Legal, privacidade e consentimentos

Arquivos:

- public/index.html, public/assets/site.js
- src/modules/checkout/presentation/dto/create-checkout.dto.ts
- docs/SECURITY_OPERATIONS.md
- novas pÃ¡ginas /termos, /privacidade e /reembolso

Tarefas:

- [ ] Publicar termos, privacidade e cancelamento/reembolso.
- [ ] Identificar responsÃ¡vel e canal de contato.
- [ ] Explicar escopo do produto: protocolo existente, sem customizaÃ§Ã£o individual ou acompanhamento contÃ­nuo.
- [ ] Separar consentimento transacional e marketing.
- [ ] Documentar retenÃ§Ã£o, exclusÃ£o, operadores e direitos LGPD.
- [ ] Criar processo de solicitaÃ§Ã£o de acesso/exclusÃ£o.
- [ ] Bloquear cookies nÃ£o essenciais antes do consentimento.
- [ ] NÃ£o enviar respostas de triagem para Meta/analytics.

Aceite: pÃ¡ginas acessÃ­veis; consentimentos separados e versionados; cookies bloqueados atÃ© consentimento; condiÃ§Ãµes comerciais claras antes do checkout.

### P0.8 — Observabilidade e fila de exceções

Arquivos:

- `src/shared/presentation/middleware/request-context.middleware.ts`
- `src/shared/infrastructure/observability/http-metrics.registry.ts`
- `src/modules/operations-alerts/`
- `src/modules/admin/admin.controller.ts`
- `public/admin.html` e `public/assets/admin.js`
- `docs/OPERATIONS_RUNBOOKS.md` e `docs/SECURITY_OPERATIONS.md`

Tarefas:

- [x] Logs HTTP estruturados com `correlationId`/`requestId`, método, rota-base, status e duração; sem query string, headers ou payloads sensíveis.
- [x] Monitorar pagamento sem jornada, triagem parada, entrega parada, Outbox DEAD/FAILED, webhook órfão por amostra e divergências de checkout.
- [x] Alertas persistidos e deduplicados em `AuditLog`, com severidade, motivo, contagem, correlação, reconhecimento e resolução automática.
- [x] Canal operacional local autorizado: painel administrativo loopback, protegido pelo `AdminLocalAccessGuard`.
- [x] Painel mínimo de pedidos, pagamentos, triagens, entregas, falhas, exceções, HTTP e custo/consumo de IA.
- [x] Monitorar uptime do processo, memória, latência média/máxima, taxa de erros, filas e custo de IA.
- [ ] Configurar canal externo de alerta somente após aprovação do destino, credencial, política de retries e proteção SSRF.
- [ ] Formalizar SLOs e retenção após baseline de produção e revisão LGPD.
- [ ] Automatizar backup periódico e testar restore isolado com RPO/RTO aprovados.
- [x] Documentar runbooks de incidente, reconhecimento e reprocessamento sem replay automático.

Aceite parcial no código: exceções monitoradas geram registro correlacionado e visível no painel local; deduplicação evita ruído e condições resolvidas são encerradas. A entrega integral do macrobloco depende de canal fora de banda aprovado, SLO/retention formal e backup/restore periódico testado.

### P0.9 â€” E2E, CI/CD e release

Arquivos:

- test/, package.json
- docs/RELEASE_CHECKLIST.md, docs/API_SECURITY_MATRIX.md, docs/SECURITY_OPERATIONS.md
- .github/workflows/ (criar se ausente)

Tarefas:

- [ ] E2E da jornada completa com Stripe TEST e webhook assinado.
- [ ] Testar duplicidade, eventos fora de ordem, concorrÃªncia, retry e falha de provedor.
- [ ] Testar token de onboarding, vÃ­nculo do telefone remetente, rate limiting, autorizaÃ§Ã£o, opt-out e rotas internas.
- [ ] Smoke tests pÃ³s-deploy sem cobranÃ§a real.
- [ ] CI: lint, testes, cobertura, build, Prisma validate e migrations.
- [ ] Deploy com aprovaÃ§Ã£o, secrets e rollback.
- [ ] Atualizar checklist com evidÃªncias reais e contagens atuais.
- [ ] Criar baseline Git com commits auditÃ¡veis.

Aceite: E2E cobre jornada; CI bloqueia release defeituoso; rollback testado; nenhum segredo no Git/frontend; deploy nÃ£o ativa checkout/campanhas sozinho.

## 5. Fases e gates

| Fase | Entrega                                                 | Gate                              |
| ---- | ------------------------------------------------------- | --------------------------------- |
| A    | Matriz, publicaÃ§Ã£o e vÃ­nculos Essencial              | Matriz aprovada e reproduzÃ­vel   |
| B    | VÃ­nculo do telefone, seguranÃ§a pÃºblica e Stripe TEST | Compra teste e webhooks aprovados |
| C    | Triagem e seleÃ§Ã£o automÃ¡tica                         | Casos elegÃ­veis sem operador     |
| D    | MFIT, WhatsApp e workers                                | Entrega/retry/alertas aprovados   |
| E    | Legal, observabilidade e E2E                            | Checklist de homologaÃ§Ã£o        |
| F    | ProduÃ§Ã£o e lanÃ§amento                                | AutorizaÃ§Ã£o explÃ­cita          |

## 6. Adiar sem bloquear lanÃ§amento

- Clube e Consultoria Premium.
- App mobile.
- BI avanÃ§ado e dashboards executivos.
- A/B testing e Ruan Intelligence completo.
- Fine-tuning, vector database/RAG complexo e microserviÃ§os.
- Franquia, white-label e expansÃ£o internacional.
- RecuperaÃ§Ã£o agressiva de carrinho e campanhas automatizadas.

Registrar eventos mÃ­nimos desde o primeiro dia; adiar apenas anÃ¡lise avanÃ§ada e experimentaÃ§Ã£o.

## 7. PrÃ³xima execuÃ§Ã£o tÃ©cnica

Executar Fase A localmente: auditar metadados obrigatÃ³rios, completar validaÃ§Ãµes, criar preview/dry-run de publicaÃ§Ã£o em lote, preparar vÃ­nculos do Essencial sem gravar, e criar testes de regras. Apresentar divergÃªncias e solicitar aprovaÃ§Ã£o Ãºnica antes de publicar de fato.

NÃ£o habilitar CHECKOUT_ENABLED, nÃ£o usar credenciais live, nÃ£o enviar mensagens reais, nÃ£o cobrar, nÃ£o publicar oferta ou fazer deploy sem autorizaÃ§Ã£o explÃ­cita.

## 8. CritÃ©rio de sucesso

Um comprador novo deve acessar a landing page, informar o telefone que usarÃ¡ no WhatsApp, pagar, receber triagem, responder, obter seleÃ§Ã£o elegÃ­vel automÃ¡tica, receber acesso MFIT e iniciar o atendimento pelo WhatsApp com token assinado e validaÃ§Ã£o do nÃºmero remetente.

O responsÃ¡vel recebe apenas indicadores e alertas de exceÃ§Ã£o, sem tarefas repetitivas por venda.

DefiniÃ§Ã£o de pronto inicial: 10 compras sintÃ©ticas consecutivas em homologaÃ§Ã£o, incluindo retries e eventos duplicados, sem intervenÃ§Ã£o nos casos elegÃ­veis, sem duplicidade de cobranÃ§a/acesso/mensagem e com todas as exceÃ§Ãµes notificadas. Ã‰ critÃ©rio operacional inicial, nÃ£o garantia estatÃ­stica de ausÃªncia de falhas.

## ExecuÃ§Ã£o tÃ©cnica adicional â€” 25/11/2026

ConcluÃ­do localmente, sem ativar serviÃ§os externos:

- Criado scripts/audit-essential-catalog.ts e o comando npm run catalog:essential:preflight, com consulta somente leitura e saÃ­da bloqueante para inconsistÃªncias.
- Criado docs/RELEASE_GATE.md com critÃ©rios de liberaÃ§Ã£o e comandos de validaÃ§Ã£o.
- Criado workflow .github/workflows/ci.yml para instalar dependÃªncias, gerar Prisma Client, validar schema, executar lint, testes unitÃ¡rios, E2E e build.
- Endurecido ProtocolVersioningService.publishVersion: sÃ³ publica versÃµes em rascunho; quando a versÃ£o estÃ¡ vinculada a um protocolo legado, exige aprovaÃ§Ã£o e consistÃªncia dos metadados entre protocolo, sÃ©rie e classificaÃ§Ã£o; ativa o protocolo legado dentro da mesma transaÃ§Ã£o.
- Acrescentados testes para ativaÃ§Ã£o transacional, divergÃªncia de classificaÃ§Ã£o e bloqueio de republicaÃ§Ã£o.

ValidaÃ§Ã£o local executada apÃ³s as alteraÃ§Ãµes:

- Lint: aprovado.
- Testes unitÃ¡rios: 38 suÃ­tes aprovadas, 307 testes aprovados, 2 ignorados; 1 suÃ­te ignorada.
- E2E: 3 testes aprovados.
- Build NestJS: aprovado.
- Prisma schema: vÃ¡lido.
- git diff --check: aprovado.

O preflight continua identificando bloqueios reais no banco. Nenhum protocolo foi publicado, nenhum vÃ­nculo de produto foi criado e nenhum dado comercial foi alterado.

## AutomaÃ§Ã£o de triagem â€” implementaÃ§Ã£o local

- Criado o matcher determinÃ­stico em src/modules/triage/domain/essential-protocol-matcher.ts.
- O matcher sÃ³ seleciona uma correspondÃªncia Ãºnica: produto vinculado Ã  sÃ©rie, objetivo, local, experiÃªncia/nÃ­vel tÃ©cnico, divisÃ£o solicitada, versÃ£o atual publicada e aprovada, URL MFIT permitida, mapa de sessÃµes homologado e polÃ­tica semanal aprovada.
- A triagem paga tenta a seleÃ§Ã£o automaticamente apÃ³s o envio e tenta novamente em reenvios idempotentes enquanto estiver aguardando protocolo.
- Quando existe exatamente uma correspondÃªncia, a concessÃ£o de acesso MFIT e a mudanÃ§a da triagem para MATCHED acontecem na mesma transaÃ§Ã£o, com auditoria.
- Quando nÃ£o hÃ¡ protocolo elegÃ­vel ou hÃ¡ ambiguidade, a triagem permanece AWAITING_PROTOCOL e registra ESSENTIAL_PROTOCOL_AUTO_MATCH_PENDING. NÃ£o concede acesso parcial.
- A rota administrativa de atribuiÃ§Ã£o foi endurecida para nÃ£o contornar o matcher nem atribuir protocolo nÃ£o vinculado ao produto.

A base atual ainda nÃ£o satisfaz os critÃ©rios de publicaÃ§Ã£o: o Treino Essencial nÃ£o possui sÃ©ries vinculadas e todos os mapas de sessÃ£o exigem homologaÃ§Ã£o. Por isso, a automaÃ§Ã£o estÃ¡ implementada em cÃ³digo, mas nÃ£o atribui nenhum dos protocolos atuais atÃ© que as aprovaÃ§Ãµes e vÃ­nculos estejam corretos.

## Validacao final apos a automacao â€” 25/11/2026

- Lint: aprovado.
- Testes unitarios: 39 suites aprovadas, 317 testes aprovados, 2 ignorados; 1 suite ignorada.
- E2E: 3 testes aprovados.
- Build NestJS: aprovado.
- Prisma schema: valido.
- Prettier nos arquivos alterados: aprovado.
- TypeScript do preflight: aprovado.
- Preflight de catalogo: 35 bloqueios e 16 avisos, codigo de saida 2 esperado.
- Nenhuma escrita no banco durante o preflight; nenhuma publicacao, cobranca, mensagem real ou implantacao executada.

O total de testes acima substitui a contagem anterior registrada neste documento.

## Bloco de observabilidade HTTP â€” 25/11/2026

- [x] Correlation ID seguro via `x-request-id`, com fallback UUID.
- [x] Log JSON de conclusÃ£o HTTP sem corpo, query string, credenciais, IP ou dados pessoais.
- [x] SeparaÃ§Ã£o entre liveness (`/health/live`) e readiness (`/health/ready`).
- [x] Testes unitÃ¡rios e E2E para middleware, health checks e checkout fail-closed.
- [ ] Evoluir para mÃ©tricas, tracing distribuÃ­do, dashboards e alertas.
- [ ] Configurar rate limiting/WAF distribuÃ­do no proxy de borda.

A instrumentaÃ§Ã£o local nÃ£o substitui controles de borda nem autoriza exposiÃ§Ã£o pÃºblica das rotas internas.

- [x] Stripe Checkout Session creation now supplies an idempotency key derived from the local order ID, so transport retries for that order do not create additional provider sessions.

## Post-purchase WhatsApp AI onboarding

- [x] Redirect successful Stripe Checkout to a customer success page.
- [x] Confirm payment against Stripe and local order before showing the CTA.
- [x] Issue a short-lived HMAC token bound to the order.
- [x] Validate token and sender phone at the WhatsApp webhook before AI handoff.
- [x] Reuse existing customer records for returning buyers without silently enabling marketing consent.
- [ ] Configure HTTPS success URL, token secret, public WhatsApp number and provider credentials.
- [ ] Run Stripe test-mode + Meta test-number end-to-end scenarios, including webhook delay, wrong sender phone, expired token, duplicate messages, refunds and chargebacks.
- [ ] Confirm the final production success page URL and WhatsApp destination number.

## Latest CRM/AI implementation status - 25/11/2026

- Public lead capture form and API record UTM/fbclid, optional contact details and explicit marketing consent.
- Leads are linked to checkout orders only when the contact matches; verified Stripe payment marks conversion.
- Internal CRM pipeline endpoints and four specialized AI roles are implemented.
- AI usage/cost ledger and protected usage aggregation are implemented.
- Local API process remains stopped after Prisma Client regeneration; restart only in a controlled local window.

#### Atualiza??o de engenharia ? fila Stripe dur?vel (25/11/2026)

- [x] Webhook verifica assinatura e persiste evento sanitizado em PENDING antes de responder HTTP.
- [x] Worker com claim PostgreSQL SKIP LOCKED, lease token, recupera??o de lease vencido, lote limitado, backoff exponencial com jitter e DEAD ap?s seis tentativas.
- [x] Transa??o financeira continua at?mica para pedido, jornada, acesso e auditoria; eventos j? processados n?o repetem a transa??o em retries de entrega Meta CAPI.
- [x] Testes focados Stripe/worker: 45/45; PostgreSQL isolado: 13/13; build NestJS, Prettier e lint dos arquivos alterados aprovados.
- [x] Migration 20261125110000_stripe_durable_webhook_queue aplicada e validada apenas no banco isolado treinador_ruan_test; banco principal permanece sem altera??o.
- [ ] Homologar assinatura, eventos fora de ordem, cen?rios de pagamento, reembolso/disputa e reconcilia??o com Stripe TEST.
- [ ] Implementar reconcilia??o Stripe?pedido e alertas autom?ticos de dead-letter/diverg?ncias.
- [x] Criar endpoint local protegido de sa?de da fila: contagem por estado, idade de pend?ncias e dead-letter recente sem expor payload/PII.
- [ ] N?o habilitar worker nem checkout antes de migration, credenciais de teste e homologa??o controlada.

#### Continua??o ? valida??o PostgreSQL e sa?de operacional (25/11/2026)

- [x] Corrigir BOM UTF-8 na migration Stripe ap?s a primeira aplica??o isolada revelar erro de parsing PostgreSQL; migration reaplicada com sucesso no banco treinador_ruan_test.
- [x] Atualizar teste de integra??o para o payload sanitizado completo armazenado na fila.
- [x] Testar claim concorrente de dois eventos com tokens de lease distintos e recupera??o de lease PROCESSING expirado.
- [x] Adicionar GET /api/v1/admin/operations/stripe-webhooks/queue, protegido pelo guard local, sem payload, PII, IDs externos ou erro bruto.
- [x] PostgreSQL integration suite: 13/13; migration isolada aplicada.
- [ ] Aplicar migration no banco principal somente em janela autorizada e ap?s backup; worker segue desabilitado.
- [ ] Stripe TEST e reconcilia??o financeira continuam bloqueadores externos.

#### Atualiza??o ? reconcilia??o local Stripe/pedidos (25/11/2026)

- [x] Relat?rio local somente leitura para pedidos pendentes com refer?ncia tempor?ria, pedidos pagos sem evid?ncia de auditoria CHECKOUT_PAID e diverg?ncias de sess?o registradas.
- [x] Amostras limitadas, indicadores de truncamento e sa?da sem payload de webhook/PII; achados classificados como REVIEW.
- [ ] Reconcilia??o remota com Stripe TEST, alertas autom?ticos e homologa??o dos eventos financeiros continuam pendentes.
- [ ] Smoke test do endpoint ap?s rein?cio controlado da API loopback.

#### Macrobloco 9 — prévia de publicação controlada (26/11/2026)

- [x] Criar endpoint administrativo POST /api/v1/admin/catalog/protocol-versions/publication-preview.
- [x] Exigir allowlist explícita de 1 a 50 UUIDs v4 únicos; rejeitar lista vazia, duplicada ou excessiva.
- [x] Consultar somente produto TREINO-ESSENCIAL, versões, séries e protocolos legados; sem comandos de escrita.
- [x] Validar status DRAFT, aprovação da versão e do protocolo legado, URL MFIT HTTPS/domínio permitido, coerência dos metadados e mapeamento de sessões homologado.
- [x] Exibir vínculos ProductProtocol candidatos e vínculos já existentes sem efetivá-los.
- [x] Reportar IDs inexistentes, bloqueios por versão e bloqueios globais; readyForPublication somente quando todos os critérios passarem.
- [x] Resposta declara READ_ONLY_DRY_RUN, publicationPerformed=false e databaseWrites=0.
- [x] Testes focados de validação da allowlist, resultado somente leitura, IDs ausentes e produto inexistente.
- [ ] Homologação técnica da matriz e frequências; não há autorização para publicar ou criar vínculos.

Resultado da prévia real (26/11/2026): 16 versões localizadas; 0 elegíveis; 16 bloqueadas; 16 vínculos candidatos e nenhum vínculo existente. Todos os mapas de sessões exigem homologação; CAS-001 também apresenta divergência de metadados. readyForPublication=false. A operação foi somente leitura, sem publicação ou escrita no banco.
