const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const unified = fs.readFileSync(
  path.join(__dirname, '..', 'public/assets/tema/ruan-unified.js'),
  'utf8',
);
const vercel = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'),
);

test('P0: CompleteRegistration has a single dispatch path', () => {
  assert.match(unified, /window\.rkTrackConversion && window\.rkTrackConversion\('lead', cleanParams\)/);
  assert.doesNotMatch(unified, /fbq\('track', 'CompleteRegistration'/);
  assert.doesNotMatch(unified, /fbq\('trackSingle', id, 'CompleteRegistration'/);
});

test('P0: attribution requires marketing consent', () => {
  assert.match(unified, /function rkAttribution\(\) \{[^}]*if \(!hasTrackingConsent\(\)\) return \{\};/s);
});

test('P1: success only after saved lead, invalid contact is shown', () => {
  assert.match(unified, /leadResult && leadResult\.saved/);
  assert.match(unified, /Contato inválido: confira o WhatsApp com DDD\./);
  assert.match(unified, /rkShowLeadError\(leadForm, errEl, leadResult/);
  assert.doesNotMatch(unified, /API do lead nao e barreira/);
});

test('P1: failed transient lead is queued minimized for 24h', () => {
  assert.match(unified, /rk-pending-leads/);
  assert.match(unified, /rkFlushPendingLeads\(\);/);
  assert.match(unified, /noQueue: true/);
  assert.match(unified, /24 \* 3600 \* 1000/);
  assert.match(unified, /rkMinimizedLeadPayload/);
  assert.match(unified, /RK_PERMANENT_CODES/);
});

test('P1: EN route rewrites to lang=en and JS honours it', () => {
  const sources = (vercel.rewrites || []).map((r) => r.source);
  assert.ok(sources.includes('/en'));
  assert.ok(sources.includes('/en/comecar'));
  assert.match(unified, /location\.pathname === '\/en'/);
  assert.match(unified, /get\('lang'\)/);
});
