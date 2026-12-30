# Meta Pixel/CAPI + GA4/Google Ads

## Estado auditado em 30/12/2026

- GA4 existente: `G-F2GYK6YC5H`, carregado somente após consentimento.
- Backend já possui CAPI de `Purchase` após Stripe confirmar pagamento, com
  `event_id` estável, consentimento, hash de e-mail/telefone e deduplicação.
- Pixel ainda depende de escolher a conta de anúncios do Essencial:
  - Matriz Pixel: `1191784586702069`
  - Personal Trainer: `1544688287566100`
  - Conta Principal 01: o ID informado anteriormente não bateu com a leitura
    atual do portfólio; não usar sem reconferir no Gerenciador de Eventos.
- Nenhum ID/label de Google Ads foi encontrado; não inventar.

## Variáveis públicas (Vercel)

```text
META_PIXEL_ID=<pixel escolhido>
GA_MEASUREMENT_ID=G-F2GYK6YC5H
GOOGLE_ADS_ID=AW-<id da conta>
GOOGLE_ADS_LEAD_LABEL=<label da conversão de cadastro>
GOOGLE_ADS_CHECKOUT_LABEL=<label da conversão de checkout>
GOOGLE_ADS_PURCHASE_LABEL=<label da conversão de compra>
```

## Variáveis secretas (Render/backend, nunca no navegador/chat)

```text
META_PIXEL_ID=<mesmo pixel escolhido>
META_CONVERSIONS_API_ACCESS_TOKEN=<gerado no Gerenciador de Eventos>
PUBLIC_SITE_URL=https://treinador-ruan-business.vercel.app
META_TEST_EVENT_CODE=<somente durante teste no Gerenciador de Eventos>
```

Gerar o token: Gerenciador de Eventos da Meta → pixel escolhido →
Configurações → API de Conversões → Gerar token de acesso. Colar direto no
painel do Render. Não enviar o token por chat, e-mail ou commit.

## Eventos

| Etapa | Meta | GA4 | Google Ads |
|---|---|---|---|
| Página | PageView | page_view | — |
| Oferta | ViewContent | view_item | — |
| Cadastro trial | CompleteRegistration | generate_lead/sign_up | lead label |
| Checkout | InitiateCheckout | begin_checkout | checkout label |
| Pagamento confirmado | Purchase (CAPI) | purchase | purchase label |

Usar o mesmo `event_id` no Pixel e na CAPI. Não enviar nome, e-mail,
telefone, objetivo, nível, barreira, questionário ou qualquer dado de saúde
para Meta/Google. Compra só após confirmação do Stripe, nunca no clique.
