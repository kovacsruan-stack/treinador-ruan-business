# Arquitetura Centralizada de Integrações e APIs — Treinador Ruan Business

**Atualizado em:** 28/11/2026  
**Módulo Principal:** `src/modules/integrations/`  
**Painel Administrativo:** `Configurações > Integrações e APIs` (`/admin.html#sec-credentials`)

---

## 1. Visão Geral e Padrão Arquitetural

A plataforma utiliza uma arquitetura centralizada baseada em **Ports and Adapters** e **Provider Registry** (`IntegrationAdapterRegistry` + `IntegrationConfigService`), permitindo cadastrar, configurar, testar, versionar, auditar e rotacionar credenciais de todas as integrações externas sem editar código-fonte nem arquivos `.env`.

### Princípios Inegociáveis

1. **Zero Segredos em Texto Puro**: Credenciais são criptografadas em repouso com **AES-256-GCM** (`CredentialCryptoService`) e chave derivada via **HKDF-SHA256** a partir de `CREDENTIALS_MASTER_KEY` (fora do banco de dados).
2. **Mascaramento Estrito**: A API nunca retorna chaves completas após salvas; exibe apenas máscaras (`sk-****1234`, `whsec_****5678`).
3. **Proteção Anti-SSRF (`validateExternalEndpointUrl`)**: Qualquer URL configurada exige HTTPS, proíbe userinfo embutido e bloqueia IPs privados RFC 1918, loopback, link-local e endpoints de metadados de nuvem (`169.254.169.254`, `100.100.100.200`, `metadata.google.internal`, `fd00:ec2::254`).
4. **Distinção dos 5 Estágios de Maturidade**:
   - `CONFIGURED`: Possui parâmetros e credencial cadastrada, mas ainda não passou por teste de conexão.
   - `TESTED`: Teste de conexão executado e aprovado (`PASSED`).
   - `CONNECTED`: Configurado, testado com sucesso e habilitado.
   - `HOMOLOGATED`: Homologado formalmente no ambiente de destino.
   - `ACTIVE_IN_PRODUCTION`: Homologado e ativo em ambiente de produção (`NODE_ENV=production`).

---

## 2. Catálogo de Integrações e Adapters Suportados

### 2.1 Provedores de Inteligência Artificial (`category: AI`)

| Identificador (`providerKey`)    | Adapter (`adapterType`)                         | Protocolo / Endpoint Padrão                                                | Papel Padrão                                |
| :------------------------------- | :---------------------------------------------- | :------------------------------------------------------------------------- | :------------------------------------------ |
| `openai`                         | `openai-responses`                              | `https://api.openai.com/v1/responses`                                      | Principal / Premium (`gpt-6-luna`)          |
| `gemini`                         | `openai-chat-completions`                       | `https://generativelanguage.googleapis.com/v1beta/openai/chat/completions` | Fallback Gratuito 1 (`gemini-3.5-flash-lite`)    |
| `groq`                           | `openai-chat-completions`                       | `https://api.groq.com/openai/v1/chat/completions`                          | Fallback Gratuito 2 (`openai/gpt-oss-20b`)  |
| `openrouter`                     | `openai-chat-completions`                       | `https://openrouter.ai/api/v1/chat/completions`                            | Fallback Gratuito 3 (`openrouter/free`)     |
| `openai-compatible` / `<custom>` | `openai-chat-completions` ou `openai-responses` | Configurável (HTTPS validado contra SSRF)                                  | Extensível dinamicamente pelo administrador |

- **Parâmetros por provedor**: Nome, Identificador, API Key, Base URL, Modelo padrão, Modelos disponíveis, Prioridade, Timeout (ms), Limite de requisições (RPM), Limite de tokens (TPM), Custo estimado (Input/Cached/Output USD por 1M tokens), Orçamento diário/mensal, Status ativo/inativo, Fallback e Autorização LGPD de compartilhamento de dados.
- **Critérios de Seleção do `AiProviderGateway`**:
  1. Disponibilidade (credencial configurada, circuito fechado/half-open, rate limit disponível).
  2. Custo estimado por 1M tokens.
  3. Latência recente medida pelo Circuit Breaker.
  4. Capacidade do modelo (suporte a function/tool calling estrito).
  5. Prioridade configurada (provedor principal primeiro).
  6. Limite financeiro (orçamento global diário/mensal, por provedor, por cliente e por conversa + Kill Switch Financeiro).
  7. Permissão de compartilhamento de dados (`dataSharingApproved` obrigatório para envio a provedores secundários/gratuitos; bloqueio absoluto de dados sensíveis de saúde/lesão).

### 2.2 Meta WhatsApp Cloud API, Marketing & Conversions API (`category: META`)

- **Identificador**: `meta_whatsapp` (`adapterType: meta-cloud`)
- **Configurações**:
  - `metaAppId`, `whatsappBusinessAccountId` (WABA), `phoneNumberId`, `metaPixelId`, `metaDatasetId`, `graphApiVersion` (`v23.0`), `conversionsApiVersion` (`v27.0`), `testEventCode`, `publicSiteUrl`, `whatsappPublicNumber`, `eventsConfig`.
- **Segredos Criptografados**:
  - `accessToken`, `metaAppSecret`, `webhookVerifyToken`, `conversionsApiAccessToken`, `webhookSecret`.
- **Escopos de Teste Seguro (Sem Envio de Mensagens Reais)**:
  - `authentication`: Valida presença e formato de Access Token e Phone Number ID.
  - `connectivity`: Valida endpoint Graph API e versão configurada.
  - `permissions`: Pré-valida escopos requeridos (`whatsapp_business_messaging`, `whatsapp_business_management`).
  - `webhook`: Simula desafio `hub.verify_token` e assinatura `X-Hub-Signature-256` (HMAC-SHA256).
  - `test_event`: Valida payload Conversions API em modo `test_event_code` / dry-run.

### 2.3 Stripe Checkout & Webhooks (`category: STRIPE`)

- **Identificador**: `stripe` (`adapterType: stripe-payments`)
- **Configurações**:
  - `environment` (`sandbox` | `production`), `publishableKey` (`pk_test_` / `pk_live_`), `currency` (`BRL`), `checkoutMode` (`payment_link` | `session`), `returnUrlSuccess`, `returnUrlCancel`, `publicCheckoutUrl`.
- **Segredos Criptografados**:
  - `secretKey` (`sk_test_` / `sk_live_` / `rk_`), `webhookSecret` (`whsec_`).
- **Travas de Segurança**:
  - A troca entre `sandbox` e `production` exige confirmação explícita (`confirmEnvironmentSwitch: true`).
  - O checkout permanece desativado por padrão (`checkoutEnabled: false`) até conclusão formal da homologação.
  - Os testes de configuração validam chaves e assinaturas sem realizar cobranças nem criar sessões financeiras reais.

### 2.4 n8n Orquestrador Externo (`category: N8N`)

- **Identificador**: `n8n` (`adapterType: n8n-orchestrator`)
- **Configurações**: `baseUrl`, `authHeaderName`, `webhookUrls` (`leadQualification`, `followUp`, `alerts`, `onboarding`).
- **Segredos Criptografados**: `apiKey`, `authSecret`.

### 2.5 Outras Integrações Extensíveis

- `SMTP` (`smtp-transport`): Servidor SMTP transacional TLS.
- `EMAIL_SERVICE` (`email-http`): Provedores HTTP de e-mail (Resend, SendGrid, AWS SES).
- `S3_STORAGE` (`s3-compatible`): Armazenamento S3-compatible (AWS S3, Cloudflare R2, MinIO).
- `GOOGLE_APIS` (`google-service-account`): Google Cloud / Workspace APIs.
- `ANALYTICS` (`analytics-collector`): Coleta analítica (GA4, PostHog).
- `MONITORING` (`monitoring-telemetry`): Observabilidade externa e APM (Sentry, Datadog, OTLP).

---

## 3. Endpoints Administrativos de Integrações

Todos os endpoints exigem conexão local (`AdminLocalAccessGuard`) e perfil RBAC compatível (`AdminRbacGuard`):

- `GET /api/v1/admin/integrations/summary?tenantId=default` — Resumo de infraestrutura e 5 gates de maturidade.
- `GET /api/v1/admin/integrations/adapters` — Lista descritores de todos os adapters registrados.
- `GET /api/v1/admin/integrations?tenantId=default&category=AI` — Lista integrações com máscaras seguras.
- `POST /api/v1/admin/integrations` (`ADMIN`) — Cria ou atualiza integração/provedor dinamicamente.
- `PATCH /api/v1/admin/integrations/:category/:providerKey` (`ADMIN`) — Atualiza integração com controle de versão (`expectedVersion`).
- `DELETE /api/v1/admin/integrations/:category/:providerKey` (`ADMIN`) — Remove provedor customizado ou limpa credenciais de provedor nativo.
- `POST /api/v1/admin/integrations/:category/:providerKey/test` (`OPERATOR`, com Rate Limit) — Executa teste seguro de conexão sem efeitos colaterais reais.
- `POST /api/v1/admin/integrations/ai/:providerKey/set-primary` (`ADMIN`) — Define provedor principal de IA em tempo de execução.
- `GET /api/v1/admin/integrations/:category/:providerKey/revisions` (`AUDITOR`) — Histórico de versões da configuração.
- `POST /api/v1/admin/integrations/:category/:providerKey/rollback` (`ADMIN`) — Rollback instantâneo para versão anterior.
- `POST /api/v1/admin/integrations/credentials/rotate` (`SUPER_ADMIN`) — Rotaciona todas as credenciais do tenant para a versão ativa da chave mestra (`CREDENTIALS_ACTIVE_KEY_VERSION`).
