# Arquitetura alvo

## Contexto

Monólito modular NestJS + PostgreSQL/Prisma. Para o estágio atual, esta opção reduz custo operacional e mantém limites de domínio claros. Separar serviços só quando escala, isolamento ou ownership justificar.

## Módulos de domínio

- `catalog`: produtos, protocolos, preço e link MFIT.
- `customers`: identidade, telefone, consentimento e preferências de contato.
- `commerce`: pedidos, itens, pagamentos, checkout e estados financeiros.
- `access`: direitos de acesso e resolução segura do destino MFIT.
- `messaging`: conversas, mensagens, templates, opt-out, outbox e handoff.
- `webhooks`: entrada autenticada, deduplicação e processamento assíncrono de eventos externos.
- `engagement`: onboarding, check-ins, lembretes e retenção (fase P1/P2).
- `health`: prontidão e saúde operacional.

Cada módulo deve manter `domain`, `application`, `infrastructure` e `presentation` quando houver complexidade suficiente. Evitar criar camadas vazias ou abstrações sem uso.

## Integrações

- Checkout: interface/port interno + adaptador específico do provedor escolhido.
- WhatsApp: interface/port interno + adaptador Meta Cloud API.
- n8n: consumidor de webhooks/eventos e coordenador de workflows; não é fonte de verdade financeira.
- IA: camada de orquestração com ferramentas explícitas e contratos tipados. A IA não acessa banco diretamente.
- MFIT: link de acesso configurado por protocolo; sem integração direta enquanto não houver API oficial autorizada.

## Fluxo financeiro e entrega

1. Provedor envia evento.
2. Controller valida assinatura antes de aceitar o evento.
3. `WebhookEvent` deduplica por provedor + ID externo.
4. Serviço de aplicação valida transição e atualiza pedido em transação.
5. A mesma transação grava concessão de acesso e evento de outbox, com chaves idempotentes.
6. Worker/n8n envia a mensagem pela integração WhatsApp.
7. Resultado, tentativas e falhas ficam rastreáveis; reprocessamento não repete efeitos externos.

## Segurança e privacidade

- HTTPS em endpoints públicos; validação de assinatura para webhooks Meta e checkout.
- Autenticação e autorização antes de expor rotas administrativas.
- Rate limiting, validação DTO, Helmet, limites de payload e proteção contra replay.
- Segredos somente em variáveis seguras; rotação e ambientes separados.
- LGPD: finalidade, minimização, retenção, consentimento quando aplicável, opt-out e processo para solicitações do titular.
- Não registrar conteúdo sensível ou tokens em logs.
- Ferramentas da IA usam allowlist, validação de entrada e autorização no backend.

## Observabilidade

Logs estruturados com correlation ID, métricas de conversão e entrega, alertas para falhas de webhook/outbox e trilha de auditoria para estados financeiros e acesso.

## Invariantes reforçados — 24/11/2026

- Eventos Stripe são deduplicados e processados em transação serializável; o teste PostgreSQL exercita persistência única e rollback.
- Reembolso parcial não bloqueia acesso integral. Reembolso integral, disputa e alerta Radar persistem bloqueio na assinatura; alerta Radar revoga entitlements e atualiza o acesso WhatsApp imediatamente.
- A sincronização de assinatura respeita accessBlockedAt, mesmo quando eventos posteriores informam status active/trialing.
- O acesso Clube/Premium exige assinatura elegível e sem bloqueio de risco no momento da atribuição.
- A numeração de versões de protocolo é calculada dentro de transação serializável.
- Links MFIT usados na seleção/entrega exigem HTTPS, domínio oficial, ausência de userinfo e ausência de porta customizada. Dados legados são revalidados antes de entregar acesso.
- Conversas preservam timestamps máximos de inbound/mensagem e timestamp de opt-out; eventos antigos não retrocedem a janela nem desfazem um opt-out mais recente.
- Handoff humano e retomada da automação gravam estado e auditoria na mesma transação.
- A outbox usa claim condicional, lease, retries limitados e dead-letter; a entrega externa continua com semântica at-least-once, que precisa ser validada com Meta e monitorada pelo worker.

## Limites operacionais ainda não resolvidos

- O worker/agendador não é executado automaticamente por esta API; precisa ser provisionado e monitorado no ambiente.
- A outbox pode reenviar uma mensagem se o provedor aceitar o envio e a persistência local falhar depois. A Meta Cloud API não fornece idempotência equivalente à chave local da outbox; tratar como risco at-least-once.
- Checkout público ainda precisa de rate limiting/WAF de borda.
- Stripe/Meta em ambiente externo, políticas LGPD, restore de backup, observabilidade e deploy/rollback ainda precisam de homologação.

## Evolução WhatsApp — 24/11/2026

- O webhook Meta recebe mensagens inbound e callbacks de status no mesmo endpoint assinado; o processamento de status está isolado em `MetaWhatsAppDeliveryStatusService`.
- Estados de entrega são monotônicos e atualizam somente mensagens outbound identificadas por `providerMessageId`; metadados anteriores são preservados.
- O worker de outbox possui um script PowerShell para invocar o endpoint interno protegido. A tarefa agendada ainda precisa ser criada no ambiente de homologação.

## Validacao de configuracao de ambiente - 24/11/2026

- `ConfigModule` valida PORT, HOST e formato de DATABASE_URL antes de iniciar a aplicacao.
- Chaves internas/administrativas configuradas precisam ter pelo menos 32 caracteres; segredos Meta precisam ter pelo menos 24.
- Credenciais Stripe devem ser fornecidas em par, com formato de chave/segredo reconhecido. `CHECKOUT_ENABLED=true` exige Stripe configurado e URLs HTTPS.
- `META_APP_SECRET` e `META_WHATSAPP_VERIFY_TOKEN` devem ser configurados em conjunto.
- A validacao reduz erros de configuracao e inicializacoes inseguras, mas nao substitui secret manager, rate limiting/WAF, revisao de infraestrutura ou homologacao externa.

## Evolução Arquitetural Enterprise — 28/11/2026

### 1. Centralização de Integrações e APIs (`IntegrationsModule`)

- **Padrão Ports & Adapters e Provider Registry (`IntegrationAdapterRegistry`)**:
  - Elimina condicionais espalhadas de provedores externos.
  - Suporta registro e validação estruturada para 10 categorias: `AI` (`openai-responses`, `openai-chat-completions`), `META` (`meta-cloud`), `STRIPE` (`stripe-payments`), `N8N` (`n8n-orchestrator`), `SMTP` (`smtp-transport`), `EMAIL_SERVICE` (`email-http`), `S3_STORAGE` (`s3-compatible`), `GOOGLE_APIS` (`google-service-account`), `ANALYTICS` (`analytics-collector`) e `MONITORING` (`monitoring-telemetry`).
- **Configuração Dinâmica sem Redeploy (`IntegrationConfigService`)**:
  - Separa configurações não secretas (`config`), parâmetros operacionais (`operationalParams`) e segredos criptografados (`encryptedSecrets`).
  - Isolamento por tenant (`tenantId`), cache em memória com TTL e invalidação imediata, controle de concorrência otimista (`expectedVersion` com `409 Conflict` em colisão) e histórico de revisões com rollback instantâneo (`rollbackToVersion`).
- **Cofre Criptográfico de Credenciais (`CredentialCryptoService`)**:
  - Criptografia em repouso com **AES-256-GCM** (IV de 12 bytes, tag de autenticação de 16 bytes, chave derivada via HKDF-SHA256) e **AAD (Additional Authenticated Data)** vinculando `tenantId:category:providerKey:fieldName:keyVersion`.
  - Fail-closed obrigatório: bloqueia armazenamento de credenciais caso nenhuma chave mestra (`CREDENTIALS_MASTER_KEY` ou `CREDENTIALS_MASTER_KEY_V1`) esteja configurada no ambiente, impedindo chaves efêmeras.
  - Suporte a rotação de chaves criptográficas com versionamento (`v1` → `v2` via `CREDENTIALS_ACTIVE_KEY_VERSION`).
  - Nunca retorna segredos em texto puro; a API retorna exclusivamente máscaras (`sk-****1234`).

### 2. Gateway Inteligente de Provedores de IA (`AiProviderGateway`)

- Suporte a registro dinâmico de provedores compatíveis com OpenAI sem alteração de código (`registerDynamicProvider`), troca dinâmica de provedor principal (`setPrimaryProvider`) e health check individual por provedor (`checkProviderHealth`).
- Seleção inteligente ponderando 7 critérios: disponibilidade, custo estimado, latência recente, capacidade do modelo (tool calling), prioridade configurada, limite financeiro e autorização LGPD de compartilhamento de dados.
- Governança financeira completa: orçamento diário e mensal global, limite por provedor, limite por cliente, limite de orçamento/tokens por conversa, rate limiting por minuto (RPM e TPM), retry com backoff exponencial e jitter, e **Kill Switch Financeiro** (acionamento automático ao atingir teto de orçamento ou manual pelo administrador).

### 3. Confiabilidade de Filas, Lease Fencing e Reconciliação (`Section 7`)

- **Meta Lead Events (`MetaLeadEventsService`)**:
  - Implementada `leaseToken` UUID persistida e fencing token em todas as transições de estado (`PENDING/RETRY -> PROCESSING -> SENT / RETRY / FAILED / CANCELLED`), além de revogação de lease em opt-out concorrente.
- **Meta Purchase (`MetaConversionsService`)**:
  - Implementada reserva atômica do envio via compare-and-swap (`updateMany` com marcador de lease e TTL de 5 minutos), impedindo que duas instâncias concorrentes disparem eventos `Purchase` duplicados para o mesmo pedido na Meta Conversions API.
- **WhatsApp Outbox (`WhatsAppOutboxService`) — Reconciliação de Entregas Ambíguas**:
  - Mensagens em `PROCESSING` cujo lease expirou sem `providerMessageId` persistido nunca são reenviadas automaticamente.
  - Fluxo formal de reconciliação (`listAmbiguousDeliveries` e `reconcileAmbiguousDelivery` com resoluções `CONFIRMED_SENT`, `RETRY` ou `CANCEL`) executado em transação `Serializable` com trilha em `AuditLog` e alerta crítico dedicado (`whatsapp.outbox_ambiguous`).
- **Avaliação de `@nestjs/outbox`**:
  - Avaliado o pacote `@nestjs/outbox` como referência arquitetural. Optou-se por manter e evoluir a implementação transacional nativa em Prisma (`WhatsAppOutbox`, `WebhookEvent`, `MetaLeadEvent`), evitando introduzir uma segunda infraestrutura de filas/ORM e mantendo consistência transacional `Serializable` no mesmo banco PostgreSQL 16.
