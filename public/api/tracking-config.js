// Public tracking identifiers only. Never return access tokens or secrets.
const clean = (value, pattern) => {
  const text = String(value || '').trim();
  return pattern.test(text) ? text : null;
};

function trackingConfig(env = process.env) {
  return {
    gaMeasurementId:
      clean(env.GA_MEASUREMENT_ID, /^G-[A-Z0-9]{6,20}$/) || 'G-F2GYK6YC5H',
    metaPixelId: clean(env.META_PIXEL_ID, /^\d{6,30}$/),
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
