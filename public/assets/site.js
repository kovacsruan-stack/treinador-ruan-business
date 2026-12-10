const plansRoot = document.querySelector('#plans');
const essentialBuyCta = document.querySelector('#essential-buy-cta');
const checkoutLaunchMessage = document.querySelector(
  '#checkout-launch-message',
);
const STRIPE_TEST_PAYMENT_LINK =
  'https://buy.stripe.com/test_28E28sfaZ78w8Bg5mj0oM00';
const DIRECT_CHECKOUT_KEY = 'tr_direct_checkout_idempotency_v1';
const DIRECT_CHECKOUT_PRODUCT_KEY = 'tr_direct_checkout_product_v1';
let directCheckoutInProgress = false;
let selectedProduct = null;
const META_CONSENT_KEY = 'tr_meta_marketing_consent_v1';
const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let metaPixelReady = false;
let metaPixelId = null;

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

function getDirectCheckoutIdempotencyKey(productCode) {
  try {
    const storedKey = window.sessionStorage.getItem(DIRECT_CHECKOUT_KEY);
    const storedProduct = window.sessionStorage.getItem(
      DIRECT_CHECKOUT_PRODUCT_KEY,
    );
    if (
      storedKey &&
      UUID_V4_PATTERN.test(storedKey) &&
      storedProduct === productCode
    ) {
      return storedKey;
    }
    const key = createCheckoutRequestId();
    window.sessionStorage.setItem(DIRECT_CHECKOUT_KEY, key);
    window.sessionStorage.setItem(DIRECT_CHECKOUT_PRODUCT_KEY, productCode);
    return key;
  } catch {
    return createCheckoutRequestId();
  }
}

function clearDirectCheckoutIdempotencyKey() {
  try {
    window.sessionStorage.removeItem(DIRECT_CHECKOUT_KEY);
    window.sessionStorage.removeItem(DIRECT_CHECKOUT_PRODUCT_KEY);
  } catch {
    // Session storage may be disabled by the browser.
  }
}

const checkoutReturnParams = new URLSearchParams(window.location.search);
if (
  checkoutReturnParams.has('session_id') ||
  checkoutReturnParams.get('checkout') === 'cancelled'
) {
  clearDirectCheckoutIdempotencyKey();
}

async function openCheckout(product) {
  if (STRIPE_TEST_PAYMENT_LINK) {
    const checkoutUrl = new URL(STRIPE_TEST_PAYMENT_LINK);
    if (
      checkoutUrl.protocol !== 'https:' ||
      checkoutUrl.hostname !== 'buy.stripe.com' ||
      !checkoutUrl.pathname.startsWith('/test_')
    ) {
      throw new Error('O link de homologação do Stripe não é válido.');
    }
    window.location.assign(checkoutUrl.toString());
    return;
  }
  if (directCheckoutInProgress) return;
  selectedProduct = product;
  directCheckoutInProgress = true;

  const checkoutButtons = [
    essentialBuyCta,
    ...document.querySelectorAll('.plan-immediate-button'),
  ].filter(Boolean);
  checkoutButtons.forEach((button) => {
    button.disabled = true;
  });

  if (checkoutLaunchMessage) {
    checkoutLaunchMessage.textContent = 'Abrindo checkout seguro…';
    checkoutLaunchMessage.dataset.state = 'loading';
  }

  try {
    const trackingConsent = hasMarketingConsent();
    const idempotencyKey = getDirectCheckoutIdempotencyKey(product.code);
    const response = await fetch('/api/v1/checkout/direct-sessions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        productCode: product.code,
        marketingTrackingConsent: trackingConsent,
        metaFbp: trackingConsent ? readCookie('_fbp') || undefined : undefined,
        metaFbc: trackingConsent ? readCookie('_fbc') || undefined : undefined,
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 409 || response.status === 410) {
        clearDirectCheckoutIdempotencyKey();
      }
      throw new Error(
        result.message || 'Não foi possível iniciar o pagamento.',
      );
    }

    const checkoutUrl = new URL(result.checkoutUrl);
    if (
      checkoutUrl.protocol !== 'https:' ||
      checkoutUrl.hostname !== 'checkout.stripe.com'
    ) {
      throw new Error('O provedor não retornou um checkout Stripe válido.');
    }

    trackMetaEvent('InitiateCheckout', {
      content_ids: [product.code],
      content_name: product.name,
      content_type: 'product',
      currency: product.currency,
      value: Number(product.price),
    });
    window.location.assign(checkoutUrl.toString());
  } catch (error) {
    if (checkoutLaunchMessage) {
      checkoutLaunchMessage.textContent =
        error instanceof Error
          ? error.message
          : 'Erro inesperado. Tente novamente.';
      checkoutLaunchMessage.dataset.state = 'error';
    }
    directCheckoutInProgress = false;
    checkoutButtons.forEach((button) => {
      button.disabled = false;
    });
  }
}

if (essentialBuyCta) {
  essentialBuyCta.addEventListener('click', () => {
    void openCheckout(selectedProduct || defaultEssentialProduct);
  });
}

document
  .querySelector('#cookie-accept')
  .addEventListener('click', () => saveMarketingConsent(true));
document
  .querySelector('#cookie-reject')
  .addEventListener('click', () => saveMarketingConsent(false));
document
  .querySelector('#cookie-preferences')
  .addEventListener('click', showCookieConsent);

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
      if (link.dataset.metaContactBound !== 'true') {
        link.dataset.metaContactBound = 'true';
        link.addEventListener('click', () => {
          trackMetaEvent('Contact', {
            content_name: link.id || 'whatsapp_contact',
            content_category: 'whatsapp',
          });
        });
      }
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
  let activeIndex = 0;
  let scrollFrame = 0;

  const layoutCards = () => {
    const cardWidth = waViewport.clientWidth;
    waTrack.style.width = 'max-content';
    waTrack.style.minWidth = '0';
    waTrack.style.display = 'flex';
    waTrack.style.flexDirection = 'row';
    waTrack.style.flexWrap = 'nowrap';
    waTrack.style.transform = 'none';
    waTrack.style.transition = 'none';

    waCards.forEach((card) => {
      card.style.boxSizing = 'border-box';
      card.style.flex = `0 0 ${cardWidth}px`;
      card.style.width = `${cardWidth}px`;
      card.style.maxWidth = `${cardWidth}px`;
      card.style.scrollSnapAlign = 'start';
    });
  };

  const getCardScrollPosition = (card) => {
    const cardRect = card.getBoundingClientRect();
    const viewportRect = waViewport.getBoundingClientRect();
    return Math.max(
      0,
      cardRect.left - viewportRect.left + waViewport.scrollLeft,
    );
  };

  const getCurrentIndex = () => {
    let closestIndex = 0;
    let closestDistance = Number.POSITIVE_INFINITY;
    waCards.forEach((card, index) => {
      const distance = Math.abs(
        getCardScrollPosition(card) - waViewport.scrollLeft,
      );
      if (distance < closestDistance) {
        closestDistance = distance;
        closestIndex = index;
      }
    });
    return closestIndex;
  };

  const updateControls = () => {
    waPagination.querySelectorAll('.wa-carousel-dot').forEach((dot, index) => {
      const active = index === activeIndex;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-current', active ? 'true' : 'false');
    });
    waCards.forEach((card, index) => {
      card.setAttribute(
        'aria-hidden',
        index === activeIndex ? 'false' : 'true',
      );
    });
    waPrev.disabled = activeIndex === 0;
    waNext.disabled = activeIndex >= waCards.length - 1;
  };

  const syncActiveCard = () => {
    scrollFrame = 0;
    const nextIndex = getCurrentIndex();
    if (nextIndex !== activeIndex) {
      activeIndex = nextIndex;
      updateControls();
    }
  };

  const goToCard = (requestedIndex) => {
    if (!waCards.length) return;
    const targetIndex = Math.max(
      0,
      Math.min(requestedIndex, waCards.length - 1),
    );
    const target = getCardScrollPosition(waCards[targetIndex]);
    activeIndex = targetIndex;
    updateControls();

    const reduceMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    try {
      waViewport.scrollTo({
        left: target,
        top: 0,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    } catch {
      waViewport.scrollLeft = target;
    }
  };

  waPagination.replaceChildren();
  waCards.forEach((_, index) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'wa-carousel-dot';
    dot.setAttribute(
      'aria-label',
      `Ir para depoimento ${index + 1} de ${waCards.length}`,
    );
    dot.addEventListener('click', (event) => {
      event.preventDefault();
      goToCard(index);
    });
    waPagination.append(dot);
  });

  waPrev.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    goToCard(getCurrentIndex() - 1);
  });

  waNext.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    goToCard(getCurrentIndex() + 1);
  });

  waViewport.addEventListener(
    'scroll',
    () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(syncActiveCard);
    },
    { passive: true },
  );

  waViewport.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToCard(getCurrentIndex() - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToCard(getCurrentIndex() + 1);
    }
  });

  layoutCards();
  window.addEventListener(
    'resize',
    () => {
      const current = getCurrentIndex();
      layoutCards();
      goToCard(current);
    },
    { passive: true },
  );

  updateControls();
  syncActiveCard();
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

// CTA flutuante: mantém acesso rápido sem competir com o botão da oferta.
(() => {
  const stickyCta = document.querySelector('.mobile-sticky-cta');
  const offerSection = document.querySelector('#oferta');
  if (!stickyCta || !offerSection) return;

  // O estado inicial permanece visível em navegadores sem IntersectionObserver.
  if (!('IntersectionObserver' in window)) {
    stickyCta.classList.add('is-visible');
    return;
  }

  const offerObserver = new IntersectionObserver(
    ([entry]) => {
      stickyCta.classList.toggle('is-visible', !entry.isIntersecting);
    },
    {
      root: null,
      threshold: 0.08,
      rootMargin: '-8% 0px -18% 0px',
    },
  );

  offerObserver.observe(offerSection);
})();

// Mensuração do funil da landing page. Todos os eventos Meta respeitam
// o consentimento de marketing armazenado pelo banner de privacidade.
(() => {
  const offerSection = document.querySelector('#oferta');
  const faqSection = document.querySelector('#duvidas');

  const trackCustomEvent = (name, parameters = {}) => {
    if (
      !hasMarketingConsent() ||
      !metaPixelReady ||
      typeof window.fbq !== 'function'
    ) {
      return;
    }
    window.fbq('trackCustom', name, parameters);
  };

  const ctaNames = new Map([
    ['.hero-actions .button-primary', 'hero_offer'],
    ['.mobile-sticky-cta-action', 'mobile_sticky_offer'],
    ['#final-buy-cta', 'final_offer'],
    ['#essential-buy-cta', 'essential_purchase'],
  ]);

  document.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    for (const [selector, placement] of ctaNames) {
      const control = target.closest(selector);
      if (!control) continue;

      trackCustomEvent('CTAClick', {
        cta_name: placement,
        destination: control.getAttribute('href') || 'checkout',
      });
      break;
    }
  });

  if (offerSection && 'IntersectionObserver' in window) {
    let offerViewed = false;
    const offerObserver = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || offerViewed) return;
        offerViewed = true;
        trackMetaEvent('ViewContent', {
          content_name: 'Treino Essencial',
          content_type: 'product',
          content_ids: ['TREINO-ESSENCIAL'],
        });
        offerObserver.disconnect();
      },
      { threshold: 0.35 },
    );
    offerObserver.observe(offerSection);
  }

  if (faqSection) {
    faqSection.addEventListener(
      'toggle',
      (event) => {
        const details = event.target;
        if (!(details instanceof HTMLDetailsElement) || !details.open) return;
        trackCustomEvent('FAQInteraction', {
          question:
            details
              .querySelector('summary')
              ?.textContent?.trim()
              .slice(0, 120) || 'FAQ',
        });
      },
      true,
    );
  }
})();
