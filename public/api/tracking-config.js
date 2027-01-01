// Vercel Root Directory deste projeto = public/; esta copia e a function publicada.
// Manter sincronizada com api/tracking-config.js (tests/api-public-sync.test.mjs).
// Public tracking identifiers only. Never return access tokens or secrets.
const clean = (value, pattern) => {
  const text = String(value || '').trim();
  return pattern.test(text) ? text : null;
};

// Dois pixels Meta disparam os mesmos eventos (contingencia entre contas):
// - primario: Matriz Pixel (conta Matriz), tambem usado pela CAPI no backend.
// - secundario: pixel antigo da conta Treinador 3, para a campanha dessa
//   conta otimizar por CompleteRegistration sem compartilhar dataset.
// IDs de pixel sao publicos (aparecem no navegador); env sobrescreve.
// META_PIXEL_ID_SECONDARY=none desliga o secundario.
const DEFAULT_META_PIXEL_ID = '1191784586702069';
const DEFAULT_META_PIXEL_ID_SECONDARY = '1363609741532417';

function metaPixelIds(env) {
  const primary =
    clean(env.META_PIXEL_ID, /^\d{6,30}$/) || DEFAULT_META_PIXEL_ID;
  const secondaryRaw = String(env.META_PIXEL_ID_SECONDARY || '')
    .trim()
    .toLowerCase();
  const secondary =
    secondaryRaw === 'none' || secondaryRaw === 'off'
      ? null
      : clean(env.META_PIXEL_ID_SECONDARY, /^\d{6,30}$/) ||
        (secondaryRaw ? null : DEFAULT_META_PIXEL_ID_SECONDARY);
  // Dedupe: mesmo ID duas vezes inicializaria o mesmo pixel em dobro.
  return [...new Set([primary, secondary].filter(Boolean))];
}

function trackingConfig(env = process.env) {
  const pixelIds = metaPixelIds(env);
  return {
    gaMeasurementId:
      clean(env.GA_MEASUREMENT_ID, /^G-[A-Z0-9]{6,20}$/) || 'G-F2GYK6YC5H',
    // Compatibilidade: metaPixelId continua sendo o primario.
    metaPixelId: pixelIds[0] || null,
    metaPixelIds: pixelIds,
    googleAdsId: clean(env.GOOGLE_ADS_ID, /^AW-\d{6,20}$/),
    googleAdsConversions: {
      lead: clean(env.GOOGLE_ADS_LEAD_LABEL, /^[A-Za-z0-9_-]{6,80}$/),
      checkout: clean(env.GOOGLE_ADS_CHECKOUT_LABEL, /^[A-Za-z0-9_-]{6,80}$/),
      purchase: clean(env.GOOGLE_ADS_PURCHASE_LABEL, /^[A-Za-z0-9_-]{6,80}$/),
    },
  };
}

async function handler(request) {
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'method_not_allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', Allow: 'GET' },
    });
  }
  return new Response(JSON.stringify(trackingConfig()), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}

async function nodeHandler(req, res) {
  const response = await handler({ method: req.method });
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(await response.text());
}

module.exports = nodeHandler;
module.exports.fetch = handler;
module.exports.trackingConfig = trackingConfig;
