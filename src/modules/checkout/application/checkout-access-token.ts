import { createHmac } from 'node:crypto';

export interface CheckoutAccessTokenPayload {
  version: 1;
  orderId: string;
  expiresAt: number;
}

export function createCheckoutAccessTokenSignature(
  encodedPayload: string,
  secret: string,
): string {
  return createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');
}

export function signCheckoutAccessToken(
  payload: CheckoutAccessTokenPayload,
  secret: string,
): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${encoded}.${createCheckoutAccessTokenSignature(encoded, secret)}`;
}
