// Vercel Root Directory deste projeto = public/; esta copia e a function publicada.
// Manter sincronizada com api/geo.js (tests/api-public-sync.test.mjs).
export const config = { runtime: 'edge' };

export default function handler(request) {
  const rawCountry =
    typeof request.headers?.get === 'function'
      ? request.headers.get('x-vercel-ip-country')
      : request.headers?.['x-vercel-ip-country'];
  const country = String(rawCountry || '')
    .trim()
    .toUpperCase();
  const body = { country: /^[A-Z]{2}$/.test(country) ? country : null };

  if (typeof Response !== 'undefined') {
    return Response.json(body, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
  return body;
}
