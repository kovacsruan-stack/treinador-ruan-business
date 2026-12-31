# Checkout + Backend + MFIT — homologação x produção (Essencial)

Estado auditado em 2026-12-31. Nada aqui ativa venda, cria cobrança live
ou autoriza tráfego pago.

## Oferta aprovada

- Essencial: US$ 29.90, pagamento único.
- Consultoria: US$ 89/mês, somente após 1 mês de Essencial.
  Na main auditada o checkout já cria sessão de assinatura para
  `CONSULTORIA-ACOMPANHADA` (mode subscription, cupom de upgrade);
  isso não prova venda live nem entrega ponta a ponta.
- Site público sem preço; preço só no checkout/termos.

## Ambientes (separação obrigatória)

| | Homologação | Produção |
|---|---|---|
| APP_ENVIRONMENT | `homologation` | `production` |
| Stripe | test (`sk_test_`, prices de teste) | live (`sk_live_`, prices live próprios) |
| Webhook | endpoint/segredo de teste | endpoint/segredo live próprios |
| Banco | separado | separado |
| Render | serviço de homologação | serviço de produção SEPARADO |
| CHECKOUT_ENABLED | só para teste controlado | só com aprovação explícita |

Regras no código (`src/shared/stripe-environment.ts`, fail-closed):
chave live recusada em homologação, chave test recusada em produção,
evento webhook com `livemode` divergente ignorado com auditoria, e
sessão só é paga com `payment_status='paid'`
(`no_payment_required` não marca PAID, não libera MFIT, não dispara
Purchase Meta — que já exigia `order.status='PAID'`).

Hoje só há relato de UM serviço Render (homologação). Backend de
produção separado NÃO está reconciliado: antes de qualquer venda live
é preciso criar/confirmar serviço + banco + envs de produção, sem
reaproveitar segredos de teste. A Vercel hospeda o site estático
(`public/`), não o backend NestJS.

## Fluxo provado por mock (sem dinheiro real)

checkout (idempotency-key, order PENDING) -> webhook assinado
(`checkout.session.completed`, `payment_status=paid`, valor/moeda =
catálogo) -> order PAID + journey PENDING + Purchase (só PAID,
dedupe por pedido) -> triagem exige order PAID -> entitlement
`ESSENTIAL_PURCHASE` -> link MFIT do protocolo (1 dos 16) só então.

Idempotência: `event.id` único em `webhookEvent`, order PAID não
reprocessa, Purchase com dedupe/lease, checkout com
Idempotency-Key + fingerprint.

## MFIT

- Trial é separado (código próprio) e nunca substitui os 16 links
  do Essencial (CAS-001, EMG-001..003, HPA-001..012).
- Link do Essencial só após pagamento comprovado E cadastro
  confirmado, pelo perfil. Entitlement automático existe na triagem;
  o ENVIO automático do link ao cliente não está provado no código
  auditado (nenhum caminho WhatsApp/admin lendo
  `customerProtocolAccess.mfitAccessUrl`) — tratar como entrega
  assistida até prova ponta a ponta em homologação.

## Furos conhecidos / bloqueios

1. Checkout live NÃO provado; prices de teste não valem para live.
   Price live US$ 29.90 (+ Adaptive Pricing, se aprovado) precisa ser
   criado na conta live e vinculado ao produto no banco de produção.
2. Adaptive Pricing (preço único USD convertido) está no PR #86 de
   homologação, não mergeado. Este PR reconcilia só o seed
   (`marketPrices` = USD 29.90/89 em todos os mercados, reusando os
   price IDs USD já existentes no seed); o catálogo runtime
   `src/modules/catalog/domain/market-pricing.ts` continua por
   mercado/moeda na main, então seed sozinho NÃO troca o preço
   cobrado. Não ativar Adaptive Pricing sem merge + teste.
3. Consultoria: rota de assinatura existe na main, sem prova live.
4. Entrega automática do link MFIT não provada (item acima).
5. Seed corrigido para USD 29.90/89 (produto + marketPrices) e rerun
   sem rebaixar produto; banco já existente precisa conferência
   manual de price/currency/stripePriceId/status por ambiente —
   o upsert de marketPrices atualiza as linhas dos mercados, mas
   não desativa linhas legadas fora da lista.
6. Compra teste live (cartão real, valor real, estorno) exige
   aprovação explícita do Ruan — não fazer sem o sim dele.

## Checklist antes de tráfego pago

- [ ] Serviço+banco Render de produção separados, envs conferidas
- [ ] Prices live criados e vinculados; webhook live 200 em teste real aprovado
- [ ] Compra live aprovada pelo Ruan + estorno conferido
- [ ] Entrega MFIT ponta a ponta provada (ou processo assistido definido)
- [ ] Purchase conferido no Events Manager (só pedido PAID)
- [ ] Consultoria: provar assinatura em homologação ou deixar fora da oferta
- [ ] Catálogo runtime (market-pricing.ts) reconciliado ao preço único USD ou PR #86 mergeado com teste
