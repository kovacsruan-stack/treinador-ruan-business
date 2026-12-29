# Como Receber os Leads do Site (Vercel + WordPress)

## Onde fica o backend

- **Canônico: `api/lead.js` na RAIZ do projeto** (fora de `public/`), Vercel
  Function servida em `POST /api/lead`. Recebe os cadastros do onboarding
  (`/comecar/`) e dos materiais gratuitos (`/resources/<slug>/`).
- **`public/api/lead.js` está depreciado**: arquivo dentro de `public/` é
  estático e não executa como função. Ele contém só um aviso — não colocar
  lógica nem segredos ali. O caminho público continua `/api/lead`, então
  nenhum formulário muda. Se a Vercel acusar conflito de rota, remover a
  cópia estática; a função da raiz é a que vale.

## Comportamento da função

- **POST only** (`OPTIONS` só responde ao preflight CORS de origem permitida).
- **Validação**: nome (≥ 2 caracteres), e-mail válido, WhatsApp **opcional**
  (se vier, 8–15 dígitos), campos de contexto com tamanho limitado.
- **Consentimento obrigatório**: o payload precisa trazer `consent: true`
  (checkbox de Privacidade/Termos, já obrigatório nos formulários; o
  `ruan-unified.js` lê os checkboxes e envia `consent`, `marketing_opt_in` e
  `consent_text_version`). Sem consentimento → `400 consent_required`.
  O consentimento é registrado no payload encaminhado
  (`consent.granted`, `consent.granted_at`, `consent.text_version`,
  `consent.marketing_opt_in`).
- **Rate-limit em memória por IP**: padrão 10 requisições / 10 min por IP
  (`429` + `Retry-After`). É best-effort por instância serverless; limite
  durável entre instâncias exigiria KV/Upstash (não configurado).
- **CORS restrito**: mesma origem do deployment (produção ou preview),
  `https://treinador-ruan-business.vercel.app`, `localhost`/`127.0.0.1`
  (homologação local) e origens extras de `LEAD_ALLOWED_ORIGINS`.
  Origem externa não listada → `403`.
- **Idempotência persistente**: `client_submission_id` UUID v4 por submissão
  lógica (persistido em `sessionStorage` até confirmação; retry manual ou
  automático reutiliza o mesmo ID). `api/lead` faz claim atômico no backend
  (`POST /api/v1/leads/site`, tabela `lead_submissions`, lease de 60s) antes
  de qualquer e-mail; só o dono do lease envia e-mails e chama
  `/site/complete` (falha: `/site/fail`). Reenvio concluído responde
  `200 {duplicate:true}` sem reenviar; em processamento, `409
  lead_processing`; mesmo ID com payload diferente, `409
  submission_conflict`; novo ID do mesmo e-mail é submissão legítima nova.
  Lease expirado permite recuperação por takeover. Sem webhook configurado a
  função falha fechado (`503`), pois e-mail sozinho não garante dedupe.
- **Sem falha silenciosa**:
  - Webhook configurado que falha (timeout de 8s, HTTP não-2xx, URL inválida)
    → `502 lead_delivery_failed`; a idempotência **não** é marcada, então o
    cliente pode tentar de novo.
  - Nenhum canal configurado (sem webhook e sem Resend) → `503
    lead_delivery_not_configured`. Não existe mais "só log e sucesso": log
    não é caixa de entrada. Para homologação sem destino real, usar
    explicitamente `LEAD_ALLOW_LOG_ONLY=true` (nunca em produção).
  - **Logs nunca contêm nome/e-mail/WhatsApp completos** — só hash curto,
    origem, página, idioma/país e status de entrega.

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

Nenhum segredo vai no código nem neste arquivo; só os nomes:

| Variável | Obrigatória | Para quê |
|---|---|---|
| `LEAD_WEBHOOK_URL` | Um dos canais | URL HTTPS do webhook (Sheets/Make/Zapier/n8n/CRM). Recebe JSON com `nome`, `email`, `whatsapp`, `origem`, `pagina`, `material`, `objetivo`, `barreira`, `questionario` (objetivo, nível, local/equipamento, preferência alimentar, duração, frequência semanal e barreira, PT+EN), `questionario_versao`, `questionario_iniciado_em`, `client_submission_id`, `lang`, `country`, `consent` (`granted`, `granted_at`, `text_version`, `marketing_opt_in`), `timestamp`, `idempotency_key`. HTTP só é aceito para `localhost` (homologação). |
| `LEAD_WEBHOOK_SECRET` | Não | Se definida, vai no header `X-Lead-Secret` para o receptor validar a origem. |
| `RESEND_API_KEY` + `LEAD_NOTIFY_EMAIL` | Um dos canais | Notificação imediata por e-mail via Resend. `LEAD_FROM_EMAIL` opcional (remetente verificado). |
| `LEAD_ALLOWED_ORIGINS` | Não | Origens CORS extras, separadas por vírgula (ex.: domínio próprio futuro). Preview da Vercel já funciona por ser mesma origem. |
| `LEAD_RATE_LIMIT_MAX` | Não | Máximo de POSTs por IP em 10 min (padrão 10). |
| `LEAD_ALLOW_LOG_ONLY` | Não | `true` só em homologação sem destino: aceita e só loga (sem dados pessoais). **Não usar em produção.** |

Se webhook **e** Resend estiverem configurados, os dois precisam responder
OK; falha em qualquer um → `502` (o receptor deduplica o retry pela
`Idempotency-Key`).

## Fluxo de homologação (antes de produção)

1. Configurar as envs no ambiente **Preview** da Vercel apontando o webhook
   para um destino de teste (ex.: webhook.site, planilha de teste ou n8n de
   homologação) — nunca testar com a planilha/CRM de produção.
2. Deploy de preview e testar no formulário real (`/comecar/` e um
   `/resources/<slug>/`): envio válido chega no destino de teste com
   `consent.granted=true` e `idempotency_key`.
3. Reenviar o mesmo e-mail/material no mesmo dia: resposta
   `duplicate:true` e o destino não recebe de novo (ou deduplica pela chave).
4. Testes negativos: sem marcar o checkbox o formulário nem envia; via
   `curl`, payload sem `consent` → `400`; e-mail inválido → `400`;
   `GET /api/lead` → `405`; origem externa → `403`.
5. Apontar o webhook de teste para uma URL que retorna erro: a função deve
   responder `502`, não sucesso.
6. Só então replicar as envs em **Production** com o destino real e fazer o
   deploy. **Não publicar em produção sem canal configurado** — a função
   responderá `503` de propósito.

Exemplo de teste local/homologação (dados fictícios):

```bash
curl -i -X POST "$PREVIEW_URL/api/lead" \
  -H 'Content-Type: application/json' \
  -d '{"nome":"Teste Homologacao","email":"teste@exemplo.com","whatsapp":"+5511999999999","origem":"material-gratuito","pagina":"/resources/guia-iniciante-5-dias/","consent":true,"marketing_opt_in":false,"consent_text_version":"privacy-terms-v1","lang":"pt"}'
```

## Pendência conhecida no front-end

O `ruan-unified.js` ainda libera o PDF/trial mesmo se o `POST /api/lead`
falhar (`catch` vazio, sem conferir o status). O backend agora responde erro
claro, mas decidir se o front bloqueia a liberação ou mostra aviso ao usuário
é decisão de produto — não foi alterado nesta tarefa para não mudar a
experiência sem aprovação.

## Opção B — No WordPress (Elementor Gratuito)

Instale o plugin gratuito **Fluent Forms**, crie um formulário com `Nome`,
`E-mail` e `WhatsApp` e configure a notificação por e-mail ou webhook
diretamente no painel do WordPress. Manter o mesmo cuidado: consentimento
obrigatório registrado e destino testado em homologação antes de produção.

## Onboarding v2 — questionário completo (2026-12-24)

O `/comecar/` coleta e envia no mesmo `POST /api/lead`: nome, e-mail, WhatsApp,
consentimento, marketing opt-in, idioma, origem/página, `client_submission_id`,
`questionario_versao=onboarding-v2`, início do questionário e `questionario` com
objetivo, nível, local/equipamento, preferência alimentar, duração, frequência
semanal e barreira (PT + EN). Para origem `comecar-onboarding`, a API exige
WhatsApp e todas as respostas obrigatórias; sem consentimento retorna
`consent_required`. O front só libera o trial após resposta `ok`; em falha,
mantém o formulário e permite tentar de novo com a mesma chave de idempotência.

Destino homologação/banco: configurar `LEAD_WEBHOOK_URL` para o endpoint HTTPS
do backend/CRM que grava no banco, e `LEAD_WEBHOOK_SECRET` para autenticação.
O receptor deve deduplicar por header `Idempotency-Key`. Sem webhook/Resend, a
API retorna 503 propositalmente em vez de fingir que salvou.


## Teste local com webhook mock (sem rede externa, sem custo)

`tests/lead.mock.test.mjs` sobe um webhook fictício em `127.0.0.1`, importa
`api/lead.js` direto e roda 16 verificações com dados fictícios: onboarding
completo (200 + payload com questionário/consent + headers `Idempotency-Key`
e `X-Lead-Secret`), duplicado sem reenvio, sem consentimento (400),
onboarding incompleto (400 com `fields`), `GET` (405), origem externa (403),
content-type errado (415), webhook retornando 500 (502), nenhum canal
configurado (503) e `LEAD_ALLOW_LOG_ONLY=true` (200). Rodar da raiz:

```bash
node tests/lead.mock.test.mjs
```

Resultado em 2026-12-24: **16 passaram, 0 falharam**. Os logs emitidos no
teste contêm só hash curto e metadados — nenhum nome/e-mail/telefone completo.

## Checklist de env vars — homologação × produção

Nomes e placeholders em `.env.example` (nenhum segredo real no repositório).

**Homologação (Preview na Vercel ou local):**

- `LEAD_WEBHOOK_URL` → endpoint HTTPS do backend/CRM **de teste** (ou
  `http://localhost:<porta>/...` local; HTTP só é aceito para localhost).
- `LEAD_WEBHOOK_SECRET` → segredo de teste; o receptor valida o header
  `X-Lead-Secret`.
- Sem destino ainda? `LEAD_ALLOW_LOG_ONLY=true` **só** em homologação —
  aceita e loga sem dados pessoais; o lead não é gravado em lugar nenhum.
- `LEAD_ALLOWED_ORIGINS` só se o formulário for servido de outra origem;
  preview da Vercel já funciona por ser mesma origem.

**Produção (só com ordem de publicar):**

- `LEAD_WEBHOOK_URL` → endpoint HTTPS real do backend/CRM que grava no
  banco; receptor deduplicando pelo header `Idempotency-Key`.
- `LEAD_WEBHOOK_SECRET` → segredo real, definido só no painel da Vercel.
- Alternativa/complemento: `RESEND_API_KEY` + `LEAD_NOTIFY_EMAIL`
  (+ `LEAD_FROM_EMAIL` opcional, remetente verificado). Se webhook **e**
  Resend estiverem definidos, os dois precisam responder OK.
- `LEAD_ALLOW_LOG_ONLY` **ausente/false** em produção: sem canal, a função
  responde 503 de propósito em vez de fingir que salvou.
- `LEAD_RATE_LIMIT_MAX` opcional (padrão 10 POSTs/IP em 10 min, em memória
  por instância — limite durável exigiria KV/Upstash).


## A01/B01-B04 (29/12/2026)
- Fencing monotônico: takeover incrementa `fencing_token`; `complete`/`fail` exigem lease token + fencing token atual + lease vivo. Dono antigo não finaliza.
- Identidade: pessoa é e-mail/telefone normalizados; nova submissão legítima reutiliza o lead. E-mail e telefone de leads diferentes geram conflito, sem fusão automática.
- Consentimento: privacidade/termos é obrigatório e vira evento auditável idempotente `PRIVACY_TERMS`, separado do marketing opcional. Tracking só com cookie `accepted`.
- Tracking determinístico: `event_id = client_submission_id` em dataLayer/GA4/Meta (`eventID`), com dedupe local; Lead só após salvamento confirmado.
- Hash de payload canônico: ordem de chaves e espaços não geram conflito falso.

## Cinco P1 (29/12/2026)
- Autenticação: `api/lead` falha fechado (503) se o webhook estiver configurado sem `LEAD_WEBHOOK_SECRET`; claim/complete/fail sempre enviam `X-Lead-Secret`. Replay de complete/fail só é aceito com o lease+fencing token exatos que finalizaram; fail após complete conflita.
- Identidade: `lead_submissions.lead_id` não é mais único (migration `20261229200000_lead_identity_submissions`) — a mesma pessoa pode ter várias submissões ligadas ao mesmo lead. Claims concorrentes da mesma identidade são serializados com advisory lock transacional por e-mail/telefone normalizados; contato divergente no lead existente gera conflito, sem sobrescrever. WhatsApp BR sem `+` é normalizado para E.164.
- Consentimento: grant de marketing em lead pré-existente atualiza `marketingConsentAt` (monotônico) e gera evento auditável com texto, versão `marketing-v1` e `occurredAt`; privacidade/termos idem com a versão do texto aceito.
- Tracking: Lead (GA4/Meta) só em salvamento novo confirmado — duplicado não dispara; dedupe persistente por `event_id = client_submission_id` entre reloads; eventos `*_failed` ficam só no dataLayer, nunca viram conversão.
- CI/testes: arquivos TS formatados (Prettier), testes de concorrência (claim simultâneo, replay com token errado, identidade reutilizada, grant em lead existente) e mock da API (segredo ausente, headers de complete/fail, E.164).

## Sete P1 (29/12/2026)
- Outbox transacional `lead_delivery_outbox`: intenção de entrega por canal (`notify_email`/`participant_email`) grava na mesma transação do claim; takeover só reenvia canal não confirmado `SENT`; `complete` é bloqueado com entrega pendente. Chave de idempotência do provedor é determinística por submissão/canal.
- Heartbeat: `POST /leads/site/heartbeat` renova o lease (60s) durante envios, validando lease+fencing token; `api/lead` renova a cada 15s.
- Consentimento: versão do texto e `occurredAt` são derivados no servidor (cliente não forja); evento guarda `evidence_hash`, hash do IP e user-agent. Marketing recusado vira evento `DECLINED` auditável, sem rebaixar grant anterior.
- Tracking/atribuição: UTMs passam por allowlist/normalização no front, na API e no backend; conversão só após salvamento novo confirmado, `event_id = client_submission_id`.
- Identidade: e-mail canônico (caixa/espaços, Gmail sem pontos/`+tag`) e telefone BR canônico (9º dígito) com lock por identidade; conflito e-mail×telefone grava em `lead_identity_conflicts` (status `OPEN`) para reconciliação, sem fusão automática.
- Auth: webhook assinado com HMAC-SHA256 (`X-Lead-Signature`, timestamp ±5min, nonce de uso único anti-replay); rotação com `LEAD_WEBHOOK_SECRET_PREVIOUS`; `LEAD_WEBHOOK_REQUIRE_SIGNATURE=true` exige assinatura após o rollout. Sem assinatura, o segredo compartilhado continua aceito na transição.
- Testes: integração PostgreSQL real (`lead-submission.postgres.integration.spec.ts`) no CI — claim concorrente, takeover com outbox, heartbeat, identidade canônica, conflito registrado e replay de nonce.
- Deploy: rodar migration `20261229210000_lead_outbox_consent_auth` no backend antes de publicar; manter `LEAD_WEBHOOK_URL` em `.../api/v1/leads/site` e o mesmo `LEAD_WEBHOOK_SECRET` nos dois lados.

## Seis P1 restantes (29/12/2026)
- **Outbox com consumidor**: payload mínimo de entrega fica em
  `lead_submissions.delivery_payload` (apagado ao concluir);
  `POST /api/v1/leads/site/recover` reivindica atomicamente submissões
  FAILED/lease expirado com entregas pendentes vencidas (`next_attempt_at`,
  backoff de 60s) e devolve payload + canais não enviados com novo
  fencing token. `api/lead-outbox.js` é o consumidor (Bearer `CRON_SECRET`),
  disparado a cada minuto pelo worker do backend
  (`LEAD_OUTBOX_CONSUMER_URL` + `LEAD_OUTBOX_CRON_SECRET`) e diariamente
  pelo cron da Vercel como reserva.
- **Heartbeat/lease**: `api/lead` renova o lease de forma aguardada antes
  de cada envio externo e para se perder o lease; `markDelivery` é uma
  atualização atômica condicionada a lease+fencing+lease vivo na relação,
  então dono antigo não marca entrega após takeover. `complete` só fecha
  atomicamente sem entregas pendentes.
- **Consentimento**: marketing ausente vai `null` (não vira recusa);
  recusa posterior revoga `marketingConsentAt`; decisão vale pela data da
  submissão, retry antigo não sobrescreve decisão mais nova; evidência
  amarra ação/versão/hash do payload.
- **Identidade**: e-mail canônico com `+tag` nos provedores que o ignoram,
  telefone BR canônico com 9º dígito (inclusive legado sem 9 na busca),
  conflito de identidade único por submissão (`skipDuplicates`).
- **Testes**: integração PostgreSQL cobre recover + dono antigo barrado +
  revogação; mocks cobrem consumidor do outbox e marketing ausente.
