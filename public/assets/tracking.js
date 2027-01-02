(() => {
  if (window.__rkTrackingLoaded) return;
  window.__rkTrackingLoaded = true;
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
  window.__rkPageEventId =
    window.__rkPageEventId ||
    (window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : String(Date.now()) + '-' + Math.random().toString(16).slice(2));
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
        // Navegar antes de aceitar cookies nao pode perder o codigo.
        {
          // codigo de teste do operador, sem PII: persistir ja na abertura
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
      const primary = localStorage.getItem('tr_marketing_consent');
      if (primary === 'accepted') return true;
      if (primary === 'rejected') return false;
      let accepted = false;
      for (const key of CONSENT_KEYS.slice(1)) {
        const value = localStorage.getItem(key);
        if (value === 'rejected' || value === 'no') return false;
        if (value === 'accepted' || value === 'yes') accepted = true;
      }
      return accepted;
    } catch (_) {}
    return false;
  };
  window.rkHasMarketingConsent = consentValue;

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
    if (accepted) {
      testEventCode();
      if (typeof window.fbq === 'function') window.fbq('consent', 'grant');
      void init();
    } else {
      if (typeof window.fbq === 'function') window.fbq('consent', 'revoke');
      if (typeof window.gtag === 'function') {
        window.gtag('consent', 'update', {
          ad_storage: 'denied',
          analytics_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
        });
      }
      pendingTracks.length = 0;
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
      const controller =
        typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller
        ? setTimeout(() => controller.abort(), 3000)
        : null;
      configPromise = fetch('/api/tracking-config', {
        headers: { Accept: 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
        .finally(() => {
          if (timer) clearTimeout(timer);
        });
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
    if (!initPromise) {
      initPromise = doInit().catch(() => {
        initPromise = null;
        initDone = false;
        return false;
      });
    }
    return initPromise;
  }

  async function doInit() {    
    restoreTestEventCodeInUrl();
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
      window.gtag('config', gaId, {
        anonymize_ip: true,
        send_page_view: false,
      });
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
          const testEventCode = getTestEventCode();
          if (testEventCode) 
            window.fbq('init', id, {}, { test_event_code: testEventCode }); 
          else window.fbq('init', id);
        }
      });
    }
    initDone = true;
    if (typeof window.fbq === 'function') window.fbq('consent', 'grant');
    if (!window.__rkPageViewSent) {
      window.__rkPageViewSent = true;
      track(
        'PageView',
        { event_id: window.__rkPageEventId },
        { gaEvent: 'page_view' },
      );
    }
    if (
      !window.__rkViewContentSent &&
      (location.pathname === '/' ||
        location.pathname.includes('essencial') ||
        location.pathname.includes('/comecar'))
    ) {
      window.__rkViewContentSent = true;
      track(
        'ViewContent',
        {
          content_name: 'Protocolo Essencial',
          content_type: 'product',
          event_id: window.__rkPageEventId + ':view',
        },
        { gaEvent: 'view_item' },
      );
    }
    while (pendingTracks.length) {
      const queued = pendingTracks.shift();
      if (Date.now() - (queued.queuedAt || 0) > 30 * 60 * 1000) continue;
      track(queued.metaEvent, queued.params, {
        ...queued.options,
        __fromQueue: true,
      });
    }
  }

  function track(metaEvent, params = {}, options = {}) {
    if (!consentValue()) return false;
    const eventId = options.eventId || params.event_id || params.eventID;
    const dedupe = eventId ? `${metaEvent}:${eventId}` : '';
    if (dedupe && !options.__fromQueue) {
      if (seen.has(dedupe)) return false;
      try {
        const raw = localStorage.getItem(`rk-tracked:${dedupe}`);
        if (raw) {
          let ts = 0;
          try {
            ts = JSON.parse(raw).ts || 0;
          } catch (_) {
            ts = 0;
          }
          if (ts && Date.now() - ts < 7 * 24 * 3600 * 1000) return false;
          localStorage.removeItem(`rk-tracked:${dedupe}`);
        }
      } catch (_) {}
    }
    if (!initDone) {
      // Conversao nao se perde esperando config/fbq: enfileira e
      // dispara apos init (pixel inicializado antes do track).
      if (pendingTracks.length < 20)
        pendingTracks.push({
          metaEvent,
          params,
          options,
          queuedAt: Date.now(),
        });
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
      if (options.gaOnly) {
        dispatched = false;
      } else if (options.custom) {
        window.fbq('trackCustom', metaEvent, fbParams, fbOpts);
        dispatched = !options.gaOnly; // gaOnly nao marca dedupe do Meta
      } else if (TRACK_SINGLE_EVENTS.has(metaEvent) && activePixelIds.length) {
        activePixelIds.forEach((id) => {
          window.fbq('trackSingle', id, metaEvent, fbParams, fbOpts);
          console.info('[rk-track]', eventId, Boolean(testCode));
        });
      } else {
        window.fbq('track', metaEvent, fbParams, fbOpts);
      }
      dispatched = !options.gaOnly; // gaOnly nao marca dedupe do Meta
    }
    if (typeof window.gtag === 'function' && options.gaEvent) {
      window.gtag('event', options.gaEvent, clean);
      dispatched = !options.gaOnly; // gaOnly nao marca dedupe do Meta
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
      dispatched = !options.gaOnly; // gaOnly nao marca dedupe do Meta
    }
    if (dedupe && dispatched) {
      seen.add(dedupe);
      try {
        localStorage.setItem(
          `rk-tracked:${dedupe}`,
          JSON.stringify({ ts: Date.now(), state: 'dispatched' }),
        );
      } catch (_) {}
    }
    return dispatched;
  }

  testEventCode(); // persiste test_event_code da query ja na abertura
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
  document.addEventListener('rk:consent', (event) => {
    syncConsent(Boolean(event.detail && event.detail.accepted));
  });
  if (window.__rkConsentPending) {
    const pendingConsent = window.__rkConsentPending;
    window.__rkConsentPending = null;
    syncConsent(pendingConsent === true);
  }
  restoreTestEventCodeInUrl();
  if (consentValue()) void init();
})();
