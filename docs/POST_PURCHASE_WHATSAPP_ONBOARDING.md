> **DECISÃO DE ESCOPO VIGENTE (30/11/2026):** este projeto é uma operação enxuta para vender produtos digitais e entregar o produto comprado pelo WhatsApp após confirmação do pagamento. Não é SaaS e não deve ganhar funcionalidades especulativas. Não implementar login. Priorizar exclusivamente checkout/Stripe, pedido pago, vínculo comprador-produto, WhatsApp, triagem Essencial quando aplicável, acesso MFIT/material, idempotência, recuperação de falhas e homologação ponta a ponta. O que não for necessário à venda/entrega fica adiado. A decisão completa e obrigatória está em [docs/PRODUCT_SCOPE_FREEZE.md](PRODUCT_SCOPE_FREEZE.md) e prevalece sobre roadmaps/backlogs anteriores.
># Post-purchase WhatsApp onboarding

## Customer journey

1. Stripe Checkout redirects to `checkout-success.html` with its Checkout Session ID.
2. The success page calls `GET /api/v1/checkout/confirmation` and waits for the signed Stripe webhook to persist the local order as `PAID`.
3. The API retrieves the Stripe session independently, checks its paid state, verifies the session-to-order association and refuses canceled, refunded or charged-back orders.
4. When the official WhatsApp number and token secret are configured, the API creates a 48-hour HMAC-SHA256 token bound to the paid order and returns a `wa.me` deep link with a prefilled onboarding message.
5. When the buyer sends that message, the Meta webhook validates the token and requires the WhatsApp sender phone to match the phone attached to the order. Invalid or expired onboarding tokens are ignored and never sent to the AI.
6. The valid message enters the existing conversation orchestrator and AI flow. No OTP, password or manual code entry is required.
7. If payment is confirmed while the WhatsApp channel or token secret is unavailable, the API still returns `PAID` with `channelStatus: NOT_CONFIGURED`. The success page confirms the payment but never renders a WhatsApp link or keeps polling as if payment were pending.

## Required configuration

- `CHECKOUT_SUCCESS_URL`: HTTPS URL to the hosted `/checkout-success.html` page.
- `CHECKOUT_ACCESS_TOKEN_SECRET`: random secret with at least 32 characters; use a different secret per environment and store it in the secret manager.
- `WHATSAPP_PUBLIC_NUMBER`: official WhatsApp Business phone in international format, digits only or E.164.
- Stripe API/webhook credentials and Meta WhatsApp webhook credentials must be configured and homologated separately.

The local `.env.example` intentionally contains empty values. Do not commit secrets. The current repository `.env` is not modified by this implementation.

## Security and operational notes

- The API does not trust the browser redirect as proof of payment: it retrieves the Stripe Checkout Session and checks the paid local order.
- The token contains no customer PII, is signed with HMAC-SHA256, expires after 48 hours and is bound to the order's stored phone number.
- The token is a bearer credential and must not be logged, copied to analytics, or placed in third-party page resources. The success page is `noindex` and uses `no-referrer`; the API response is `no-store`.
- The link is reusable during its short validity window so a buyer can retry opening WhatsApp. The sender phone match prevents use from a different WhatsApp number. A database-backed one-time redemption ledger can be added if abuse telemetry later justifies it.
- Payment confirmation is independent from optional WhatsApp delivery configuration: a paid order is never reported as pending only because the official number or token secret is missing. In that case, no access token or WhatsApp URL is issued.
- Checkout startup validation still requires the official WhatsApp number and token secret when `CHECKOUT_ENABLED=true`; this fallback is defensive and does not authorize launching sales before delivery is ready.
- Existing customers can buy again with the same phone; the order is attached to the existing customer record. Marketing consent is only updated when the buyer explicitly opts in and is not silently reset on opt-out.
- No OTP, payment, WhatsApp message, migration, deployment or live provider call is executed by local tests.
