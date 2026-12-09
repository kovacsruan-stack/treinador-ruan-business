import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const html = read('public/index.html');
const js = read('public/assets/site.js');
const css = read('public/assets/site.css');
const checkoutController = read('src/modules/checkout/presentation/checkout.controller.ts');

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, 'HTML must not contain duplicate IDs');

const requiredIds = [
  'plans', 'essential-buy-cta', 'checkout-launch-message', 'cookie-consent',
  'cookie-accept', 'cookie-reject', 'cookie-preferences', 'year',
  'whatsapp-sales-link', 'final-whatsapp-link', 'avaliacoes-google',
  'video-lightbox', 'image-lightbox',
];
for (const id of requiredIds) assert.ok(ids.includes(id), `Missing required #${id}`);

const selectors = [...js.matchAll(/(?:document|[A-Za-z_$][\w$]*)\.querySelector\(\s*['"]#([\w-]+)['"]\s*\)/g)].map((match) => match[1]);
const optionalSelectors = new Set(['faq-whatsapp-link', 'lead-form', 'lead-message', 'transf-track', 'transf-prev', 'transf-next']);
const unresolved = [...new Set(selectors)].filter((id) => !ids.includes(id) && !optionalSelectors.has(id));
assert.deepEqual(unresolved, [], 'Every active frontend selector must resolve or be explicitly optional');

assert.match(html, /Treino Essencial/, 'Approved product must be presented');
assert.ok(js.includes('/api/v1/checkout/products'), 'Plans must load from the backend');
assert.ok(js.includes('/api/v1/checkout/direct-sessions'), 'Direct purchase must use the current backend checkout endpoint');
assert.ok(js.includes('/api/v1/checkout/contact-options'), 'WhatsApp destination must come from backend configuration');
assert.ok(js.includes('/api/v1/leads'), 'Lead capture must use the backend');
assert.match(checkoutController, /transactionalConsent !== true/, 'Checkout API must require explicit transactional WhatsApp consent');
assert.match(js, /META_CONSENT_KEY/, 'Marketing tracking must remain consent-aware');
assert.doesNotMatch(html, /R\\$\\s*27[,.]90/, 'Price must not be hardcoded in the frontend');
assert.match(html, /robots" content="noindex,nofollow"/, 'Current page must retain its explicit indexing policy');

for (const page of ['public/privacy.html', 'public/terms.html']) assert.ok(existsSync(resolve(root, page)), `Missing legal page: ${page}`);
assert.ok(css.includes('@media (max-width: 680px)'), 'Mobile breakpoint must exist');
assert.ok(css.includes(':focus-visible'), 'Visible keyboard focus styles must exist');

const assets = [...html.matchAll(/(?:src|poster)="\/assets\/([^"]+)"/gi)].map((match) => match[1]).filter((asset) => /\.(?:mp4|jpe?g|png|webp)$/i.test(asset));
for (const asset of assets) assert.ok(existsSync(resolve(root, 'public/assets', asset)), `Missing referenced media asset: ${asset}`);

const checkoutSuccess = read('public/assets/checkout-success.js');
assert.ok(checkoutSuccess.includes('/api/v1/checkout/confirmation'), 'Purchase confirmation must be server-verified');
assert.ok(checkoutSuccess.includes('/api/v1/triage/essential/public'), 'Post-purchase triage must use the public tokenized API');

console.log('Landing page static checks passed.');
console.log(JSON.stringify({ uniqueIds: ids.length, requiredIds: requiredIds.length, frontendSelectors: new Set(selectors).size, referencedMediaAssets: assets.length, legalPages: 2, checkout: 'backend direct session + server confirmation' }, null, 2));
