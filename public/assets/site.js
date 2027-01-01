window.__rkSiteJs = true;
(() => {
  const s = document.createElement('script');
  s.src = '/assets/tracking.js?v=6';
  s.defer = true;
  document.head.appendChild(s);
})();
const META_CONSENT_KEY = 'tr_marketing_consent';
let metaPixelIds = [];
let metaPixelReady = false;
const GA_MEASUREMENT_ID = 'G-F2GYK6YC5H';
let gaReady = false;
function initializeGa4() {
  if (!hasMarketingConsent() || gaReady) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      window.dataLayer.push(arguments);
    };
  const sc = document.createElement('script');
  sc.async = true;
  sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_MEASUREMENT_ID;
  document.head.appendChild(sc);
  window.gtag('js', new Date());
  window.gtag('config', GA_MEASUREMENT_ID, { anonymize_ip: true });
  gaReady = true;
}
function trackGaEvent(name, params = {}) {
  if (hasMarketingConsent() && gaReady && typeof window.gtag === 'function')
    window.gtag('event', name, {
      ...params,
      country: document.documentElement.dataset.country || '',
      currency: document.documentElement.dataset.currency || '',
    });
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
  // Fallback sem tracking.js: mantem o test_event_code da sessao de
  // Test Events no payload (URL atual ou guardado na navegacao interna).
  let testCode = null;
  try {
    const fromUrl = new URLSearchParams(window.location.search).get(
      'test_event_code',
    );
    const stored = window.sessionStorage.getItem('rk-test-event-code');
    const candidate = fromUrl || stored;
    if (candidate && /^TEST[A-Za-z0-9_-]{1,64}$/.test(candidate))
      testCode = candidate;
  } catch {
    testCode = null;
  }
  const fbParams = testCode
    ? { ...parameters, test_event_code: testCode }
    : parameters;
  const eventId = parameters.event_id || parameters.eventID;
  const fbOptions = {
    ...(eventId ? { eventID: eventId } : {}),
    ...(testCode ? { test_event_code: testCode } : {}),
  };
  const fbOpts = Object.keys(fbOptions).length ? fbOptions : undefined;
  // Conversao por trackSingle em cada pixel (isola Treinador 3 do Matriz).
  if (
    ['CompleteRegistration', 'InitiateCheckout', 'Purchase', 'Lead'].includes(
      name,
    ) &&
    metaPixelIds.length
  ) {
    metaPixelIds.forEach((id) => {
      window.fbq('trackSingle', id, name, fbParams, fbOpts);
    });
  } else {
    window.fbq('track', name, fbParams, fbOpts);
  }
}

function hideCookieConsent() {
  const el = document.querySelector('#cookie-consent');
  if (el) el.hidden = true;
}

function showCookieConsent() {
  const el = document.querySelector('#cookie-consent');
  if (el) el.hidden = false;
}

async function initializeMetaPixel() {
  if (!hasMarketingConsent() || metaPixelReady) return;
  try {
    if (!metaPixelIds.length) {
      const response = await fetch('/api/tracking-config', {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) return;
      const config = await response.json();
      // Dois pixels (Matriz + Treinador 3) recebem os mesmos eventos.
      metaPixelIds = (
        Array.isArray(config.metaPixelIds) && config.metaPixelIds.length
          ? config.metaPixelIds
          : [config.metaPixelId || config.pixelId]
      ).filter((id) => /^\d{6,30}$/.test(String(id || '')));
    }
    if (!metaPixelIds.length) return;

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

    // Inicializa cada pixel uma unica vez (guarda compartilhada com
    // tracking.js) antes do PageView: um unico fbq('track', ...) com o
    // mesmo eventID alimenta os dois, sem duplicar o evento.
    window.__rkPixelsInit = window.__rkPixelsInit || new Set();
    metaPixelIds.forEach((id) => {
      if (!window.__rkPixelsInit.has(id)) {
        window.__rkPixelsInit.add(id);
        window.fbq('init', id);
      }
    });
    metaPixelReady = true;
    // PageView tem um unico dono: tracking.js (evita corrida/supressao).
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
    window.localStorage.setItem(
      'rk_cookie_consent',
      accepted ? 'accepted' : 'rejected',
    );
    window.localStorage.setItem(
      'cookie_consent',
      accepted ? 'accepted' : 'rejected',
    );
    window.localStorage.setItem('ga-consent', accepted ? 'yes' : 'no');
  } catch {
    accepted = false;
  }
  hideCookieConsent();
  if (accepted) {
    initializeGa4();
    void initializeMetaPixel();
    return;
  }
  if (typeof window.fbq === 'function') window.fbq('consent', 'revoke');
  ['_fbp', '_fbc'].forEach((name) => {
    document.cookie = name + '=; Max-Age=0; path=/; SameSite=Lax; Secure';
  });
}

// Null-safe: pages without the banner (or with the preferences button as
// [data-cookie-preferences]) must not abort the rest of this script.
document
  .querySelector('#cookie-accept')
  ?.addEventListener('click', () => saveMarketingConsent(true));
document
  .querySelector('#cookie-reject')
  ?.addEventListener('click', () => saveMarketingConsent(false));
document
  .querySelectorAll('#cookie-preferences, [data-cookie-preferences]')
  .forEach((el) => el.addEventListener('click', showCookieConsent));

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
      if (window.rkTrackConversion)
        window.rkTrackConversion('lead', {
          content_name: 'Lead capture',
          event_id: payload.submissionKey,
        });
      else
        trackMetaEvent('CompleteRegistration', {
          content_name: 'Lead capture',
        });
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
    mobileMenuToggle.setAttribute(
      'aria-label',
      document.documentElement.lang.startsWith('en')
        ? 'Close menu'
        : 'Fechar menu',
    );
    document.body.style.overflow = 'hidden';
  };

  const closeMobileMenu = () => {
    if (!isMenuOpen) return;
    isMenuOpen = false;
    primaryNavigation.classList.remove('is-open');
    mobileMenuToggle.classList.remove('is-open');
    mobileMenuToggle.setAttribute('aria-expanded', 'false');
    mobileMenuToggle.setAttribute(
      'aria-label',
      document.documentElement.lang.startsWith('en')
        ? 'Open menu'
        : 'Abrir menu',
    );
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
      document.documentElement.lang.startsWith('en')
        ? `Go to testimonial ${index + 1} of ${waCards.length}`
        : `Ir para depoimento ${index + 1} de ${waCards.length}`,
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

// 4. Modal de Zoom para Feedbacks do WhatsApp
const imageLightbox = document.querySelector('#image-lightbox');
const enlargedImg = document.querySelector('#lightbox-enlarged-img');
const closeImageLightbox = document.querySelector('#close-image-lightbox');

if (imageLightbox && enlargedImg && closeImageLightbox) {
  let prevImgBodyOverflow = '';

  const openLightbox = (src, alt) => {
    enlargedImg.src = src;
    enlargedImg.alt =
      alt ||
      (document.documentElement.lang.startsWith('en')
        ? 'Enlarged feedback'
        : 'Feedback ampliado');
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
  const hiddenSections = document.querySelectorAll(
    '#inicio, #oferta, .final-cta-section, .site-footer',
  );
  if (!stickyCta || !hiddenSections.length) return;
  stickyCta.classList.remove('is-visible');
  if (!('IntersectionObserver' in window)) return;
  const visible = new Set();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      stickyCta.classList.toggle('is-visible', visible.size === 0);
    },
    { threshold: 0.08, rootMargin: '-8% 0px -18% 0px' },
  );
  hiddenSections.forEach((section) => observer.observe(section));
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
    ['.essential-buy-cta', 'essential_saiba_mais'],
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
          content_name: 'Protocolo Essencial',
          content_type: 'product',
          content_ids: [
            'PROTOCOLO-ESSENCIAL-' +
              (document.documentElement.dataset.country || 'INTL'),
          ],
          currency: document.documentElement.dataset.currency || 'USD',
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

// Premium reveal: subtle, respects reduced motion.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const items = document.querySelectorAll('main section');
  items.forEach((el) => el.classList.add('reveal'));
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('is-revealed');
          io.unobserve(e.target);
        }
      }),
    { threshold: 0.08 },
  );
  items.forEach((el) => io.observe(el));
})();

// Vídeos: toque abre em tela cheia e reproduz.
document.querySelectorAll('.site-video').forEach((video) => {
  video.addEventListener('click', async () => {
    try {
      if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
      else if (video.requestFullscreen && !document.fullscreenElement)
        await video.requestFullscreen();
    } catch {}
    if (video.paused) video.play().catch(() => {});
  });
});

if (hasMarketingConsent()) initializeGa4();
document.addEventListener('click', (event) => {
  const a = event.target.closest('a');
  if (!a) return;
  if (a.classList.contains('essential-buy-cta'))
    trackGaEvent('saiba_mais_click', { placement: 'offer' });
  else if (a.href.includes('instagram.com/ruan.kovacs'))
    trackGaEvent('direct_click', { placement: a.className || 'instagram' });
  else if (a.hash === '#oferta')
    trackGaEvent('offer_click', { placement: a.className || 'anchor' });
});
document.querySelectorAll('.site-video').forEach((v) =>
  v.addEventListener(
    'play',
    () =>
      trackGaEvent('video_play', {
        video_title: v.getAttribute('aria-label') || '',
      }),
    { once: true },
  ),
);
const offerEl = document.querySelector('#oferta');
if (offerEl && 'IntersectionObserver' in window) {
  let seen = false;
  const io = new IntersectionObserver(
    ([e]) => {
      if (e.isIntersecting && !seen) {
        seen = true;
        trackGaEvent('offer_view');
        io.disconnect();
      }
    },
    { threshold: 0.35 },
  );
  io.observe(offerEl);
}
