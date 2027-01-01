const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('late consent initializes tracking and replays page events', () => {
  const tracking = read('public/assets/tracking.js');
  const site = read('public/assets/site.js');
  assert.match(tracking, /rk:consent/);
  assert.match(tracking, /__rkConsentPending/);
  assert.match(tracking, /fbq\('consent', 'grant'\)/);
  assert.match(tracking, /__rkViewContentSent/);
  assert.match(tracking, /includes\('\/comecar'\)/);
  assert.match(site, /rkTrackingConsent\(true\)/);
  assert.doesNotMatch(site, /fbq\('init'/);
});

test('lead UX never shows success on permanent or transient failure', () => {
  const unified = read('public/assets/tema/ruan-unified.js');
  assert.match(unified, /leadResult && leadResult\.saved/);
  assert.match(unified, /result && result\.saved/);
  assert.match(unified, /Contato inválido: confira o WhatsApp com DDD\./);
  assert.match(unified, /fields\.includes\('whatsapp'\)/);
  assert.match(unified, /rkRotateSubmissionId/);
  assert.match(unified, /Retry-After/);
  assert.doesNotMatch(unified, /API do lead nao e barreira/);
});

test('CAPI logs every skip reason without PII or secret', () => {
  const lead = read('api/lead.js');
  assert.match(lead, /marketing_tracking_consent_absent/);
  assert.match(lead, /reason: 'target_empty'/);
  assert.match(lead, /reason: 'token_absent'/);
  assert.match(lead, /events_received/);
  assert.match(lead, /fbtrace_id/);
  assert.match(lead, /lead_saved_email_pending/);
  assert.match(lead, /lead_webhook_claim/);
});

test('trial URL is the working MFIT challenge in server and outbox', () => {
  for (const file of ['api/lead.js', 'api/lead-outbox.js']) {
    const source = read(file);
    assert.match(source, /https:\/\/desafio\.mfitpersonal\.com\.br\/desafio\/157r/, file);
    assert.doesNotMatch(source, /https:\/\/www\.mfitpersonal\.com\.br\/157r/, file);
    assert.doesNotMatch(source, /onboarding@resend\.dev/, file);
  }
  const { TRIAL_URL, verifiedLeadFromEmail } = require('../api/lead');
  assert.equal(TRIAL_URL, 'https://desafio.mfitpersonal.com.br/desafio/157r');
  const previous = process.env.LEAD_FROM_EMAIL;
  process.env.LEAD_FROM_EMAIL = 'Site <onboarding@resend.dev>';
  assert.equal(verifiedLeadFromEmail(), '');
  if (previous === undefined) delete process.env.LEAD_FROM_EMAIL;
  else process.env.LEAD_FROM_EMAIL = previous;
});
