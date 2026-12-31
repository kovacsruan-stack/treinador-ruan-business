const test = require('node:test');
const assert = require('node:assert/strict');
const { trackingConfig } = require('../api/tracking-config');

test('returns existing GA4 and only valid public IDs', () => {
  const config = trackingConfig({
    META_PIXEL_ID: '1191784586702069',
    GOOGLE_ADS_ID: 'AW-123456789',
    GOOGLE_ADS_LEAD_LABEL: 'lead_label-1',
    META_CONVERSIONS_API_ACCESS_TOKEN: 'must-not-leak',
  });
  assert.equal(config.gaMeasurementId, 'G-F2GYK6YC5H');
  assert.equal(config.metaPixelId, '1191784586702069');
  assert.equal(config.googleAdsId, 'AW-123456789');
  assert.equal(config.googleAdsConversions.lead, 'lead_label-1');
  assert.equal(JSON.stringify(config).includes('must-not-leak'), false);
});

test('rejects invented or malformed identifiers', () => {
  const config = trackingConfig({
    META_PIXEL_ID: 'pixel',
    GOOGLE_ADS_ID: '123',
    GOOGLE_ADS_PURCHASE_LABEL: 'bad label!',
  });
  assert.equal(config.metaPixelId, null);
  assert.equal(config.googleAdsId, null);
  assert.equal(config.googleAdsConversions.purchase, null);
});
