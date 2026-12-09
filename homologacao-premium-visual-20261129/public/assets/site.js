const plansRoot = document.querySelector('#plans');
const checkoutSection = document.querySelector('#checkout');
const checkoutForm = document.querySelector('#checkout-form');
const message = document.querySelector('#checkout-message');
const selectedPlan = document.querySelector('#selected-plan');
const essentialBuyCta = document.querySelector('#essential-buy-cta');
let selectedProduct = null;
const META_CONSENT_KEY = 'tr_meta_marketing_consent_v1';
const CHECKOUT_IDEMPOTENCY_KEY = 'tr_checkout_idempotency_v1';
const CHECKOUT_FINGERPRINT_KEY = 'tr_checkout_fingerprint_v1';
const CHECKOUT_FINGERPRINT_SALT_KEY = 'tr_checkout_fingerprint_salt_v1';
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let metaPixelReady = false;
let metaPixelId = null;
let memoryCheckoutIdempotencyKey = null;
let memoryCheckoutFingerprint = null;
let memoryCheckoutFingerprintSalt = null;

function createCheckoutRequestId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();

  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (value) =>
    value.toString(16).padStart(2, '0'),
  ).join('');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join('-');
}

async function createCheckoutFingerprint(payload) {
  const normalizedPayload = JSON.stringify({
    name: payload.name,
    email: payload.email || null,
    phoneE164: payload.phoneE164,
    productCode: payload.productCode,
    leadId: payload.leadId || null,
    whatsappConsent: payload.whatsappConsent,
    marketingConsent: payload.marketingConsent,
  });

  let salt;
  try {
    salt = window.sessionStorage.getItem(CHECKOUT_FINGERPRINT_SALT_KEY);
    if (!salt) {
      salt = createCheckoutRequestId();
      window.sessionStorage.setItem(CHECKOUT_FINGERPRINT_SALT_KEY, salt);
    }
  } catch {
    memoryCheckoutFingerprintSalt ??= createCheckoutRequestId();
    salt = memoryCheckoutFingerprintSalt;
  }

  const fingerprintInput = salt + ':' + normalizedPayload;
  if (window.crypto?.subtle) {
    try {
      const digest = await window.crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(fingerprintInput),
      );
      return Array.from(new Uint8Array(digest), (value) =>
        value.toString(16).padStart(2, '0'),
      ).join('');
    } catch {
      // Use the local-only fallback when Web Crypto is restricted.
    }
  }

  // Fallback is only a local payload-change detector, never an auth token.
  let hash = 2166136261;
  for (let index = 0; index < fingerprintInput.length; index += 1) {
    hash = Math.imul(hash ^ fingerprintInput.charCodeAt(index), 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

async function getCheckoutIdempotencyKey(payload) {
  const fingerprint = await createCheckoutFingerprint(payload);
  if (
    memoryCheckoutIdempotencyKey &&
    memoryCheckoutFingerprint === fingerprint
  ) {
    return memoryCheckoutIdempotencyKey;
  }

  try {
    const storedKey = window.sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY);
    const storedFingerprint = window.sessionStorage.getItem(
      CHECKOUT_FINGERPRINT_KEY,
    );
    if (
      storedKey &&
      UUID_V4_PATTERN.test(storedKey) &&
      storedFingerprint === fingerprint
    ) {
      memoryCheckoutIdempotencyKey = storedKey;
      memoryCheckoutFingerprint = fingerprint;
      return storedKey;
    }
  } catch {
    // The in-memory fallback keeps the current page usable if storage is blocked.
  }

  memoryCheckoutIdempotencyKey = createCheckoutRequestId();
  memoryCheckoutFingerprint = fingerprint;
  try {
    window.sessionStorage.setItem(
      CHECKOUT_IDEMPOTENCY_KEY,
      memoryCheckoutIdempotencyKey,
    );
    window.sessionStorage.setItem(CHECKOUT_FINGERPRINT_KEY, fingerprint);
  } catch {
    // The request remains protected for retries in this page lifetime.
  }
  return memoryCheckoutIdempotencyKey;
}

function clearCheckoutIdempotencyKey() {
  memoryCheckoutIdempotencyKey = null;
  memoryCheckoutFingerprint = null;
  memoryCheckoutFingerprintSalt = null;
  try {
    window.sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY);
    window.sessionStorage.removeItem(CHECKOUT_FINGERPRINT_KEY);
    window.sessionStorage.removeItem(CHECKOUT_FINGERPRINT_SALT_KEY);
  } catch {
    // Storage may be disabled by the browser.
  }
}

function hasMarketingConsent() {
  try {
    return window.localStorage.getItem(META_CONSENT_KEY) === 'accepted';
  } catch {
    return false;
  }
}

function readCookie(name) {
  const prefix = name + '=';
  const entry = document.cookie
    .split('; ')
    .find((cookie) => cookie.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

function captureMetaClickId() {
  if (!hasMarketingConsent()) return null;
  const existing = readCookie('_fbc');
  if (existing) return existing;
  const clickId = new URLSearchParams(window.location.search).get('fbclid');
  if (!clickId || !/^[A-Za-z0-9_-]{10,200}$/.test(clickId)) return null;
  const value = 'fb.1.' + Date.now() + '.' + clickId;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie =
    '_fbc=' +
    encodeURIComponent(value) +
    '; Max-Age=7776000; path=/; SameSite=Lax' +
    secure;
  return value;
}

function trackMetaEvent(name, parameters = {}) {
  if (
    !hasMarketingConsent() ||
    !metaPixelReady ||
    typeof window.fbq !== 'function'
  )
    return;
  window.fbq('track', name, parameters);
}

function hideCookieConsent() {
  document.querySelector('#cookie-consent').hidden = true;
}

function showCookieConsent() {
  document.querySelector('#cookie-consent').hidden = false;
}

async function initializeMetaPixel() {
  if (!hasMarketingConsent() || metaPixelReady) return;
  try {
    if (!metaPixelId) {
      const response = await fetch('/api/v1/marketing/meta/config', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return;
      const config = await response.json();
      metaPixelId = config.pixelId;
    }
    if (!metaPixelId || !/^\d{6,30}$/.test(metaPixelId)) return;

    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod
          ? n.callMethod.apply(n, arguments)
          : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    })(
      window,
      document,
      'script',
      'https://connect.facebook.net/en_US/fbevents.js',
    );

    window.fbq('init', metaPixelId);
    metaPixelReady = true;
    trackMetaEvent('PageView');
  } catch {
    // Tracking must never prevent the landing page or checkout from working.
  }
}

function saveMarketingConsent(accepted) {
  try {
    window.localStorage.setItem(
      META_CONSENT_KEY,
      accepted ? 'accepted' : 'rejected',
    );
  } catch {
    accepted = false;
  }
  hideCookieConsent();
  if (accepted) {
    void initializeMetaPixel();
    return;
  }
  if (typeof window.fbq === 'function') window.fbq('consent', 'revoke');
  ['_fbp', '_fbc'].forEach((name) => {
    document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax; Secure';
  });
}

document.querySelector('#year').textContent = String(new Date().getFullYear());

const portrait = document.querySelector('.portrait');
if (portrait) {
  portrait.addEventListener(
    'error',
    () => {
      portrait.hidden = true;
      const fallback = document.querySelector('.portrait-fallback');
      if (fallback) fallback.hidden = false;
    },
    { once: true },
  );
}

const videoLightbox = document.querySelector('#video-lightbox');
const lightboxVideo = document.querySelector('#lightbox-video');
const closeVideoLightboxButton = document.querySelector(
  '#close-video-lightbox',
);
let videoTriggerToRestore = null;
let previousBodyOverflow = '';

function closeVideoLightbox() {
  if (videoLightbox.open) {
    videoLightbox.close();
    return;
  }
  resetLightboxVideo();
}

function resetLightboxVideo() {
  lightboxVideo.pause();
  lightboxVideo.removeAttribute('src');
  lightboxVideo.removeAttribute('poster');
  lightboxVideo.load();
  document.body.style.overflow = previousBodyOverflow;
  if (videoTriggerToRestore?.isConnected) videoTriggerToRestore.focus();
  videoTriggerToRestore = null;
}

document.querySelectorAll('.video-open[data-video-src]').forEach((trigger) => {
  trigger.addEventListener('click', async () => {
    const source = trigger.dataset.videoSrc;
    const poster = trigger.dataset.videoPoster;
    const title = trigger.dataset.videoTitle || 'Reprodução de vídeo';

    if (!source || !/^\/assets\/[a-z0-9._-]+\.mp4$/i.test(source)) return;

    videoTriggerToRestore = trigger;
    previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    videoLightbox.setAttribute('aria-label', title);
    lightboxVideo.poster = poster || '';
    lightboxVideo.src = source;
    videoLightbox.showModal();
    closeVideoLightboxButton.focus();

    try {
      await lightboxVideo.play();
    } catch {
      // Os controles permanecem disponíveis caso a reprodução automática seja bloqueada.
    }
  });
});

closeVideoLightboxButton.addEventListener('click', closeVideoLightbox);
videoLightbox.addEventListener('click', (event) => {
  if (event.target === videoLightbox) closeVideoLightbox();
});
videoLightbox.addEventListener('close', resetLightboxVideo);

function formatPrice(value, currency = 'BRL') {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(
    Number(value),
  );
}

function openCheckout(product) {
  selectedProduct = product;
  selectedPlan.textContent = `${product.name} · ${formatPrice(product.price, product.currency)}${product.billingType === 'RECURRING' ? '/mês' : ' pagamento único'}`;
  message.textContent = '';
  checkoutSection.hidden = false;
  document.body.style.overflow = 'hidden';
  trackMetaEvent('ViewContent', {
    content_ids: [product.code],
    content_name: product.name,
    content_type: 'product',
    currency: product.currency,
    value: Number(product.price),
  });
  trackMetaEvent('InitiateCheckout', {
    content_ids: [product.code],
    content_name: product.name,
    content_type: 'product',
    currency: product.currency,
    value: Number(product.price),
  });
  checkoutForm.querySelector('[name="name"]').focus();
}

if (essentialBuyCta) {
  essentialBuyCta.addEventListener('click', () => {
    openCheckout(selectedProduct || defaultEssentialProduct);
  });
}

function closeCheckout() {
  checkoutSection.hidden = true;
  document.body.style.overflow = '';
}

document
  .querySelector('#close-checkout')
  .addEventListener('click', closeCheckout);
document
  .querySelector('#cookie-accept')
  .addEventListener('click', () => saveMarketingConsent(true));
document
  .querySelector('#cookie-reject')
  .addEventListener('click', () => saveMarketingConsent(false));
document
  .querySelector('#cookie-preferences')
  .addEventListener('click', showCookieConsent);
checkoutSection.addEventListener('click', (event) => {
  if (event.target === checkoutSection) closeCheckout();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !checkoutSection.hidden) closeCheckout();
});

async function initializeOptionalWhatsAppContact() {
  const links = [
    document.querySelector('#header-whatsapp-link'),
    document.querySelector('#whatsapp-sales-link'),
    document.querySelector('#offer-whatsapp-link'),
    document.querySelector('#faq-whatsapp-link'),
    document.querySelector('#final-whatsapp-link'),
  ].filter(Boolean);

  if (links.length === 0) return;

  const defaultMessage =
    'Olá, Ruan! Tenho interesse em conhecer seus treinamentos e gostaria de mais informações.';

  const setupLinks = (url) => {
    links.forEach((link) => {
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.hidden = false;
      link.removeAttribute('aria-disabled');
      link.removeAttribute('tabindex');
      link.classList.remove('is-pending');
      link.addEventListener('click', () => trackMetaEvent('Contact'));
    });
  };

  // Immediate initialization with project-configured WhatsApp number
  const defaultNumber = '553899682082';
  const defaultTarget = new URL(`https://wa.me/${defaultNumber}`);
  defaultTarget.searchParams.set('text', defaultMessage);
  setupLinks(defaultTarget.toString());

  try {
    const response = await fetch('/api/v1/checkout/contact-options', {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (response.ok) {
      const options = await response.json();
      const target = new URL(options?.whatsapp?.url || 'https://invalid.local');
      if (
        options?.whatsapp?.enabled === true &&
        target.protocol === 'https:' &&
        target.hostname === 'wa.me' &&
        /^\d{8,15}$/.test(target.pathname.replace(/^\//, ''))
      ) {
        target.searchParams.set('text', defaultMessage);
        setupLinks(target.toString());
      }
    }
  } catch {
    // Non-blocking fallback to project configuration
  }
}

function setBuyButtonContent(priceString) {
  if (!essentialBuyCta) return;
  const priceHolder = essentialBuyCta.querySelector('.buy-cta-price');
  if (priceHolder) {
    priceHolder.textContent = priceString;
  } else {
    essentialBuyCta.innerHTML = `
      <span class="buy-cta-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
      </span>
      <span class="buy-cta-content">
        <span class="buy-cta-title">QUERO O TREINO ESSENCIAL</span>
        <span class="buy-cta-price-holder">POR <span class="buy-cta-price">${priceString}</span></span>
      </span>
      <span class="buy-cta-chevron" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </span>
    `;
  }
}

const defaultEssentialProduct = {
  code: 'TREINO-ESSENCIAL',
  name: 'Treino Essencial',
  price: 27.9,
  currency: 'BRL',
  billingType: 'ONE_TIME',
};

function renderEssentialPreview() {
  if (!plansRoot) return;
  plansRoot.replaceChildren();
  selectedProduct = defaultEssentialProduct;
  const preview = document.createElement('article');
  preview.className = 'plan-card plan-card-preview';

  const originalPrice = document.createElement('span');
  originalPrice.className = 'plan-original-price';
  originalPrice.innerHTML = 'DE <del>R$ 39,90</del> POR';

  const price = document.createElement('p');
  price.className = 'plan-price';
  price.textContent = formatPrice(
    defaultEssentialProduct.price,
    defaultEssentialProduct.currency,
  );

  const button = document.createElement('button');
  button.className = 'plan-button plan-immediate-button';
  button.type = 'button';
  button.textContent = 'ACESSO IMEDIATO';
  button.addEventListener('click', () =>
    openCheckout(selectedProduct || defaultEssentialProduct),
  );

  preview.append(originalPrice, price, button);
  plansRoot.append(preview);
  setBuyButtonContent(
    formatPrice(
      defaultEssentialProduct.price,
      defaultEssentialProduct.currency,
    ),
  );
  if (essentialBuyCta) {
    essentialBuyCta.disabled = false;
    essentialBuyCta.removeAttribute('aria-disabled');
  }
}

renderEssentialPreview();

async function loadPlans() {
  try {
    const response = await fetch('/api/v1/checkout/products', {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Não foi possível carregar os planos.');
    const catalogProducts = await response.json();
    const products = Array.isArray(catalogProducts)
      ? catalogProducts.filter(
          (product) => product?.code === 'TREINO-ESSENCIAL',
        )
      : [];
    if (products.length === 0) {
      selectedProduct = defaultEssentialProduct;
      renderEssentialPreview();
      return;
    }
    plansRoot.replaceChildren();
    selectedProduct = products[0];
    const formattedPrice = formatPrice(
      selectedProduct.price,
      selectedProduct.currency,
    );
    setBuyButtonContent(formattedPrice);
    if (essentialBuyCta) {
      essentialBuyCta.disabled = false;
      essentialBuyCta.removeAttribute('aria-disabled');
    }
    products.forEach((product) => {
      const card = document.createElement('article');
      card.className = 'plan-card';
      const originalPrice = document.createElement('span');
      originalPrice.className = 'plan-original-price';
      originalPrice.innerHTML = 'DE <del>R$ 39,90</del> POR';
      const price = document.createElement('p');
      price.className = 'plan-price';
      price.textContent = formatPrice(product.price, product.currency);
      const button = document.createElement('button');
      button.className = 'plan-button plan-immediate-button';
      button.type = 'button';
      button.textContent = 'ACESSO IMEDIATO';
      button.addEventListener('click', () => openCheckout(product));
      card.append(originalPrice, price, button);
      plansRoot.append(card);
    });
  } catch {
    selectedProduct = defaultEssentialProduct;
    renderEssentialPreview();
  }
}

checkoutForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selectedProduct) return;
  const submit = checkoutForm.querySelector('button[type="submit"]');
  const data = new FormData(checkoutForm);
  const payload = {
    name: String(data.get('name') || '').trim(),
    email: String(data.get('email') || '').trim() || undefined,
    phoneE164: String(data.get('phoneE164') || '').trim(),
    productCode: selectedProduct.code,
    leadId: (() => {
      try {
        return window.sessionStorage.getItem('tr_lead_id') || undefined;
      } catch {
        return undefined;
      }
    })(),
    whatsappConsent: data.get('whatsappConsent') === 'on',
    marketingConsent: data.get('marketingConsent') === 'on',
    marketingTrackingConsent: hasMarketingConsent(),
    metaFbp: hasMarketingConsent()
      ? readCookie('_fbp') || undefined
      : undefined,
    metaFbc: hasMarketingConsent()
      ? readCookie('_fbc') || undefined
      : undefined,
  };
  submit.disabled = true;
  submit.textContent = 'Preparando checkout…';
  message.textContent = '';
  try {
    const idempotencyKey = await getCheckoutIdempotencyKey(payload);
    const response = await fetch('/api/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 410) clearCheckoutIdempotencyKey();
      throw new Error(
        result.message || 'Não foi possível iniciar o pagamento.',
      );
    }
    if (!result.checkoutUrl || !/^https:\/\//.test(result.checkoutUrl))
      throw new Error('O provedor não retornou um checkout válido.');

    trackMetaEvent('Lead', {
      content_ids: [selectedProduct.code],
      content_name: selectedProduct.name,
      currency: selectedProduct.currency,
      value: Number(selectedProduct.price),
    });
    window.location.assign(result.checkoutUrl);
  } catch (error) {
    message.textContent =
      error instanceof Error
        ? error.message
        : 'Erro inesperado. Tente novamente.';
    submit.disabled = false;
    submit.innerHTML =
      'Continuar para pagamento <span aria-hidden="true">→</span>';
  }
});

const leadForm = document.querySelector('#lead-form');
const leadMessage = document.querySelector('#lead-message');
if (leadForm && leadMessage) {
  leadForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = leadForm.querySelector('button[type="submit"]');
    const formData = new FormData(leadForm);
    const email = String(formData.get('email') || '').trim();
    const phoneE164 = String(formData.get('phoneE164') || '').trim();
    const contactChannel = String(formData.get('contactChannel') || '');
    if (!email && !phoneE164) {
      leadMessage.textContent =
        'Informe e-mail ou WhatsApp para receber o contato.';
      return;
    }
    if (contactChannel === 'EMAIL' && !email) {
      leadMessage.textContent = 'Informe um e-mail para receber o retorno.';
      return;
    }
    if (contactChannel === 'WHATSAPP' && !phoneE164) {
      leadMessage.textContent = 'Informe um WhatsApp para receber o retorno.';
      return;
    }
    submit.disabled = true;
    leadMessage.textContent = 'Enviando seus dados...';
    const params = new URLSearchParams(window.location.search);
    const payload = {
      submissionKey: createCheckoutRequestId(),
      name: String(formData.get('name') || '').trim(),
      email: email || undefined,
      phoneE164: phoneE164 || undefined,
      contactChannel,
      utmSource: params.get('utm_source') || undefined,
      campaign: params.get('utm_campaign') || undefined,
      medium: params.get('utm_medium') || undefined,
      content: params.get('utm_content') || undefined,
      term: params.get('utm_term') || undefined,
      landingPath: window.location.pathname,
      fbclid: hasMarketingConsent()
        ? params.get('fbclid') || undefined
        : undefined,
      marketingConsent: formData.get('marketingConsent') === 'on',
    };
    try {
      const response = await fetch('/api/v1/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          result.message || 'N\u00e3o foi poss\u00edvel registrar seu contato.',
        );
      leadForm.reset();
      try {
        window.sessionStorage.setItem('tr_lead_id', result.id);
      } catch {
        /* Attribution is best-effort when storage is unavailable. */
      }
      leadMessage.textContent = 'Contato recebido. Obrigado!';
      trackMetaEvent('Lead', { content_name: 'Lead capture' });
    } catch (error) {
      leadMessage.textContent =
        error instanceof Error
          ? error.message
          : 'Erro inesperado. Tente novamente.';
    } finally {
      submit.disabled = false;
    }
  });
}
let savedConsent = null;
try {
  savedConsent = window.localStorage.getItem(META_CONSENT_KEY);
} catch {
  savedConsent = null;
}
if (!savedConsent && !window.location.search.includes('hide_cookies'))
  showCookieConsent();
if (hasMarketingConsent()) void initializeMetaPixel();
void loadPlans();
void initializeOptionalWhatsAppContact();

// Accessible mobile navigation for the compact landing-page layout.
const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
const primaryNavigation = document.querySelector('#primary-navigation');

if (mobileMenuToggle && primaryNavigation) {
  let isMenuOpen = false;

  const openMobileMenu = () => {
    isMenuOpen = true;
    primaryNavigation.classList.add('is-open');
    mobileMenuToggle.classList.add('is-open');
    mobileMenuToggle.setAttribute('aria-expanded', 'true');
    mobileMenuToggle.setAttribute('aria-label', 'Fechar menu');
    document.body.style.overflow = 'hidden';
  };

  const closeMobileMenu = () => {
    if (!isMenuOpen) return;
    isMenuOpen = false;
    primaryNavigation.classList.remove('is-open');
    mobileMenuToggle.classList.remove('is-open');
    mobileMenuToggle.setAttribute('aria-expanded', 'false');
    mobileMenuToggle.setAttribute('aria-label', 'Abrir menu');
    document.body.style.overflow = '';
  };

  mobileMenuToggle.addEventListener('click', (event) => {
    event.stopPropagation();
    if (isMenuOpen) {
      closeMobileMenu();
    } else {
      openMobileMenu();
    }
  });

  primaryNavigation.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      closeMobileMenu();
    });
  });

  document.addEventListener('click', (event) => {
    if (
      isMenuOpen &&
      !primaryNavigation.contains(event.target) &&
      !mobileMenuToggle.contains(event.target)
    ) {
      closeMobileMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && isMenuOpen) {
      closeMobileMenu();
      mobileMenuToggle.focus();
    }
  });

  window.addEventListener(
    'resize',
    () => {
      if (window.innerWidth > 680 && isMenuOpen) {
        closeMobileMenu();
      }
    },
    { passive: true },
  );
}

// ==========================================================================
// SEÇÕES 7 A 12: INTERAÇÕES (CARROSSÉIS, ACCORDION, ZOOM DE IMAGENS, CTA)
// ==========================================================================

// 1. Carrossel de Transformações
const transfTrack = document.querySelector('#transf-track');
const transfPrev = document.querySelector('#transf-prev');
const transfNext = document.querySelector('#transf-next');
const transfDots = document.querySelectorAll('#transf-pagination .pag-dot');

if (transfTrack && transfDots.length > 0) {
  let transfIndex = 0;
  const transfCount = transfDots.length;

  const updateTransf = (index) => {
    transfIndex = (index + transfCount) % transfCount;
    transfTrack.style.transform = 'translateX(-' + transfIndex * 100 + '%)';
    transfDots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === transfIndex);
      dot.setAttribute('aria-current', i === transfIndex ? 'true' : 'false');
    });
  };

  transfPrev?.addEventListener('click', () => updateTransf(transfIndex - 1));
  transfNext?.addEventListener('click', () => updateTransf(transfIndex + 1));
  transfDots.forEach((dot, i) => {
    dot.addEventListener('click', () => updateTransf(i));
  });
}


// 1.1 Carrossel unificado de depoimentos do WhatsApp
const waViewport = document.querySelector('#wa-carousel-viewport');
const waTrack = document.querySelector('#wa-feedbacks-track');
const waPagination = document.querySelector('#wa-carousel-pagination');
const waPrev = document.querySelector('.wa-carousel-prev');
const waNext = document.querySelector('.wa-carousel-next');

if (waViewport && waTrack && waPagination && waPrev && waNext) {
  const waCards = Array.from(waTrack.querySelectorAll('.wa-feedback-card'));
  const cardsPerPage = 3;
  const pageCount = Math.ceil(waCards.length / cardsPerPage);
  let activeIndex = 0;
  let scrollFrame = 0;

  const waDots = Array.from({ length: pageCount }, (_, pageIndex) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'wa-carousel-dot';
    dot.setAttribute('aria-label', 'Ir para grupo ' + (pageIndex + 1) + ' de ' + pageCount);
    dot.addEventListener('click', () => scrollToCard(pageIndex * cardsPerPage));
    waPagination.append(dot);
    return dot;
  });

  const getCardLeft = (card) => {
    const viewportRect = waViewport.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    return waViewport.scrollLeft + cardRect.left - viewportRect.left;
  };

  const scrollToCard = (index) => {
    const safeIndex = Math.max(0, Math.min(index, waCards.length - 1));
    const card = waCards[safeIndex];
    if (!card) return;
    waViewport.scrollTo({ left: getCardLeft(card), behavior: 'smooth' });
    activeIndex = safeIndex;
    updateControls();
  };

  const updateControls = () => {
    const currentPage = Math.floor(activeIndex / cardsPerPage);
    waDots.forEach((dot, index) => {
      const isActive = index === currentPage;
      dot.classList.toggle('is-active', isActive);
      dot.setAttribute('aria-current', isActive ? 'true' : 'false');
    });
    waPrev.disabled = activeIndex <= 0;
    waNext.disabled = activeIndex >= waCards.length - 1;
  };

  const syncActiveCard = () => {
    scrollFrame = 0;
    const viewportLeft = waViewport.getBoundingClientRect().left;
    let nearestIndex = 0;
    let nearestDistance = Number.POSITIVE_INFINITY;

    waCards.forEach((card, index) => {
      const distance = Math.abs(card.getBoundingClientRect().left - viewportLeft);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = index;
      }
    });

    activeIndex = nearestIndex;
    updateControls();
  };

  waPrev.addEventListener('click', () => scrollToCard(activeIndex - 1));
  waNext.addEventListener('click', () => scrollToCard(activeIndex + 1));
  waViewport.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = window.requestAnimationFrame(syncActiveCard);
  }, { passive: true });

  waViewport.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      scrollToCard(activeIndex - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      scrollToCard(activeIndex + 1);
    }
  });

  updateControls();
}

// 2. Accordion Exclusivo de Perguntas Frequentes
const faqDetails = document.querySelectorAll('#faq-accordion details');
const faqSummaries = document.querySelectorAll('#faq-accordion summary');

faqSummaries.forEach((summary) => {
  summary.addEventListener('click', () => {
    const parent = summary.parentElement;
    if (!parent) return;
    const isOpening = !parent.open;
    if (isOpening) {
      faqDetails.forEach((other) => {
        if (other !== parent) other.open = false;
      });
    }
  });
});

faqDetails.forEach((item) => {
  item.addEventListener('toggle', () => {
    if (item.open) {
      faqDetails.forEach((other) => {
        if (other !== item) other.open = false;
      });
    }
  });
});

// 3. Acionamento do Checkout pelo CTA Final
const finalBuyCta = document.querySelector('#final-buy-cta');
if (finalBuyCta) {
  finalBuyCta.addEventListener('click', () => {
    openCheckout(selectedProduct || defaultEssentialProduct);
  });
}

// 4. Modal de Zoom para Feedbacks do WhatsApp
const imageLightbox = document.querySelector('#image-lightbox');
const enlargedImg = document.querySelector('#lightbox-enlarged-img');
const closeImageLightbox = document.querySelector('#close-image-lightbox');

if (imageLightbox && enlargedImg && closeImageLightbox) {
  let prevImgBodyOverflow = '';

  const openLightbox = (src, alt) => {
    enlargedImg.src = src;
    enlargedImg.alt = alt || 'Feedback ampliado';
    prevImgBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    imageLightbox.showModal();
    closeImageLightbox.focus();
  };

  const closeLightbox = () => {
    if (imageLightbox.open) {
      imageLightbox.close();
    }
    enlargedImg.src = '';
    document.body.style.overflow = prevImgBodyOverflow;
  };

  document
    .querySelectorAll('.wa-feedback-card[data-img-src]')
    .forEach((card) => {
      card.addEventListener('click', () => {
        const src = card.dataset.imgSrc;
        const alt = card.querySelector('img')?.alt || '';
        if (src) openLightbox(src, alt);
      });
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          const src = card.dataset.imgSrc;
          const alt = card.querySelector('img')?.alt || '';
          if (src) openLightbox(src, alt);
        }
      });
    });

  closeImageLightbox.addEventListener('click', closeLightbox);
  imageLightbox.addEventListener('click', (event) => {
    if (event.target === imageLightbox) closeLightbox();
  });
  imageLightbox.addEventListener('close', () => {
    enlargedImg.src = '';
    document.body.style.overflow = prevImgBodyOverflow;
  });
}
