(() => {
  const CONSENT_KEYS = [
    'tr_marketing_consent',
    'rk_cookie_consent',
    'cookie_consent',
    'ga-consent',
  ];
  const BLOCKED = new Set([
    'email',
    'phone',
    'whatsapp',
    'nome',
    'name',
    'telefone',
    'goal',
    'objetivo',
    'level',
    'nivel',
    'barrier',
    'barreira',
    'questionario',
    'questionnaire',
    'health',
    'saude',
    'injury',
    'lesao',
    'pain',
    'dor',
    'medical',
    'diagnosis',
  ]);
  const seen = new Set();
  // Test Events abre o site com ?test_event_code=TEST...; o codigo precisa
  // sobreviver a navegacao home -> /comecar e ir no payload do evento
  // (CompleteRegistration), senao o cadastro nao aparece no painel de teste.
  const TEST_EVENT_CODE_RE = /^TEST[A-Za-z0-9_-]{1,64}$/;
  const testEventCode = () => {
    try {
      const fromUrl = new URLSearchParams(location.search).get(
        'test_event_code',
      );
      if (fromUrl && TEST_EVENT_CODE_RE.test(fromUrl)) {
        // So persiste apos consentimento, como a atribuicao UTM/fbclid.
        if (consentValue()) {
          try {
            sessionStorage.setItem('rk-test-event-code', fromUrl);
          } catch (_) {}
        }
        return fromUrl;
      }
      const stored = sessionStorage.getItem('rk-test-event-code');
      return stored && TEST_EVENT_CODE_RE.test(stored) ? stored : null;
    } catch (_) {
      return null;
    }
  };
  // fbevents.js le o test_event_code da URL da pagina; se a navegacao
  // interna descartou o parametro, restaura na URL (sem recarregar).
  const restoreTestEventCodeInUrl = () => {
    try {
      const code = testEventCode();
      if (!code) return null;
      const url = new URL(location.href);
      if (url.searchParams.get('test_event_code') !== code) {
        url.searchParams.set('test_event_code', code);
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
      return code;
    } catch (_) {
      return null;
    }
  };
  let configPromise = null;
  let initPromise = null;
  let initDone = false;
  let activePixelIds = [];
  const pendingTracks = [];
  // Conversoes vao por trackSingle, um disparo explicito por pixel:
  // isola o pixel antigo Treinador 3 (campanha) do Matriz e prova no
  // Network/Test Events qual ID recebeu. PageView/ViewContent seguem
  // no track unico ja provado.
  const TRACK_SINGLE_EVENTS = new Set([
    'CompleteRegistration',
    'InitiateCheckout',
    'Purchase',
    'Lead',
  ]);

  const consentValue = () => {
    try {
      for (const key of CONSENT_KEYS) {
        const value = localStorage.getItem(key);
        if (value === 'accepted' || value === 'yes') return true;
        if (value === 'rejected' || value === 'no') return false;
      }
    } catch (_) {}
    return false;
  };

  const syncConsent = (accepted) => {
    try {
      localStorage.setItem(
        'tr_marketing_consent',
        accepted ? 'accepted' : 'rejected',
      );
      localStorage.setItem(
        'rk_cookie_consent',
        accepted ? 'accepted' : 'rejected',
      );
      localStorage.setItem(
        'cookie_consent',
        accepted ? 'accepted' : 'rejected',
      );
      localStorage.setItem('ga-consent', accepted ? 'yes' : 'no');
    } catch (_) {}
    if (accepted) void init();
    else {
      if (typeof window.fbq === 'function') window.fbq('consent', 'revoke');
      if (typeof window.gtag === 'function') {
        window.gtag('consent', 'update', {
          ad_storage: 'denied',
          analytics_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
        });
      }
      ['_fbp', '_fbc', '_ga', '_gid'].forEach((name) => {
        document.cookie = `${name}=; Max-Age=0; path=/; SameSite=Lax; Secure`;
      });
    }
  };

  const sanitize = (params = {}) =>
    Object.fromEntries(
      Object.entries(params).filter(
        ([key, value]) =>
          !BLOCKED.has(String(key).toLowerCase()) &&
          ['string', 'number', 'boolean'].includes(typeof value),
      ),
    );

  const loadConfig = () => {
    if (!configPromise) {
      configPromise = fetch('/api/tracking-config', {
        headers: { Accept: 'application/json' },
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
    }
    return configPromise;
  };

  const ensureGtag = (id) => {
    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function () {
        window.dataLayer.push(arguments);
      };
    if (!window.__rkGtagLoaded) {
      window.__rkGtagLoaded = true;
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.appendChild(script);
      window.gtag('js', new Date());
    }
  };

  function init() {
    if (!consentValue()) return Promise.resolve(false);
    if (!initPromise) initPromise = doInit();
    return initPromise;
  }

  async function doInit() {
    const config = (await loadConfig()) || {};
    window.__rkTrackingConfig = config;
    const gaId = config.gaMeasurementId || 'G-F2GYK6YC5H';
    ensureGtag(gaId);
    window.gtag('consent', 'update', {
      ad_storage: 'granted',
      analytics_storage: 'granted',
      ad_user_data: 'granted',
      ad_personalization: 'granted',
    });
    if (!window.__rkGaConfigured) {
      window.__rkGaConfigured = true;
      window.gtag('config', gaId, { anonymize_ip: true });
    }
    if (config.googleAdsId && !window.__rkAdsConfigured) {
      window.__rkAdsConfigured = true;
      window.gtag('config', config.googleAdsId);
    }
    // Dois pixels (Matriz + Treinador 3): inicializa cada ID uma unica vez
    // (guarda compartilhada com site.js). Conversoes usam trackSingle por
    // ID com o mesmo eventID; cada pixel deduplica contra a sua CAPI.
    const pixelIds = (
      Array.isArray(config.metaPixelIds) && config.metaPixelIds.length
        ? config.metaPixelIds
        : config.metaPixelId
          ? [config.metaPixelId]
          : // Config inacessivel nao pode matar o evento: IDs publicos
            // padrao do servidor (Matriz + Treinador 3).
            ['1191784586702069', '1363609741532417']
    ).filter((id) => /^\d{6,30}$/.test(String(id || '')));
    activePixelIds = pixelIds;
    if (pixelIds.length) {
      if (typeof window.fbq !== 'function') {
        const fbq = function () {
          fbq.callMethod
            ? fbq.callMethod.apply(fbq, arguments)
            : fbq.queue.push(arguments);
        };
        fbq.push = fbq;
        fbq.loaded = true;
        fbq.version = '2.0';
        fbq.queue = [];
        window.fbq = fbq;
        window._fbq = fbq;
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://connect.facebook.net/en_US/fbevents.js';
        document.head.appendChild(script);
      }
      window.__rkPixelsInit = window.__rkPixelsInit || new Set();
      pixelIds.forEach((id) => {
        if (!window.__rkPixelsInit.has(id)) {
          window.__rkPixelsInit.add(id);
          window.fbq('init', id);
        }
      });
    }
    initDone = true;
    while (pendingTracks.length) {
      const queued = pendingTracks.shift();
      track(queued.metaEvent, queued.params, {
        ...queued.options,
        __fromQueue: true,
      });
    }
    if (!window.__rkPageViewSent) {
      window.__rkPageViewSent = true;
      track('PageView', {}, { gaEvent: 'page_view' });
    }
    if (location.pathname === '/' || location.pathname.includes('essencial')) {
      track(
        'ViewContent',
        { content_name: 'Protocolo Essencial', content_type: 'product' },
        { gaEvent: 'view_item' },
      );
    }
  }

  function track(metaEvent, params = {}, options = {}) {
    if (!consentValue()) return false;
    const eventId = options.eventId || params.event_id || params.eventID;
    const dedupe = eventId ? `${metaEvent}:${eventId}` : '';
    if (dedupe && !options.__fromQueue) {
      if (seen.has(dedupe)) return false;
      try {
        if (localStorage.getItem(`rk-tracked:${dedupe}`)) return false;
      } catch (_) {}
    }
    if (!initDone) {
      // Conversao nao se perde esperando config/fbq: enfileira e
      // dispara apos init (pixel inicializado antes do track).
      if (dedupe) seen.add(dedupe);
      pendingTracks.push({ metaEvent, params, options });
      void init();
      return true;
    }
    const clean = sanitize(params);
    delete clean.eventID;
    delete clean.test_event_code;
    if (eventId) clean.event_id = eventId;
    const testCode =
      params.test_event_code &&
      TEST_EVENT_CODE_RE.test(String(params.test_event_code))
        ? String(params.test_event_code)
        : restoreTestEventCodeInUrl();
    let dispatched = false;
    if (typeof window.fbq === 'function') {
      const fbOptions = {
        ...(eventId ? { eventID: eventId } : {}),
        ...(testCode ? { test_event_code: testCode } : {}),
      };
      const fbParams = testCode
        ? { ...clean, test_event_code: testCode }
        : clean;
      const fbOpts = Object.keys(fbOptions).length ? fbOptions : undefined;
      if (TRACK_SINGLE_EVENTS.has(metaEvent) && activePixelIds.length) {
        activePixelIds.forEach((id) => {
          window.fbq('trackSingle', id, metaEvent, fbParams, fbOpts);
        });
      } else {
        window.fbq('track', metaEvent, fbParams, fbOpts);
      }
      dispatched = true;
    }
    if (typeof window.gtag === 'function' && options.gaEvent) {
      window.gtag('event', options.gaEvent, clean);
      dispatched = true;
    }
    const config = window.__rkTrackingConfig || {};
    const label =
      options.googleAdsConversion &&
      config.googleAdsConversions?.[options.googleAdsConversion];
    if (typeof window.gtag === 'function' && config.googleAdsId && label) {
      window.gtag('event', 'conversion', {
        send_to: `${config.googleAdsId}/${label}`,
        transaction_id: eventId || undefined,
        value: clean.value,
        currency: clean.currency,
      });
      dispatched = true;
    }
    if (dedupe && dispatched) {
      seen.add(dedupe);
      try {
        localStorage.setItem(`rk-tracked:${dedupe}`, '1');
      } catch (_) {}
    }
    return dispatched;
  }

  window.rkTrackingConsent = syncConsent;
  window.rkMarketingTrack = track;
  window.rkTrackConversion = (kind, params = {}) => {
    const map = {
      lead: ['CompleteRegistration', 'generate_lead', 'lead'],
      signup: ['CompleteRegistration', 'sign_up', 'lead'],
      checkout: ['InitiateCheckout', 'begin_checkout', 'checkout'],
      purchase: ['Purchase', 'purchase', 'purchase'],
    };
    const selected = map[kind];
    if (!selected) return false;
    return track(selected[0], params, {
      gaEvent: selected[1],
      googleAdsConversion: selected[2],
      eventId: params.event_id || params.eventID || params.transaction_id,
    });
  };

  document.addEventListener('click', (event) => {
    if (event.target.closest('#cookie-accept')) syncConsent(true);
    if (event.target.closest('#cookie-reject')) syncConsent(false);
  });
  restoreTestEventCodeInUrl();
  if (consentValue()) void init();
})();
