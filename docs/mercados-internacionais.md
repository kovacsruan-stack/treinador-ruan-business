# Preço único mundial (atualizado 25/12/2026)

País define apenas idioma/suporte. Não define preço nem moeda base.
- Protocolo Essencial: US$ 29,90, pagamento único.
- Consultoria Acompanhada: US$ 89/mês, sem crédito/abatimento do Essencial.
- Checkout Stripe sempre com Adaptive Pricing para converter para moeda local.
- Sem cupons de upgrade, sem discounts e sem promotion codes.
- Metadata: protocol_expiration=none, support_days=15, support_scope=simple_questions, upgrade_credit=none.
- Homologação exige APP_ENV=homologation, STRIPE_MODE=test e price IDs USD de teste explícitos em STRIPE_PRICE_TREINO_ESSENCIAL_USD e STRIPE_PRICE_CONSULTORIA_ACOMPANHADA_USD. Falha fechado sem isso.
- Fonte de verdade: src/modules/catalog/domain/market-pricing.ts.
