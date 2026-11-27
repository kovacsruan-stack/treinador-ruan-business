# Meta Ads tracking

## Architecture

- Browser events are sent through Meta Pixel only after the visitor accepts marketing cookies.
- PageView fires after Pixel initialization.
- ViewContent and InitiateCheckout fire when the visitor selects a plan and opens checkout.
- Lead fires only after the backend successfully creates a Stripe Checkout Session.
- Purchase is sent server-side through Meta Conversions API only after the Stripe webhook confirms a paid order.
- The server uses a stable per-order event_id; a failed CAPI delivery is retried when Stripe redelivers the webhook.
- Email and phone are normalized and SHA-256 hashed before sending. Raw email/phone are not included in the CAPI payload.
- Marketing attribution fields are stored on the order only when marketing tracking consent was granted.

## Environment

Configure the following variables in the deployment environment:

    META_PIXEL_ID=
    META_CONVERSIONS_API_ACCESS_TOKEN=
    META_CONVERSIONS_API_VERSION=v25.0
    PUBLIC_SITE_URL=https://your-domain.example
    META_TEST_EVENT_CODE=

META_PIXEL_ID enables browser Pixel tracking. The access token and PUBLIC_SITE_URL additionally enable server-side Purchase events. META_TEST_EVENT_CODE must be removed after validation in Events Manager.

## Database

Apply the additive migration before deploying the application:

    npx prisma migrate deploy
    npx prisma generate

## Validation

1. Set a Pixel ID and test event code in a non-production environment.
2. Open the landing page in a clean browser session.
3. Accept marketing cookies and verify PageView in Meta Events Manager > Test Events.
4. Open a plan to verify ViewContent and InitiateCheckout.
5. Submit checkout and verify Lead.
6. Complete a Stripe test payment and verify server-side Purchase.
7. Confirm a rejected cookie choice sends no Pixel or CAPI events.
8. Remove the test event code before production.

## Operational notes

- The public config endpoint exposes only the Pixel ID, never the CAPI token.
- Checkout and the landing page continue to work if Meta is unavailable.
- CAPI failures return a retryable error to Stripe after recording the failure on the order.
- This integration does not activate Stripe checkout or publish products.
- Review the privacy and cookie policy with the real business identity and contact details before production.
