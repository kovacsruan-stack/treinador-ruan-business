# Guia de Configuração, Cofre de Credenciais e Operação Dinâmica — Treinador Ruan Business

**Atualizado em:** 28/11/2026

---

## 1. Arquitetura de Configuração em Duas Camadas

O sistema opera com duas camadas complementares:

1. **Bootstrap & Segredos Mestres de Infraestrutura (`.env` / Secret Manager)**:
   - Contém variáveis de inicialização do processo (`NODE_ENV`, `HOST`, `PORT`, `DATABASE_URL`, `INTERNAL_API_KEY`, `CREDENTIALS_MASTER_KEY`, `CREDENTIALS_ACTIVE_KEY_VERSION`) e gates de segurança (`CHECKOUT_ENABLED=false`, flags de workers `*_WORKER_ENABLED=false`).
2. **Configurações Dinâmicas Sem Redeploy (`Configurações > Integrações e APIs`)**:
   - Gerenciadas em tempo de execução via painel administrativo local (`/admin.html#sec-credentials`) ou endpoints `/api/v1/admin/integrations`.
   - Possuem cache com invalidação imediata, versionamento (`version`), controle de concorrência otimista (`expectedVersion`), separação por `tenantId`, histórico de alterações e rollback instantâneo.

---

## 2. Configuração da Chave Mestra do Cofre AES-256-GCM

Para salvar ou rotacionar API Keys pela interface administrativa, é **obrigatório** configurar uma chave mestra fora do banco de dados.

> **Regra de Segurança (Fail-Closed)**: Se `CREDENTIALS_MASTER_KEY` não estiver configurada, o sistema bloqueia o armazenamento de credenciais e exibe instruções claras. O sistema nunca gera chaves efêmeras silenciosas.

### Como gerar uma chave mestra segura (256 bits / 64 caracteres hex)

Execute no terminal:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Adicione ao seu arquivo `.env` local (ou Secret Manager de produção):

```dotenv
CREDENTIALS_MASTER_KEY=<sua_chave_hex_de_64_caracteres>
CREDENTIALS_ACTIVE_KEY_VERSION=v1
```

### Como realizar Rotação de Chaves Criptográficas (`v1` → `v2`)

1. Mantenha a chave `v1` e adicione a nova chave `v2` no ambiente:
   ```dotenv
   CREDENTIALS_MASTER_KEY_V1=<chave_antiga_v1>
   CREDENTIALS_MASTER_KEY_V2=<nova_chave_gerada_v2>
   CREDENTIALS_ACTIVE_KEY_VERSION=v2
   ```
2. No painel administrativo (`Configurações > Integrações e APIs`), clique em **"Rotacionar Chaves (AES-256-GCM)"** (ou envie `POST /api/v1/admin/integrations/credentials/rotate`).
3. O sistema descriptografará cada segredo com sua versão de origem (`v1`) e o re-criptografará com a versão ativa (`v2`), novo IV de 12 bytes e novo AAD, registrando a operação na trilha de auditoria sem expor nenhum valor secreto.

---

## 3. Estado Atual das Variáveis e Credenciais no Ambiente Local

Auditoria verificada em **28/11/2026** (sem expor valores secretos):

### Já configuradas no `.env` local

- `NODE_ENV`, `HOST`, `PORT`, `DATABASE_URL`
- `INTERNAL_API_KEY`
- `CHECKOUT_ACCESS_TOKEN_SECRET`
- `OPENAI_API_KEY` e `OPENAI_MODEL` (`gpt-6-luna`)
- Tarifas de referência OpenAI (`AI_COST_OPENAI_GPT_6_LUNA_*`)
- Flags de segurança mantidas em modo seguro (`CHECKOUT_ENABLED=false`, `AI_FREE_PROVIDER_FALLBACK_ENABLED=false`, `AI_FREE_PROVIDER_DATA_SHARING_APPROVED=false`, workers `*_WORKER_ENABLED=false`)

### Aguardando preenchimento pelo administrador (via Painel ou `.env`)

1. **Cofre Criptográfico**:
   - `CREDENTIALS_MASTER_KEY` (necessária para salvar novos segredos pelo painel administrativo).
2. **Provedores de IA de Fallback (Opcionais / Gratuitos)**:
   - `GEMINI_API_KEY` / `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `GROQ_API_KEY` (`openai/gpt-oss-20b`)
   - `OPENROUTER_API_KEY` (`openrouter/free`)
3. **Meta WhatsApp Cloud API & Conversions API**:
   - `META_APP_ID` e `META_APP_SECRET`
   - `META_WHATSAPP_BUSINESS_ACCOUNT_ID` (WABA ID)
   - `META_WHATSAPP_PHONE_NUMBER_ID`
   - `META_WHATSAPP_ACCESS_TOKEN`
   - `META_WHATSAPP_VERIFY_TOKEN`
   - `META_PIXEL_ID`, `META_CAPI_DATASET_ID` e `META_CONVERSIONS_API_ACCESS_TOKEN`
   - `WHATSAPP_PUBLIC_NUMBER` (formato E.164, ex.: `+5511999999999`)
4. **Stripe (Modo Sandbox/Test para Homologação)**:
   - `STRIPE_PUBLISHABLE_KEY` (`pk_test_...`)
   - `STRIPE_SECRET_KEY` (`sk_test_...` ou `rk_test_...`)
   - `STRIPE_WEBHOOK_SECRET` (`whsec_...`)
5. **n8n Orquestrador Externo**:
   - `N8N_ENCRYPTION_KEY` (no ambiente `infra/n8n/.env.local`)
   - Base URL e API Key do n8n no painel `Configurações > Integrações e APIs`.
