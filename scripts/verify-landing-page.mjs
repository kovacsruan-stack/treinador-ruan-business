import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const html = readFileSync(resolve(root, 'public/index.html'), 'utf8');
const js = readFileSync(resolve(root, 'public/assets/site.js'), 'utf8');
const geoJs = readFileSync(resolve(root, 'public/assets/geo-i18n.js'), 'utf8');
const geoApi = readFileSync(resolve(root, 'api/geo.js'), 'utf8');
const css = readFileSync(resolve(root, 'public/assets/site.css'), 'utf8');
const terms = readFileSync(resolve(root, 'public/terms.html'), 'utf8');
const privacy = readFileSync(resolve(root, 'public/privacy.html'), 'utf8');

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
assert.deepEqual(
  [...new Set(duplicates)],
  [],
  'HTML must not contain duplicate IDs',
);

for (const id of [
  'cookie-consent',
  'cookie-accept',
  'cookie-reject',
  'cookie-preferences',
  'year',
  'oferta',
  'feedbacks-whatsapp',
  'avaliacoes-google',
  'duvidas',
]) {
  assert.ok(
    ids.includes(id),
    `Required landing-page element is missing: #${id}`,
  );
}

const jsSelectors = [...js.matchAll(/querySelector\(['"]#([^'"]+)['"]\)/g)].map(
  (match) => match[1],
);
const optionalSelectors = new Set(['lead-form', 'lead-message']);
const unresolvedSelectors = [...new Set(jsSelectors)].filter(
  (id) => !ids.includes(id) && !optionalSelectors.has(id),
);
assert.deepEqual(
  unresolvedSelectors,
  [],
  'Every active frontend selector must resolve in the page or be explicitly optional',
);

assert.match(html, /PROTOCOLO <span class="highlight-gold">ESSENCIAL<\/span>/);
assert.match(html, /geo-i18n\.js/);
assert.match(geoJs, /R\$ 47,90/);
assert.match(geoJs, /€ 29,90/);
assert.match(geoJs, /US\$29\.90/);
assert.match(geoJs, /CAD 39\.90/);
assert.match(geoJs, /'DE'/);
assert.match(geoApi, /x-vercel-ip-country/);
assert.doesNotMatch(geoJs, /URLSearchParams/);
assert.match(html, /SAIBA MAIS/);
assert.doesNotMatch(html, /FAZER A TRIAGEM/);
assert.match(html, /Olá! Quero saber do Protocolo Essencial\./);
assert.match(html, /Acesso ao protocolo no MFIT por 12 meses/);
assert.match(html, /7 dias de acompanhamento ativo no WhatsApp/);
assert.match(html, /30 dias de suporte para acesso e utilização/);
assert.match(html, /Não inclui consultoria individual nem revisão semanal/);
assert.match(html, /Relatos de alunos em acompanhamento ou consultoria/);
assert.match(html, /robots" content="noindex,nofollow"/);

for (const forbidden of [
  /buy\.stripe\.com\/test_/,
  /ambiente de teste/i,
  /Consultando o catálogo oficial/i,
  /ACESSO IMEDIATO/i,
  /R\$\s*27[,.]90/,
  /defaultNumber/,
  /wa\.me\/\d+/,
]) {
  assert.doesNotMatch(html, forbidden);
  assert.doesNotMatch(js, forbidden);
}

assert.match(terms, /Brasil R\$ 47,90/);
assert.match(terms, /Estados Unidos US\$ 29,90/);
assert.match(terms, /Canadá CAD 39,90/);
assert.match(terms, /Troca e reembolso/);
assert.match(terms, /checkout individual da Stripe/);
assert.match(privacy, /Dados de cartão são tratados pela Stripe/);
assert.match(privacy, /Não vendemos seus dados pessoais/);
assert.ok(existsSync(resolve(root, 'public/privacy.html')));
assert.ok(existsSync(resolve(root, 'public/terms.html')));
assert.ok(css.includes('@media (max-width: 680px)'));
assert.ok(css.includes(':focus-visible'));
assert.equal([...html.matchAll(/class="wa-feedback-card"/g)].length, 13);
assert.equal([...html.matchAll(/class="google-review-card"/g)].length, 4);
assert.equal([...html.matchAll(/class="video-open"/g)].length, 3);

console.log('Landing page checks passed.');
console.log(
  JSON.stringify(
    {
      uniqueIds: new Set(ids).size,
      legalPages: 2,
      testimonials: 13,
      googleReviews: 4,
      videos: 3,
      publicCheckout: false,
      stripeTestLink: false,
      geoIpLocalization: true,
    },
    null,
    2,
  ),
);
