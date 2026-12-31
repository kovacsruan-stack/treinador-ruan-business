# Meta Pixel/CAPI + GA4/Google Ads

## Estado auditado em 30/12/2026

- GA4 existente: `G-F2GYK6YC5H`, carregado somente após consentimento.
- Backend já possui CAPI de `Purchase` após Stripe confirmar pagamento, com
  `event_id` estável, consentimento, hash de e-mail/telefone e deduplicação.
- Dois pixels Meta disparam os mesmos eventos desde 31/12/2026
  (contingência entre contas, decisão do Ruan):
  - Primário — Matriz Pixel: `1191784586702069` (conta Matriz; é o pixel
    da CAPI `Purchase` no backend).
  - Secundário — pixel antigo da conta Treinador 3: `1363609741532417`.
    A Meta não deixou criar pixel novo nessa conta (só um conjunto de
    dados por conta) nem compartilhar o Matriz (código de verificação não
    chegou), então a campanha da Treinador 3 otimiza pelo pixel dela.
  - Personal Trainer: `1544688287566100` (não usado no Essencial).
  - Conta Principal 01: o ID informado anteriormente não bateu com a leitura
    atual do portfólio; não usar sem reconferir no Gerenciador de Eventos.
- Como funciona: `/api/tracking-config` devolve `metaPixelIds` com os dois
  IDs (padrão no código; `META_PIXEL_ID`/`META_PIXEL_ID_SECONDARY`
  sobrescrevem, `META_PIXEL_ID_SECONDARY=none` desliga o secundário).
  `site.js` e `tracking.js` inicializam cada ID uma única vez (guarda
  `window.__rkPixelsInit`) e um único `fbq('track', ..., {eventID})`
  alimenta os dois pixels com o mesmo `event_id` — cada pixel deduplica
  contra a sua CAPI. Nunca disparar o evento uma vez por pixel.
- Ressalva: a CAPI do backend continua só no pixel Matriz (token dele).
  `Purchase` server-side não chega ao pixel Treinador 3 até gerar token
  CAPI dele e o backend enviar para os dois.
- Nenhum ID/label de Google Ads foi encontrado; não inventar.

## Variáveis públicas (Vercel)

```text
META_PIXEL_ID=1191784586702069
META_PIXEL_ID_SECONDARY=1363609741532417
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
