# Entrega pos-pagamento - homologacao gratuita (2026-12-26)

Escopo: Essencial e Consultoria. Sem live, sem gasto, sem checkout publico, sem duplicar pedidos/acessos. Homologacao por testes automatizados/CI e protocolo documentado; nenhum pagamento real foi feito nesta etapa.

## Protocolo MFIT / outbox / jornada

1. Confirmar informacoes e onboarding do participante antes de liberar o link respectivo (Essencial ou Consultoria).
2. Somente evento de pagamento confirmado (PAID) libera acesso: pedido PAID, acesso ACTIVE, jornada iniciada e evento de outbox unico por pedido/protocolo.
3. Repeticao do mesmo evento (webhook duplicado) e idempotente: nao duplica pedido, acesso, jornada nem outbox.
4. Pagamento falho (FAILED/payment_failed) NAO libera acesso, nao inicia jornada e nao gera entrega MFIT.
5. Assinatura de webhook invalida e recusada antes de qualquer liberacao.
6. Link MFIT respectivo so apos PAID + confirmacao de informacoes/onboarding; sem preco/WhatsApp/bio/CREF nas mensagens.

## Matriz de provas (testes existentes)

- PAID Essencial/Consultoria (fluxo generico por produto): `src/modules/stripe-webhooks/application/stripe-webhook.service.spec.ts` - marca pedido pago, inicia jornada, persiste webhook; `src/modules/orders/application/order.service.spec.ts` - PAID provisiona entitlement ACTIVE e outbox ORDER_PAID na mesma transacao.
- Sem duplicar: stripe-webhook.service.spec.ts - mesmo evento repetido nao reprocessa; order.service.spec.ts - provisionamento idempotente, sem duplicar entitlement/outbox; outbox dedupe por chave.
- Falho nao libera: stripe-webhook.service.spec.ts - payment_failed marca pedido FAILED sem provisionar; invoice payment_failed marca assinatura PAST_DUE sem liberar.
- Assinatura invalida: stripe-webhook.service.spec.ts - rejeita assinatura invalida; e2e `test/app.e2e-spec.ts` - webhook sem assinatura retorna 400.
- Jornada/outbox: journey e outbox specs cobrem inicio de jornada, dedupe, retry e dead-letter sem duplicar entrega.
- MFIT: entrega do link respectivo apos PAID + onboarding confirmado (protocolo manual assistido nesta fase; nenhum link novo foi enviado nesta homologacao).

## Resultado

CI da main verde antes desta documentacao (commit c22a7a8). Esta PR dispara CI fresco; merge somente com CI verde. Pagamento live/checkout publico continuam bloqueados ate aprovacao expressa do Ruan.
