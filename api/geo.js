export default function handler(request, response) {
  const country = String(request.headers['x-vercel-ip-country'] || '')
    .trim()
    .toUpperCase();

  response.setHeader('Cache-Control', 'private, no-store');
  response.status(200).json({
    country: /^[A-Z]{2}$/.test(country) ? country : null,
  });
}
