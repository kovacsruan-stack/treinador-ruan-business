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
  const leadBranch = unified.match(
    /onboarding_lead_submit' \|\| eventName === 'resource_lead_submit'\) \{[^}]+\}/,
  )[0];
  assert.match(leadBranch, /if \(window\.rkTrackConversion\)/);
  assert.match(leadBranch, /else window\.fbq\('track', 'CompleteRegistration'/);
  assert.equal(
    (leadBranch.match(/fbq\('track', 'CompleteRegistration'/g) || []).length,
    1,
    'fbq direct is only the fallback when tracking.js is absent',
  );
});

test('P0: attribution requires marketing consent', () => {
  assert.match(
    unified,
    /function rkAttribution\(\) \{\s*\/\/ P0:[^\n]*\n\s*if \(!hasTrackingConsent\(\)\) return \{\};/,
  );
});

test('P1: duplicate lead does not fire conversion', () => {
  assert.match(unified, /if \(saved && !duplicateLead\) window\.rkTrack\('onboarding_lead_submit'/);
  assert.match(unified, /if \(!_r\.duplicate\) window\.rkTrack\('resource_lead_submit'/);
});

test('P1: failed lead is queued locally and flushed with same submission id', () => {
  assert.match(unified, /rk-pending-leads/);
  assert.match(unified, /rkFlushPendingLeads\(\);/);
  assert.match(unified, /noQueue: true/);
  assert.match(unified, /7 \* 24 \* 3600 \* 1000/);
});

test('P1: EN route rewrites to lang=en and JS honours it', () => {
  const sources = (vercel.rewrites || []).map((r) => r.source);
  assert.ok(sources.includes('/en'));
  assert.ok(sources.includes('/en/comecar'));
  assert.match(unified, /location\.pathname === '\/en'/);
  assert.match(unified, /get\('lang'\)/);
});
