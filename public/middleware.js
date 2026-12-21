export const config = { matcher: '/api/geo' };

export default function middleware(request) {
  const country = String(request.headers.get('x-vercel-ip-country') || '')
    .trim()
    .toUpperCase();
  return Response.json(
    { country: /^[A-Z]{2}$/.test(country) ? country : null },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
