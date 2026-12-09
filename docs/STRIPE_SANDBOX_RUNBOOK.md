# Stripe Sandbox — homologação local

## Escopo e isolamento

- Use exclusivamente a conta Stripe Sandbox autorizada para este projeto.
- Não use `stripe listen --live`, chaves `sk_live_`/`rk_live_` ou o perfil Live.
- `CHECKOUT_ENABLED` deve permanecer `false` até a aprovação formal do lançamento.
- Não use dados pessoais reais nos pagamentos de teste.
- Segredos devem permanecer no `.env` local ou em um gerenciador de segredos; nunca os copie para tickets, logs ou commits.

## Pré-requisitos

1. Stripe CLI instalada e autenticada em modo `test` (`stripe whoami --format json`).
2. API local iniciada manualmente pelo operador, quando autorizado.
3. Variáveis de sandbox configuradas localmente: `STRIPE_SECRET_KEY` (`sk_test_`), `STRIPE_WEBHOOK_SECRET` (`whsec_`), `CHECKOUT_ACCESS_TOKEN_SECRET` (mínimo 32 caracteres), URLs de sucesso/cancelamento HTTPS e `CHECKOUT_ENABLED=false` durante a preparação.
4. Produto e Price de teste com moeda BRL, valor de 2790 centavos e cobrança única, sem reutilizar IDs de outro produto/app.

## Criar/inspecionar recursos no Sandbox

Confira a identidade antes de qualquer comando de escrita:

```powershell
stripe whoami --format json
stripe products list --limit 100
stripe prices list --limit 100
stripe webhook_endpoints list --limit 100
```

Se o produto do Treino Essencial não existir no Sandbox, crie-o apenas depois de conferir que a conta ativa está em `mode: test`:

```powershell
stripe products create --name="Treino Essencial" --description="Produto digital Treinador Ruan — ambiente de homologação"
```

Crie o preço de teste de pagamento único usando o ID retornado pelo comando anterior:

```powershell
stripe prices create --product=prod_TEST_PRODUCT_ID --currency=brl --unit-amount=2790
```

Registre os IDs no `.env`/configuração local apropriada, não em arquivos versionados. Não altere o produto Live.

## Recursos criados no Sandbox autorizado

- Product de teste: `prod_Vhe8BWZ9aifWoX`
- Price de teste: `price_1UgEqkJKSqr8gbEaQ834Du1H`
- Valor: BRL 27,90 (`2790` centavos), `one_time`, `livemode=false`
- Metadata: `app=treinador-ruan-business`, `product_code=TREINO-ESSENCIAL`, `environment=test`

Esses IDs pertencem exclusivamente ao Sandbox e ainda não foram vinculados ao registro do produto no banco local. Não reutilize os IDs do catálogo de outro aplicativo.

## Webhook local

Com a API já iniciada pelo operador e a rota `POST /api/v1/webhooks/stripe` acessível:

```powershell
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,payment_intent.succeeded,payment_intent.payment_failed --forward-to http://127.0.0.1:3000/api/v1/webhooks/stripe
```

Copie o signing secret exibido pelo CLI diretamente para `STRIPE_WEBHOOK_SECRET` no `.env` local. Não imprima nem compartilhe o valor. Se alterar o secret, reinicie a API somente com autorização explícita.

## Matriz mínima de testes

- Pagamento aprovado com cartão de teste: order `PAID`, uma Journey `PENDING`, sem entitlement antes da triagem.
- Pagamento recusado: pedido não deve ganhar entitlement.
- Evento repetido: idempotência, sem duplicar pedido, Journey, entitlement ou outbox.
- Assinatura inválida: HTTP 400/401 e nenhum evento processado.
- Evento atrasado/duplicado: lease e retry sem regressão de estado.
- Triagem sem correspondência única: revisão humana, sem conceder acesso incorreto.
- Opt-in ausente, opt-out presente, conversa inativa ou janela de 24h expirada: nenhuma mensagem livre deve ser enviada.
- Outbox com Meta ausente: manter desabilitado; não tentar entrega real.

## Public post-payment triage

After the confirmation endpoint verifies a paid Stripe session, it may return a purpose-bound HMAC token (`purpose=essential-triage`, 48-hour TTL) when `CHECKOUT_ACCESS_TOKEN_SECRET` is configured. The success page submits the token in the JSON body to `POST /api/v1/triage/essential/public`; it is never placed in a URL. The API validates the signature, expiry, PAID order status and `TREINO-ESSENCIAL` order item before accepting only non-clinical training preferences. The endpoint is rate-limited to five attempts per ten minutes. Internal pending-review and protocol-assignment routes continue to require `InternalApiKeyGuard`.

The customer-facing form intentionally excludes pain, injury, diagnosis, medication and other health data. A unique published/approved protocol match grants the entitlement and activates the related pending Journey in the same database transaction. Ambiguous matches remain awaiting human review and do not grant access. Automatic MFIT delivery remains a separate pending integration and must not be inferred from a successful triage response.

## Workers

- `STRIPE_WEBHOOK_WORKER_ENABLED=false` por padrão.
- `WHATSAPP_OUTBOX_WORKER_ENABLED=false` por padrão.
- Habilitar workers somente em ambiente de teste isolado, com banco de teste e credenciais de Sandbox/Meta de teste. Nunca habilitar em produção antes de revisão operacional.

## Critério de conclusão

Homologação só é considerada aprovada depois de registrar os IDs dos objetos Sandbox, os resultados da matriz, a confirmação de que o webhook chegou com assinatura válida, a ausência de side effects Live e a reconciliação de pedido/Journey/triagem/entitlement/outbox. Testes unitários ou mocks não substituem essa execução integrada.

## WhatsApp — limites de segurança e resiliência

- Webhooks assinados com timestamp mais de cinco minutos no futuro são ignorados antes da persistência no CRM, evitando que relógios divergentes bloqueiem mensagens legítimas posteriores.
- A janela de atendimento livre da Meta é validada tanto no enqueue quanto imediatamente antes do envio. O timestamp de entrada precisa ser válido, não futuro e ter no máximo 24 horas.
- Mensagens fora da janela exigem template aprovado; o worker não converte automaticamente texto livre em template.
- Opt-in, opt-out e estado da conversa são revalidados antes do envio. Revogação de consentimento ou mudança de estado cancela a entrega.
- Sinais de dor, lesão, limitação, sintomas ou contexto médico são encaminhados para revisão humana. O conteúdo clínico não deve integrar o contexto, histórico, ferramentas ou fallback enviados a qualquer provedor de IA.
- A qualificação comercial determinística e a sincronização do lead não dependem da disponibilidade de um provedor de IA. Sem provedor configurado, os dados comerciais podem ser persistidos, mas nenhuma resposta automática é gerada ou enfileirada.
- Os testes cobrem sinais de saúde com e sem acentuação, negações explícitas, mensagens com sintomas positivos após negação, timestamps futuros, janela expirada, consentimento revogado, idempotência e falhas de provedor.

## Payment Links por pedido — sem domínio próprio

- Configure STRIPE_CHECKOUT_MODE=payment_link no ambiente local.
- A API cria primeiro o pedido local e depois um Payment Link exclusivo para esse pedido.
- orderId, localCustomerId e productCode são gravados no metadata do Payment Link e copiados pela Stripe para a Checkout Session.
- O link usa o preço fixo do catálogo, chave de idempotência por solicitação e limite de uma sessão concluída.
- Após o pagamento, a página hospedada pela Stripe redireciona para wa.me com um token HMAC de 48 horas.
- O backend valida assinatura, pedido PAID e telefone do remetente antes de aceitar o vínculo do WhatsApp.
- Sessões expiradas ou falhas iniciadas por Payment Link não cancelam o pedido local; uma nova tentativa pode reutilizar o mesmo link.
- O webhook assinado continua obrigatório: somente ele confirma o pagamento no banco e inicia a Journey pendente.
- O Payment Link elimina a necessidade de domínio próprio para a página de sucesso. O webhook de produção ainda precisa de endpoint público; para homologação local, use Stripe CLI.

- CHECKOUT_PUBLIC_URL é opcional. Quando configurada com HTTPS, a Stripe redireciona para /checkout-success?session_id={CHECKOUT_SESSION_ID}; a página existente consulta a confirmação, apresenta a triagem não clínica e depois oferece o WhatsApp.
- Use o subdomínio gratuito fornecido pelo host (por exemplo, *.vercel.app); não é necessário comprar domínio próprio. Sem CHECKOUT_PUBLIC_URL, o Payment Link usa o fallback wa.me com token de acesso HMAC vinculado ao pedido e ao telefone do cliente.
