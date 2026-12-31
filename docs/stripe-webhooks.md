# Stripe webhooks — Treinador Ruan Business

Endpoint local: `POST /api/v1/webhooks/stripe`

## Required environment variables

- `STRIPE_SECRET_KEY`: Stripe restricted API key where possible, scoped to read the Charge and Invoice resources needed to resolve refund, dispute and early-fraud events.
- `STRIPE_WEBHOOK_SECRET`: signing secret (`whsec_...`) for this exact webhook destination.

Keep live and test credentials separate. Do not commit `.env`, print secrets in logs, or paste credentials into chat. Store production credentials in the deployment platform's secret manager.

## Events to enable

- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.paid`
- `invoice.payment_failed`
- `checkout.session.completed`
- `checkout.session.async_payment_succeeded`
- `checkout.session.async_payment_failed`
- `charge.refunded`
- `charge.dispute.created`
- `radar.early_fraud_warning.created`

Do not enable unrelated events. The receiver verifies `Stripe-Signature` against the exact raw request body, stores the event ID with the database changes in one transaction, and treats duplicate deliveries as successful no-ops.

## Customer linking contract used by Checkout

When creating a Checkout Session from an authenticated local customer, set `client_reference_id` to the local `Customer.id` and also set `subscription_data.metadata.localCustomerId` to the same UUID. Do not accept this ID from an unauthenticated browser request; derive it from the authenticated server-side customer. The webhook uses these values to associate the Stripe Customer with the local customer. Subscription lifecycle events without a local mapping return a retryable error rather than silently granting or dropping access.

## Access behavior

- `active` / `trialing`: WhatsApp member features stay active.
- `invoice.paid`: update paid-through date and reactivate member access.
- `invoice.payment_failed` / `past_due`: preserve only the last successfully paid period; after it expires, move to recovery only when a valid marketing consent exists, otherwise block.
- cancellation: preserve access through the paid-through date; MFIT access is not revoked by this service.
- full refund, dispute, or early fraud warning: block WhatsApp access for the linked customer pending review.

The recovery-message queue is not yet dispatched by an operational worker. Any future dispatch must check current access state, consent/opt-out timestamps, and subscription state immediately before each send.

## Activation checklist

1. Complete isolated Stripe test-mode validation, then deploy to a public HTTPS endpoint only after explicit release approval.
2. Create the webhook destination in the intended Stripe mode and select only the events above.
3. Save that destination's signing secret in the production secret manager as `STRIPE_WEBHOOK_SECRET`.
4. Save a least-privilege Stripe restricted key as `STRIPE_SECRET_KEY`.
5. Ensure Checkout Session creation supplies the server-derived local customer ID in both fields above.
6. Send Stripe test events and verify duplicate delivery, payment recovery, cancellation-at-period-end, full refund, dispute, and early-fraud behavior before enabling live traffic.

## Atualização técnica — 23/11/2026

A migration 20261123210000_stripe_subscription_access_risk_block foi aplicada no banco local. Reembolso integral e disputa persistem um bloqueio de risco na assinatura; o alerta radar.early_fraud_warning.created também persiste o bloqueio quando a assinatura pode ser resolvida. A sincronização posterior não reativa os acessos bloqueados. O comportamento ainda precisa ser validado com eventos reais de teste do Stripe antes de qualquer ativação live.

## Homologacao local em modo de teste

Este procedimento nao habilita cobrancas reais. Execute somente com chaves `sk_test_` e segredo `whsec_` emitidos para um endpoint de teste. Nunca use credenciais live neste ambiente.

### 1. Preparar o ambiente

1. Confirme `CHECKOUT_ENABLED=false` enquanto a homologacao do webhook estiver isolada do fluxo comercial.
2. Configure `STRIPE_SECRET_KEY` com uma chave de teste e `STRIPE_WEBHOOK_SECRET` com o segredo gerado pelo Stripe CLI para a sessao atual.
3. Inicie a API local e confirme `GET http://127.0.0.1:3000/api/v1/health/ready` com HTTP 200.
4. Inicie o encaminhamento em outro terminal:

```powershell
stripe listen --forward-to http://127.0.0.1:3000/api/v1/webhooks/stripe
```

Copie o segredo `whsec_` exibido pelo CLI apenas para o `.env` local. O segredo pode mudar entre sessoes do CLI. Reinicie a API depois de alterar variaveis de ambiente.

### 2. Validar assinatura e idempotencia

Em outro terminal, envie um evento de teste:

```powershell
stripe trigger checkout.session.completed
```

O evento gerado pelo CLI pode nao conter os metadados e o pedido local exigidos pelo dominio; nesse caso, a resposta deve ser processada sem conceder acesso indevido. Para validar o caminho de negocio completo, use uma Checkout Session de teste criada pela propria aplicacao, associada a um cliente e pedido locais, e conclua o pagamento com um meio de pagamento de teste documentado pelo Stripe.

Repita a entrega do mesmo `event.id` usando a funcionalidade de resend do Dashboard/CLI. A segunda entrega deve retornar sucesso como duplicata e nao deve criar uma segunda jornada, repetir auditoria de pagamento ou reaplicar efeitos colaterais.

### 3. Matriz minima de cenarios

- Assinatura ausente, corpo bruto ausente ou assinatura invalida: HTTP 400, sem persistencia.
- Credenciais Stripe ausentes: HTTP 503, sem persistencia.
- Mesmo `event.id` entregue mais de uma vez: sucesso idempotente.
- Checkout concluido sem `payment_status=paid`: nenhum pedido marcado como pago. `no_payment_required` (cupom 100%/sessao gratuita) tambem NAO marca PAID, nao concede acesso MFIT e nao dispara Purchase.
- Evento com `livemode` divergente de `APP_ENVIRONMENT` (live em homologacao ou test em producao): ignorado com auditoria `STRIPE_EVENT_LIVEMODE_MISMATCH_IGNORED`, sem efeito comercial.
- Checkout com pedido inexistente ou associacao de sessao divergente: nenhum acesso concedido; registrar/observar erro conforme o caso.
- `invoice.paid`: atualizar `paidThrough` e reativar somente os acessos elegiveis.
- `invoice.payment_failed`: preservar acesso apenas ate o fim do periodo ja pago; apos a expiracao, aplicar bloqueio/recovery conforme consentimento.
- Cancelamento ao fim do periodo: preservar acesso ate `paidThrough`.
- Reembolso parcial: nao revogar automaticamente o pedido apenas por ser parcial.
- Reembolso integral, disputa e alerta de fraude: bloquear acesso e manter o bloqueio durante sincronizacoes posteriores.

Registre para cada caso o `event.id`, tipo, HTTP retornado, estado do pedido/assinatura, estado de acesso e evidencias de auditoria. Remova dados pessoais dos registros compartilhados.

### 4. Criterios para encerrar homologacao

- Todos os cenarios aplicaveis acima foram executados com objetos de teste rastreaveis.
- Duplicatas nao repetem efeitos colaterais.
- Nenhum evento sem vinculo local concede acesso.
- Reembolso, disputa e fraude mantem bloqueios consistentes.
- Logs nao contem chaves, assinaturas, payloads integrais ou dados pessoais desnecessarios.
- Evidencias e resultados foram registrados em `docs/RELEASE_CHECKLIST.md`.

A homologacao nao autoriza ativar Checkout, trocar para credenciais live, publicar o endpoint ou iniciar cobrancas. Essas mudancas exigem revisao e aprovacao explicita de release.

## Fila dur?vel de webhooks ? implementa??o local

O endpoint valida a assinatura usando o corpo bruto e persiste o evento com status `PENDING`; a resposta HTTP n?o executa sincroniza??o financeira nem chamadas Stripe/Meta. O payload armazenado remove campos pessoais e segredos conhecidos, preservando identificadores e metadados necess?rios ao dom?nio.

O worker `StripeWebhookQueueWorker` usa `FOR UPDATE SKIP LOCKED`, lease com token de fencing, recupera??o de leases vencidos, lote limitado, backoff exponencial com jitter e dead-letter ap?s seis tentativas. A transa??o financeira mant?m os efeitos de pedido, jornada, acesso e auditoria at?micos.

**Ativa??o controlada:** `STRIPE_WEBHOOK_WORKER_ENABLED=false` por padr?o. S? habilitar depois de aplicar a migration `20261125110000_stripe_durable_webhook_queue` em banco de homologa??o, validar com objetos Stripe TEST e aprovar a janela de mudan?a. O worker n?o deve ser habilitado com credenciais live neste ambiente.

O envio website Meta CAPI ? executado pelo worker ap?s a transa??o financeira e usa o marcador idempotente `metaPurchaseSentAt`; falhas deixam o webhook em retry sem repetir a transa??o de pedido/jornada/acesso. A convers?o CTWA j? ? persistida como `MetaLeadEvent` na transa??o do pagamento. A reconcilia??o Stripe?pedido, alertas operacionais e homologa??o externa permanecem pendentes.

## Opera??o local e observabilidade da fila

O endpoint GET /api/v1/admin/operations/stripe-webhooks/queue exp?e somente contagens por estado, idade do item pendente/em processamento e tipo/data do dead-letter mais recente. Ele ? protegido pelo AdminLocalAccessGuard e permanece restrito ao acesso local; n?o retorna payload, identificador Stripe, dados do cliente ou mensagem de erro.

A migration foi aplicada e validada somente no banco isolado localhost:5432/treinador_ruan_test. A su?te PostgreSQL agora cobre persist?ncia idempotente, claim concorrente com tokens de lease distintos e recupera??o de lease expirado. O banco principal treinador_ruan continua sem essa migration.
