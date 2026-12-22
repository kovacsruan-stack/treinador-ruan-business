# Mercados internacionais (21/12/2026)
Backend decide mercado/preço/moeda a partir do país de origem confirmado na triagem (IP do site é só exibição).
Mercados: BR, PT, EU (zona do euro), US, CA, OTHER (USD). Idioma: pt para BR/PT/lusófonos, en demais.
Essencial único: BR R$47,90; PT/EU €29,90; US/OTHER US$29,90; CA CAD39,90.
Consultoria mensal: BR R$197; PT/EU €69; US/OTHER US$89; CA CAD119. Upgrade abate o Essencial no 1º mês (cupons no seed/catálogo).
Fonte de verdade em código: src/modules/catalog/domain/market-pricing.ts; persistência: product_prices + orders.market/country_code/language.
Falta: produção (host/banco/backup/monitoramento), WhatsApp API/número dedicado, MFIT fora do Brasil, homologação Stripe/WhatsApp/Instagram/IA, checkout recorrente da Consultoria e roteiro EN. Sem merge/deploy nesta etapa.
## Price IDs Stripe por ambiente

`priceForCountry` aceita sobrescrever `stripePriceId` e `upgradeCouponId` por variáveis de ambiente, sem alterar amount/moeda/mercado:

- `STRIPE_PRICE_<PRODUTO>_<MERCADO>`: ID `price_...` do ambiente (ex.: `STRIPE_PRICE_TREINO_ESSENCIAL_BR`, `STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_US`).
- `STRIPE_COUPON_<PRODUTO>_<MERCADO>`: cupom de upgrade do ambiente (ex.: `STRIPE_COUPON_CONSULTORIA_ACOMPANHADA_BR`).

`<PRODUTO>` é o código do produto com hífen virando underscore (`TREINO_ESSENCIAL`, `CONSULTORIA_ACOMPANHADA`) e `<MERCADO>` é `BR`, `PT`, `EU`, `US`, `CA` ou `OTHER`. Sem a variável, valem os IDs live em `market-pricing.ts` (fallback). Valor de price sem prefixo `price_` é ignorado e cai no fallback live. Assim, homologação usa IDs de teste da Stripe via env (sem `sed` no build) e produção pode manter os IDs live sem configurar nada. Nunca misturar IDs live e de teste no mesmo ambiente: a chave Stripe do ambiente precisa ser do mesmo modo dos IDs configurados.
