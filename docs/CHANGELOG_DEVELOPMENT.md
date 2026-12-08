# Changelog de Desenvolvimento e Evolução para Produção

**Data:** 28/11/2026  
**Branch:** `main` (`HEAD` preservado sem commits automáticos ou reset)  
**Objetivo:** Evolução completa do projeto **Treinador Ruan Business** para prontidão máxima de produção, cobrindo gerenciamento centralizado de integrações e credenciais, criptografia AES-256-GCM com rotação de chaves, configurações dinâmicas sem redeploy, governança avançada de provedores de IA, confiabilidade de filas com fencing tokens e reserva atômica, reconciliação de entregas ambíguas no WhatsApp, conformidade prática com LGPD, observabilidade e painel administrativo completo.

---

## Ciclo 1 — Auditoria Inicial, Inventário Técnico e Backups Seguros

- **Ações Executadas**:
  - Inspeção completa da árvore de arquivos, `git status`, branch `main` e `HEAD`.
  - Verificação segura das chaves presentes no `.env` (apenas nomes das variáveis, sem expor valores secretos).
  - Criação de backup integral pré-modificação em `backups/evolution-20261128/`.
  - Execução da linha de base de testes (baseline inicial: 705 testes unitários).

---

## Ciclo 2 — Confiabilidade de Filas, Eventos e Reconciliação (Seção 7)

- **Arquivos Modificados**:
  - `prisma/schema.prisma`
  - `prisma/migrations/20261128100000_integrations_fencing_lgpd/migration.sql`
  - `src/modules/meta-marketing/application/meta-lead-events.service.ts`
  - `src/modules/meta-marketing/application/meta-lead-events.service.spec.ts`
  - `src/modules/meta-marketing/application/meta-conversions.service.ts`
  - `src/modules/meta-marketing/application/meta-conversions.service.spec.ts`
  - `src/modules/whatsapp-access/application/whatsapp-outbox.service.ts`
  - `src/modules/whatsapp-access/application/whatsapp-outbox.delivery.spec.ts`
  - `src/modules/whatsapp-access/application/whatsapp-inbound-queue.service.ts`
  - `src/modules/whatsapp-access/application/whatsapp-commercial-concurrency.postgres.integration.spec.ts`
- **Funcionalidades Implementadas e Problemas Corrigidos**:
  - **Meta Lead Events (Lease UUID + Fencing Token)**: Implementada geração de `leaseToken` (`randomUUID()`) persistida no claim do lote e validada via `updateMany` (`where: { id, status: PROCESSING, leaseToken }`) em todas as transições (`PROCESSED`, `FAILED`, `IGNORED`, `PENDING`). Se um worker lento perder o lease para outro worker após expiração, sua escrita é rejeitada (`FENCING_TOKEN_LOST`), eliminando condições de corrida.
  - **Meta Conversions API Purchase (Reserva Atômica)**: Implementada reserva atômica compare-and-swap (`[META_PURCHASE_LEASE:<uuid>:<timestamp>]` via `prisma.order.updateMany`) antes da chamada HTTP externa à Meta Graph API, impedindo envios duplicados de eventos `Purchase` em execuções concorrentes sem exigir alteração destrutiva imediata na tabela `orders`.
  - **WhatsApp Outbox (Reconciliação de Entregas Ambíguas)**: Confirmado que timeouts ou quedas de rede pós-envio marcam a mensagem como `AMBIGUOUS` (`WHATSAPP_OUTBOX_AMBIGUOUS_DELIVERY`) sem reenvio automático cego. Criados os métodos `listAmbiguousDeliveries` e `reconcileAmbiguousDelivery` com suporte às decisões `CONFIRMED_SENT`, `RETRY` e `CANCEL`, integrados ao painel administrativo e aos alertas operacionais.
  - **Avaliação `@nestjs/outbox`**: Documentada decisão arquitetural em `docs/ARCHITECTURE.md` mantendo a implementação Prisma/PostgreSQL nativa para evitar segunda infraestrutura de filas e preservar o controle de estado `AMBIGUOUS`.

---

## Ciclo 3 — Segurança de Credenciais, SSRF, RBAC e Configurações Sem Redeploy (Seções 3, 4 e 5)

- **Arquivos Criados / Modificados**:
  - `src/modules/integrations/domain/credential-crypto.service.ts`
  - `src/modules/integrations/domain/url-security.validator.ts`
  - `src/modules/integrations/domain/integration-adapter.registry.ts`
  - `src/modules/integrations/application/integration-config.service.ts`
  - `src/modules/admin/admin-rbac.guard.ts`
  - `src/shared/infrastructure/config/environment.validation.ts`
  - `.env.example`
- **Funcionalidades Implementadas**:
  - **Criptografia AES-256-GCM em Repouso (`CredentialCryptoService`)**: Derivação HKDF-SHA256 com vínculo de contexto AAD (`tenantId:providerKey:secretField`), suporte a múltiplas versões de chave (`CREDENTIALS_MASTER_KEY_V1`, `V2`, `CREDENTIALS_ACTIVE_KEY_VERSION`), rotação online de segredos (`rotateAllSecrets`) e bloqueio fail-closed caso nenhuma chave mestra esteja configurada (nunca gera chaves efêmeras silenciosas).
  - **Mascaramento Irreversível na API**: Segredos nunca retornam em texto puro (`sk-****1234`); uma vez salvos, só podem ser substituídos por uma nova chave.
  - **Prevenção de SSRF (`validateExternalEndpointUrl`)**: Validação rigorosa de URLs exigindo HTTPS (exceto localhost quando explicitamente permitido em desenvolvimento), bloqueando credenciais embutidas na URL e rejeitando faixas IPv4/IPv6 privadas, loopback, link-local (`169.254.169.254`) e endpoints de metadata de cloud (`metadata.google.internal`, etc.).
  - **Registry e Adapters de Integração (`IntegrationAdapterRegistry`)**: Suporte nativo e extensível para OpenAI, Gemini, Groq, OpenRouter, provedores OpenAI-compatible dinâmicos, Meta WhatsApp Cloud API & Conversions API (com testes seguros em 5 escopos: `authentication`, `connectivity`, `permissions`, `webhook`, `test_event`), Stripe (teste sem cobrança e exigência de confirmação explícita `CONFIRM_STRIPE_LIVE_MODE` para ambiente `live`), n8n, SMTP, Email HTTP, Storage S3-compatible, Google APIs, Analytics e Monitoring.
  - **Configuração Dinâmica sem Redeploy (`IntegrationConfigService`)**: Persistência em banco com fallback auditado, cache em memória com invalidação imediata, versionamento incremental (`version`), controle de concorrência otimista (`expectedVersion`), histórico de revisões, rollback (`rollbackToVersion`), separação por tenant (`tenantId`) e distinção clara dos 5 portões (`Configurado`, `Conectado`, `Testado`, `Homologado`, `Ativo em produção`).
  - **RBAC Administrativo (`AdminRbacGuard`)**: Hierarquia `VIEWER`, `AUDITOR`, `OPERATOR`, `ADMIN` e `SUPER_ADMIN` com contabilização de falhas de autenticação/autorização para alertas de segurança.

---

## Ciclo 4 — Gestão Inteligente de Provedores de IA (Seção 6)

- **Arquivos Modificados**:
  - `src/modules/whatsapp-access/application/ai-provider.gateway.ts`
  - `src/modules/whatsapp-access/application/ai-provider.gateway.spec.ts`
- **Funcionalidades Implementadas**:
  - Registro e atualização dinâmica de provedores de IA (`upsertDynamicProvider`, `removeDynamicProvider`, `setPrimaryProvider`) sem necessidade de redeploy.
  - **Kill Switch Financeiro** (`setFinancialKillSwitch`) para bloqueio imediato de chamadas pagas de IA em caso de anomalia.
  - **Controle Multidimensional de Orçamento**: Limites configuráveis em BRL para orçamento diário, mensal, por cliente (`customerId`), por conversa (`conversationId`) e por provedor (`providerBudgetBrl`).
  - **Rate Limiting e Resiliência**: Controle de requisições por minuto (`RPM`) e tokens por minuto (`TPM`) por provedor, timeout global (25s), Circuit Breaker por provedor e retry com backoff exponencial + jitter para falhas transientes.
  - **Health Check Individual**: Método `checkProviderHealth(providerId)` avaliando configuração, orçamento, rate limit, circuit breaker e latência.
  - **Governança de Fallback e LGPD**: Seleção inteligente de provedores baseada em disponibilidade, prioridade, custo, latência e bloqueio estrito de fallback externo caso o compartilhamento de dados (`AI_FREE_PROVIDER_DATA_SHARING_APPROVED`) não esteja autorizado.

---

## Ciclo 5 — Governança Prática de LGPD e Observabilidade (Seções 8 e 10)

- **Arquivos Criados / Modificados**:
  - `src/modules/integrations/application/lgpd-governance.service.ts`
  - `src/modules/operations-alerts/application/operations-alerts.service.ts`
  - `src/modules/operations-alerts/operations-alerts.module.ts`
  - `src/modules/integrations/integrations.module.ts`
  - `src/app.module.ts`
- **Funcionalidades Implementadas**:
  - **Política Prática de Dados (`LgpdGovernanceService`)**:
    - Mapeamento formal de finalidades, bases legais (Art. 7º II, V, IX e Art. 16 I da LGPD) e prazos de retenção.
    - Guarda de compartilhamento externo (`evaluateExternalSharing`) verificando opt-out do titular, consentimento e autorização do provedor.
    - Exportação estruturada de dados do titular (`exportSubjectData` — Art. 18, II e V).
    - Anonimização e exclusão segura (`anonymizeOrDeleteSubject` — Art. 18, IV e VI), removendo PII de leads, conversas e perfil do cliente enquanto preserva registros fiscais de pedidos pagos por obrigação legal (Art. 16, I).
    - Execução de política de retenção (`executeRetentionPolicy`) com modo simulação (`dryRun=true`) e expurgo real (`dryRun=false`).
  - **Observabilidade e Alertas (`OperationsAlertsService`)**:
    - Novos alertas automáticos para entregas ambíguas do WhatsApp (`whatsapp.outbox_ambiguous`), falhas consecutivas de API (`api.consecutive_failures`), limite financeiro de IA atingido (`ai.financial_limit_reached`), token de integração inválido (`integration.invalid_token`), ausência de heartbeat de workers (`worker.heartbeat_missing`), crescimento de DLQ (`dlq.growing`), falhas de autenticação/RBAC (`security.auth_failures`) e falha de conexão com banco (`database.connection_failure`).

---

## Ciclo 6 — Painel Administrativo Enterprise e Testes Automatizados (Seções 9 e 11)

- **Arquivos Criados / Modificados**:
  - `src/modules/admin/admin.controller.ts`
  - `src/modules/admin/admin.module.ts`
  - `public/admin.html`
  - `public/assets/admin.css`
  - `public/assets/admin.js`
  - `src/modules/integrations/integrations-security-and-config.spec.ts`
- **Funcionalidades Implementadas**:
  - Evolução do painel administrativo responsivo com as **18 seções** solicitadas no menu lateral.
  - Área dedicada **Configurações > Integrações e APIs** com cards interativos, cadastro de novos provedores OpenAI-compatible sem alterar código, botões de testar conexão, salvar, editar, remover, definir como principal, histórico/rollback de versão e rotação de chaves.
  - **Dashboard de Saúde da Infraestrutura** exibindo os 5 portões de maturidade (`Configurado`, `Conectado`, `Testado`, `Homologado`, `Ativo em produção`), status de banco, filas, workers, webhooks e alertas ativos.
  - Criação da suíte `integrations-security-and-config.spec.ts` cobrindo AES-256-GCM, bloqueio sem chave mestra, rotação `v1 -> v2`, SSRF, isolamento multi-tenant, concorrência otimista, rollback, RBAC e fluxos LGPD.

---

## Ciclo 7 — Documentação Final e Validação Completa (Seções 14, 15 e 16)

- **Arquivos Criados / Atualizados**:
  - `docs/ARCHITECTURE.md`
  - `docs/API_INTEGRATIONS.md`
  - `docs/SECURITY_OPERATIONS.md`
  - `docs/CONFIGURATION_GUIDE.md`
  - `docs/PRODUCTION_READINESS.md`
  - `docs/CHANGELOG_DEVELOPMENT.md`
  - `docs/TEST_RESULTS.md`
- **Validação Final**:
  - Formatação Prettier, ESLint, TypeScript Build (`nest build`), Prisma Validate, 747 testes unitários, 16 testes de integração PostgreSQL, 6 testes E2E, `npm audit --omit=dev` e `docker compose config` 100% aprovados.

---

## Registro incremental — 28/11/2026 (checkpoint desta sessão)

**Projeto:** Treinador Ruan Business  
**Host:** `RUAN-NOTE`  
**Branch/HEAD:** `main` / `e0c9608a394af1b405f7d536bc4025ef6854d201` (revalidado neste checkpoint)  
**Regra de preservação:** repositório com muitas alterações pré-existentes; nenhuma limpeza, reset, stash, checkout destrutivo, commit ou push.

### Alterações realizadas nesta atualização

- Testes da Outbox de documento e da Outbox existente ajustados para validar o payload e os novos campos de persistência.
- Import de tipos OpenAPI corrigido para usar o ponto de exportação público de `@nestjs/swagger`; `npm run build` passou após essa correção.
- Formatação automática aplicada aos arquivos de lint afetados e pequenos ajustes nos testes e no OpenAPI.
- Este checkpoint passa a ser o padrão de continuidade: toda sessão com alterações deve acrescentar uma entrada datada ao changelog e atualizar o estado de continuidade, incluindo arquivos tocados, decisões, testes, riscos, pendências e operações não realizadas.

### Validações observadas

- Testes unitários completos: 70 suítes aprovadas, 4 ignoradas; 758 testes aprovados, 16 ignorados (resultado desta rodada, sujeito a nova execução após alterações futuras).
- Build NestJS: aprovado.
- `prisma validate`: aprovado.
- `git diff --check`: aprovado.
- ESLint global: **3 erros restantes** nesta última execução: 2 em `src/modules/whatsapp-access/application/whatsapp-outbox.document.spec.ts` e 1 em `src/shared/infrastructure/http/openapi-document.ts`. A execução anterior tinha 12 erros; os ajustes reduziram o total, mas o lint ainda não está aprovado.
- `prisma generate` permanece pendente devido ao bloqueio EPERM do arquivo DLL em uso; não foi interrompida a aplicação.

### Estado funcional e riscos

- Suporte a documento foi parcialmente implementado na Outbox; ainda requer revisão e homologação do payload Meta.
- A sequência de entrega MFIT → PDF ainda não está garantida por dependência explícita. Não ativar esse fluxo até implementar ordenação/idempotência robustas.
- PDF ainda ausente em `public/assets/guia-acesso-aluno.pdf`; cópia do arquivo de origem iCloud excedeu o timeout. Não existe URL pública validada.
- Migration `20261128130000_whatsapp_outbox_documents` criada, mas não aplicada em banco algum.
- Nenhum worker ativado, envio WhatsApp real, cobrança, deploy, restart ou alteração de flags comerciais.

### Próximas ações prioritárias

1. Resolver os 3 erros de lint e executar novamente lint, build e testes.
2. Revisar o serviço Outbox e seus testes de idempotência/compatibilidade; validar payload `document` com HTTP mockado.
3. Implementar ordenação transacional MFIT antes do PDF.
4. Transferir o PDF por método confiável, validar SHA-256/tamanho e confirmar domínio HTTPS.
5. Regenerar Prisma Client em janela segura e validar migration somente em banco de teste isolado.
6. Executar homologação ponta a ponta sem ativar produção até autorização expressa.

### Guardrails mantidos

- Não tocar na landing page nem nos assets dela.
- Não exibir segredos ou conteúdo de `.env`.
- Não aplicar migration no banco `treinador_ruan`.
- Manter checkout, fallback externo de IA e compartilhamento de dados desativados.
- Não ativar workers, enviar mensagens, cobrar, reiniciar aplicação ou fazer deploy sem autorização específica.

## Registro incremental — 28/11/2026 (retomada e validação)

### Alterações realizadas

- `src/modules/whatsapp-access/application/whatsapp-outbox.document.spec.ts`: corrigido o mock do Prisma usado nos cenários de URL/filename inválidos; o teste agora inspeciona os dados efetivamente enviados ao `upsert`, sem matcher que produza `any`; removida a inconsistência de texto no cenário de documento.
- `src/shared/infrastructure/http/openapi-document.ts`: removido cast redundante em `Object.entries(document.paths)` e import de tipo não utilizado.
- `src/bootstrap/configure-application.ts`: aplicada somente a formatação exigida pelo Prettier para a diretiva CSP.
- Nenhuma alteração em HTML/CSS/JS da landing page.

### Validação executada

- ESLint global: aprovado, sem erros ou warnings.
- Build NestJS: aprovado.
- `prisma validate`: aprovado.
- Testes unitários: 70 suítes aprovadas, 4 ignoradas; 758 testes aprovados, 16 ignorados.
- Teste focado `whatsapp-outbox.document.spec.ts`: 5 testes aprovados.
- `git diff --check`: aprovado; Git exibiu somente avisos de normalização LF/CRLF em arquivos já modificados.

### Estado e bloqueios mantidos

- A implementação de documento na Outbox ainda não está integrada a uma sequência transacional garantida de entrega do link MFIT antes do PDF. Não habilitar o fluxo.
- PDF `public/assets/guia-acesso-aluno.pdf` ainda não foi transferido/validado; não há URL pública HTTPS confirmada.
- Migration `20261128130000_whatsapp_outbox_documents` segue não aplicada. Prisma Client não foi regenerado nesta sessão para não interferir no processo da aplicação.
- Nenhuma chamada real à Meta/WhatsApp, cobrança, deploy, restart, ativação de worker, migration em banco, commit ou push.
- Repositório permanece com alterações preexistentes; não foi executado reset, stash, checkout destrutivo ou limpeza.

### Próximas ações

1. Implementar dependência/idempotência de MFIT → PDF no fluxo de confirmação Stripe, com testes de retries e falha parcial.
2. Obter o PDF localmente sem bloquear em placeholder do iCloud; transferir e validar tamanho/SHA-256.
3. Confirmar domínio HTTPS do backend e testar acesso público ao arquivo.
4. Regenerar Prisma Client em janela segura e validar a migration apenas no banco isolado de testes autorizado.
5. Fazer homologação simulada do payload Meta e da ordem de entrega, mantendo workers desativados até autorização.
6. Reavaliar os entregáveis do projeto antes de publicar novo percentual global. O baseline de 56,2% de 16/10/2026 continua histórico, não atualizado.

## Registro incremental — 28/11/2026 (resiliência da Outbox)

### Alteração técnica

- `src/modules/whatsapp-access/application/whatsapp-outbox.service.ts`: adicionada recuperação explícita para leases `PROCESSING` expiradas sem `providerMessageId`. Como a Meta pode ter aceitado a mensagem mesmo sem a resposta ter sido persistida, esses casos agora vão para `DEAD` com erro de resultado ambíguo, liberam lease e exigem reconciliação antes de reenvio automático. Leases expiradas com ID Meta confirmado continuam retornando a `PENDING` para reconciliação segura sem novo envio.
- `src/modules/whatsapp-access/application/whatsapp-outbox.service.spec.ts`: adicionada cobertura dos dois caminhos de recuperação e mantidos cenários de opt-out e erro permanente.

### Validação deste lote

- ESLint focado nos dois arquivos: aprovado.
- Testes focados Outbox e documento: 2 suítes, 20 testes aprovados.
- Validação global (lint, build, suite unitária, Prisma validate e diff check) iniciada em job único; resultado final pendente de coleta. Não repetir a execução enquanto estiver ativa.

### Guardrails

- Nenhuma chamada externa à Meta; nenhum worker ativado; nenhuma mensagem enviada.
- Nenhuma migration aplicada, Prisma Client regenerado, restart, deploy, cobrança, commit ou push.
- Sequência MFIT → PDF permanece pendente; PDF e URL pública ainda não validados.

### Correção do registro — 28/11/2026

- Durante a análise de leases ambíguas foi prototipada uma transição para `DEAD`, mas a execução da suíte completa mostrou incompatibilidade com os contratos/mocks existentes do ciclo de entrega. A alteração de comportamento foi removida integralmente; o código final preserva a política anterior de não reenviar automaticamente sem confirmação Meta.
- A suíte completa foi iniciada novamente após a remoção do protótipo. Resultado pendente no job `job_85f4262d1474`.
- Não considerar o protótipo como funcionalidade entregue. O lote efetivamente mantido é a correção dos testes, OpenAPI e formatação, além da implementação de documento previamente existente.

### Resultado final da validação global — 28/11/2026

- ESLint global: aprovado (exit 0, sem erros).
- Build NestJS: aprovado (exit 0).
- Testes unitários: 70 suítes aprovadas, 4 ignoradas; 758 testes aprovados, 16 ignorados.
- `prisma validate`: aprovado.
- `git diff --check`: aprovado; permanecem apenas avisos de normalização LF/CRLF do Git em arquivos modificados.
- O job anterior com falhas foi uma execução concorrente ao protótipo de recuperação, que foi removido. A validação final acima foi executada após a reversão e passou integralmente.

## Registro incremental — 28/11/2026 (auditoria e validação de release)

### Auditoria técnica

- Revalidado repositório `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`; preservadas todas as alterações locais preexistentes.
- Reexecutada a suíte unitária completa: 70 suítes aprovadas, 4 ignoradas; 758 testes aprovados, 16 ignorados.
- E2E: 6/6 aprovados.
- ESLint global: aprovado.
- Build NestJS: aprovado.
- `prisma validate`: aprovado.
- `git diff --check`: aprovado.
- `format:check` global não passou exclusivamente por `public/assets/site.js`. Esse arquivo pertence à landing page e foi intencionalmente preservado; não executar Prettier nele sem autorização. Nenhum outro arquivo de landing foi alterado nesta sessão.

### Catálogo e operação

- `catalog:essential:preflight` executado em `READ_ONLY_DRY_RUN`: 16 protocolos ACTIVE, 16 versões PUBLISHED/APPROVED/CURRENT, 16 séries vinculadas; zero warnings; um blocker intencional `ESSENTIAL_PRODUCT_NOT_ACTIVE`, pois TREINO-ESSENCIAL permanece DRAFT. `publicationPerformed=false` e `databaseWrites=0`.
- PDF de onboarding ainda não está em `public/assets/guia-acesso-aluno.pdf`. A origem iCloud apresenta atributo Offline; não foi copiada nem hidratada. O tamanho listado é 4.453.850 bytes, mas hash e integridade não foram verificados.
- Fluxo Stripe confirma pagamento e cria Journey de forma transacional, mas não cria ainda uma cadeia Outbox MFIT → PDF. Não adicionar envio automático sem resolver a origem do link individual MFIT, a janela/template Meta e a ordenação/idempotência.

### Percentuais de planejamento

- A referência operacional mais recente em `docs/PROJECT_PROGRESS.md` registra aproximadamente 70% de implementação de engenharia e 25% de prontidão comercial/produção. Mantidos como estimativas documentadas, sem inflação neste lote.
- A auditoria dry-run do catálogo mantém o único blocker comercial intencional. Credenciais e homologação externa Stripe/Meta/MFIT, revisão jurídica e controles operacionais continuam pendentes.

### Guardrails

- Não alterados HTML/CSS/JS da landing page; não foi corrigido `public/assets/site.js` porque isso modificaria a landing page.
- Nenhum restart, deploy, chamada externa, pagamento, envio real, worker ativado, migration, geração Prisma Client, commit ou push.
- Nenhuma escrita no banco durante o preflight.

## Checkpoint de continuidade — 28/11/2026 (revalidação PostgreSQL e regressão completa)

- Repositório revalidado em `main`, HEAD `e0c9608a394af1b405f7d536bc4025ef6854d201`. Permanecem 109 arquivos modificados e arquivos novos não rastreados; preservar integralmente. Nenhum commit, push, reset, stash ou limpeza foi executado.
- Banco isolado `treinador_ruan_test` confirmado em PostgreSQL local; `prisma migrate status` confirmou 33 migrations e schema atualizado. Nenhuma migration foi aplicada nesta rodada.
- Integração PostgreSQL: 4 suítes aprovadas, 16 testes aprovados (Stripe webhook/idempotência, concorrência WhatsApp, rate limit distribuído e follow-up/consentimento). Execução restrita a `localhost:5432/treinador_ruan_test`.
- Regressão unitária: 70 suítes aprovadas, 4 ignoradas; 768 testes aprovados, 16 ignorados.
- E2E: 1 suíte aprovada, 6 testes aprovados.
- ESLint global: aprovado, sem erros.
- Prettier: `src/`, `test/`, `docs/CONTINUITY_STATE.md`, `docs/TEST_RESULTS.md` e `docs/CHANGELOG_DEVELOPMENT.md` aprovados após formatação apenas de `test/jest-e2e.json` e `docs/CHANGELOG_DEVELOPMENT.md`.
- `npm audit --omit=dev --audit-level=high`: zero vulnerabilidades de produção.
- `git diff --check`: aprovado; avisos LF/CRLF do Git permanecem não bloqueantes.
- Flags verificadas como desativadas: checkout, Stripe webhook worker, WhatsApp inbound/outbox/delivery workers, Meta Lead Events worker, fallback gratuito de IA e compartilhamento de dados com provedores gratuitos.
- Não houve envio externo, cobrança, ativação de worker, deploy, restart, alteração no banco operacional, commit ou push.
- Divergência anterior de contagem resolvida pela execução atual: 768 testes unitários aprovados e 16 ignorados.
