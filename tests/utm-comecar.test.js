const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const unified = fs.readFileSync(
  path.join(__dirname, '..', 'public/assets/tema/ruan-unified.js'),
  'utf8',
);

test('UTM do anuncio propaga da home para /comecar nos links internos', () => {
  assert.match(unified, /rkPropagateAttribution/);
  assert.match(unified, /a\[href\^="\/comecar"\], a\[href\^="\/en\/comecar"\]/);
  assert.match(unified, /url\.searchParams\.set\(k, current\[k\]\)/);
});

test('atribuicao persiste na sessao so apos consentimento e URL vence guardada', () => {
  assert.match(unified, /function rkCaptureAttribution\(\) \{\s*\/\/[^\n]*\n\s*if \(!hasTrackingConsent\(\)\) return;/);
  assert.match(unified, /sessionStorage\.setItem\('rk-attribution'/);
  assert.match(unified, /out\[k\] = current\[k\] \|\| stored\[k\] \|\| undefined/);
});

test('rkAttribution sem consentimento continua vazio (P0)', () => {
  assert.match(
    unified,
    /function rkAttribution\(\) \{\s*\/\/ P0:[^\n]*\n\s*if \(!hasTrackingConsent\(\)\) return \{\};/,
  );
});

test('redirect /en preserva query (UTM) ao trocar para lang=en', () => {
  for (const f of ['public/en/index.html', 'public/en/comecar/index.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.match(html, /location\.search\.slice\(1\)/, f);
  }
});
