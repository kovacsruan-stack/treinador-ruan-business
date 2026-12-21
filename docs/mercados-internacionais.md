# Mercados internacionais (21/12/2026)
Backend decide mercado/preço/moeda a partir do país de origem confirmado na triagem (IP do site é só exibição).
Mercados: BR, PT, EU (zona do euro), US, CA, OTHER (USD). Idioma: pt para BR/PT/lusófonos, en demais.
Essencial único: BR R$47,90; PT/EU €29,90; US/OTHER US$29,90; CA CAD39,90.
Consultoria mensal: BR R$197; PT/EU €69; US/OTHER US$89; CA CAD119. Upgrade abate o Essencial no 1º mês (cupons no seed/catálogo).
Fonte de verdade em código: src/modules/catalog/domain/market-pricing.ts; persistência: product_prices + orders.market/country_code/language.
Falta: produção (host/banco/backup/monitoramento), WhatsApp API/número dedicado, MFIT fora do Brasil, homologação Stripe/WhatsApp/Instagram/IA, checkout recorrente da Consultoria e roteiro EN. Sem merge/deploy nesta etapa.
