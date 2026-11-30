import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const html = readFileSync(resolve(root, 'public/index.html'), 'utf8');
const js = readFileSync(resolve(root, 'public/assets/site.js'), 'utf8');
const css = readFileSync(resolve(root, 'public/assets/site.css'), 'utf8');
const requiredIds = [
  'plans',
  'checkout',
  'checkout-form',
  'selected-plan',
  'close-checkout',
  'checkout-message',
  'cookie-consent',
  'cookie-accept',
  'cookie-reject',
  'cookie-preferences',
  'year',
  'whatsapp-sales-link',
  'faq-whatsapp-link',
  'final-whatsapp-link',
  'avaliacoes-google',
];
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
assert.deepEqual(
  [...new Set(duplicates)],
  [],
  'HTML must not contain duplicate IDs',
);
for (const id of requiredIds)
  assert.ok(
    ids.includes(id),
    'Required landing-page element is missing: #' + id,
  );
const jsSelectors = [
  ...js.matchAll(/querySelector\\(['\"]#([^'\"]+)['\"]\\)/g),
].map((match) => match[1]);
const optionalLegacySelectors = new Set(['lead-form', 'lead-message']);
const unresolvedSelectors = [...new Set(jsSelectors)].filter(
  (id) => !ids.includes(id) && !optionalLegacySelectors.has(id),
);
assert.deepEqual(
  unresolvedSelectors,
  [],
  'Every active frontend selector must resolve in the page or be explicitly optional',
);

assert.match(
  html,
  /Treino Essencial/,
  'Landing page must present the approved product',
);
assert.match(
  js,
  /\/api\/v1\/checkout\/products/,
  'Frontend must call the existing product endpoint',
);
assert.match(
  js,
  /\/api\/v1\/checkout\/sessions/,
  'Direct purchase must use the backend checkout endpoint',
);
assert.match(
  js,
  /\/api\/v1\/checkout\/contact-options/,
  'WhatsApp destination must come from backend configuration',
);
assert.match(
  js,
  /\/api\/v1\/leads/,
  'Lead capture must use the existing leads endpoint',
);
assert.match(
  js,
  /whatsappConsent/,
  'Transactional WhatsApp consent must be explicit',
);
assert.match(
  js,
  /META_CONSENT_KEY/,
  'Marketing tracking must remain consent-aware',
);
assert.doesNotMatch(
  html,
  /R\$\s*27[,.]90/,
  'Price must not be hardcoded in the frontend',
);
assert.match(
  html,
  /robots" content="noindex,nofollow"/,
  'Homologation must not be indexed',
);
assert.ok(
  existsSync(resolve(root, 'public/privacy.html')),
  'Privacy page must exist',
);
assert.ok(
  existsSync(resolve(root, 'public/terms.html')),
  'Terms page must exist',
);
assert.ok(
  css.includes('@media (max-width: 680px)'),
  'Mobile layout breakpoint must exist',
);
assert.ok(
  css.includes(':focus-visible'),
  'Visible keyboard focus styles must exist',
);
const requiredVideoAssets = [
  'ruan-trajetoria-landing.mp4',
  'ruan-trajetoria-poster.jpg',
  'ruan-trabalho-institucional-web.mp4',
  'ruan-trabalho-institucional-poster.jpg',
  'consultoria-promocional-web.mp4',
  'consultoria-promocional-poster.jpg',
  'rk-monogram-teal.png',
  'ruan-hero-arms-crossed.png',
  'ruan-hero-cutout.png',
];
for (const asset of requiredVideoAssets) {
  assert.ok(
    existsSync(resolve(root, 'public/assets', asset)),
    'Required landing media asset is missing: ' + asset,
  );
}
const videoTriggers = [...html.matchAll(/class="video-open"/g)];
assert.equal(
  videoTriggers.length,
  3,
  'Landing page must present the three approved video covers',
);
assert.match(
  html,
  /<dialog id="video-lightbox"/,
  'Video playback must use an accessible fullscreen dialog',
);
assert.match(
  html,
  /<video id="lightbox-video" controls playsinline preload="none"/,
  'Fullscreen video must expose native controls without preloading media',
);
assert.match(
  css,
  /\.video-frame[\s\S]*?aspect-ratio: 16 \/ 9/,
  'Video covers must use a horizontal 16:9 format',
);
assert.match(
  css,
  /\.video-lightbox-close/,
  'Fullscreen video must provide a visible close control',
);
assert.match(
  html,
  /href="#avaliacoes-google"/,
  'Primary navigation must link directly to Google reviews',
);
assert.match(
  html,
  /href="#duvidas"/,
  'Primary navigation must link to the FAQ',
);
assert.equal(
  [...html.matchAll(/class="google-review-card"/g)].length,
  4,
  'The consolidated Google reviews section must keep all four unique public reviews',
);
assert.match(
  html,
  /href="#feedbacks-whatsapp"/,
  'The results navigation item must point to the unified WhatsApp stories section',
);
assert.doesNotMatch(
  html,
  /class="results-section|id="resultados"|RESULTADOS REAIS <span/,
  'The redundant standalone results section must be removed',
);
assert.match(
  html,
  /DEPOIMENTOS E HISTÓRIAS REAIS/,
  'The unified WhatsApp stories section must remain visible',
);
assert.equal(
  [...html.matchAll(/class="wa-feedback-card"/g)].length,
  13,
  'All WhatsApp feedback and student story images must be in the single carousel',
);
const requiredStudentStoryAssets = [
  'whatsapp-feedback-michele.jpg',
  'whatsapp-feedback-evolucao.jpg',
  'whatsapp-feedback-aluna1.jpg',
  ...Array.from({ length: 9 }, (_, index) =>
    'relato-transformacao-' + String(index + 1).padStart(2, '0') + '.jpg',
  ),
  'relato-feedback-whatsapp-10.jpg',
];
for (const asset of requiredStudentStoryAssets) {
  const assetPath = asset.startsWith('relato-')
    ? resolve(root, 'public/assets/alunos', asset)
    : resolve(root, 'public/assets', asset);
  assert.ok(existsSync(assetPath), 'Student story asset is missing: ' + asset);
}
assert.match(
  css,
  /\.wa-feedbacks-gallery\s*\{[^}]*flex-direction:\s*row/s,
  'WhatsApp stories must use a horizontal carousel track',
);
assert.match(
  css,
  /\.wa-feedbacks-gallery \.wa-feedback-card\s*\{[^}]*flex:\s*0 0 100%/s,
  'Only one WhatsApp story card must occupy each carousel viewport',
);
assert.match(
  js,
  /const cardsPerPage = 1;/,
  'Carousel navigation must advance one story at a time',
);
assert.match(
  css,
  /\.google-reviews-section/,
  'Google review section must have dedicated visual styling',
);

console.log('Landing page static checks passed.');
console.log(
  JSON.stringify(
    {
      requiredElements: requiredIds.length,
      uniqueIds: new Set(ids).size,
      legalPages: 2,
      mobileBreakpoint: true,
      backendEndpoints: 4,
      videos: videoTriggers.length,
      mediaAssets: requiredVideoAssets.length,
      priceSource: 'backend-only',
    },
    null,
    2,
  ),
);


// Desktop hero crop regression: keep the trainer's full head inside the banner.
assert.match(
  css,
  /@media\s*\(min-width:\s*681px\)\s*\{\s*\.hero-background\s*\{\s*object-position:\s*center\s+top\s*;/i,
  'Desktop hero image must be top-aligned so the trainer’s head is not cropped',
);


// The browser preview on port 4174 is served from the isolated premium homologation copy.
const premiumPreviewRoot = resolve(root, 'homologacao-premium-visual-20261129', 'public');
const premiumPreviewCss = readFileSync(resolve(premiumPreviewRoot, 'assets/site.css'), 'utf8');
const premiumPreviewHtml = readFileSync(resolve(premiumPreviewRoot, 'index.html'), 'utf8');
assert.match(
  premiumPreviewCss,
  /\.hero-background\s*\{\s*object-position:\s*70%\s+0%\s*;/i,
  'The served premium preview must keep the complete head visible on desktop',
);
assert.match(
  premiumPreviewHtml,
  /site\.css\?v=20261129-wa-carousel-r1/,
  'The served premium preview must request the updated desktop hero CSS',
);


// Desktop layout regression: large screens must not inherit narrow/mobile-like content widths.
for (const [label, stylesheet] of [
  ['source', css],
  ['premium preview', premiumPreviewCss],
]) {
  assert.ok(
    stylesheet.includes('--content-width: 1500px;'),
    label + ' must use a wide desktop content container',
  );
  assert.ok(
    stylesheet.includes('width: min(64%, 760px);'),
    label + ' must give the desktop hero copy enough width',
  );
  assert.ok(
    stylesheet.includes('font-size: clamp(50px, 5.3vw, 80px);'),
    label + ' must use desktop-scale hero typography',
  );
  assert.ok(
    stylesheet.includes('max-width: 1320px;'),
    label + ' must not constrain major desktop sections to a mobile-like width',
  );
}
