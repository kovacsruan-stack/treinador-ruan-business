// Vercel Function — POST /api/lead
// Localização canônica: api/lead.js na RAIZ do projeto (fora de public/).
// public/api/lead.js é cópia estática depreciada e NÃO deve conter lógica.
//
// Confiabilidade:
// - POST only (OPTIONS só para preflight CORS de origem permitida).
// - Validação de nome/e-mail, WhatsApp opcional, consentimento obrigatório.
// - Rate-limit em memória por IP (best-effort: instâncias serverless não
//   compartilham memória; para limite durável usar KV/Upstash no futuro).
// - CORS restrito: mesma origem (host da requisição), domínio oficial,
//   localhost (homologação local) e origens extras via LEAD_ALLOWED_ORIGINS.
// - Idempotência por hash SHA-256(email + material + dia UTC): duplicado no
//   mesmo dia/instância não reencaminha; a chave também vai no payload e no
//   header Idempotency-Key para o receptor (webhook/CRM) deduplicar.
// - Sem falha silenciosa: webhook configurado que falha => 502; nenhum canal
//   de entrega configurado => 503 (salvo LEAD_ALLOW_LOG_ONLY=true explícito,
//   só para homologação). Logs nunca contêm nome/e-mail/WhatsApp completos.

const { createHash, createHmac, randomUUID } = require('node:crypto');

const MAX_BODY_BYTES = 32 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_DEFAULT = 10;
const WEBHOOK_TIMEOUT_MS = 8000;
const TRIAL_URL = 'https://desafio.mfitpersonal.com.br/desafio/157r';
const LEAD_WEBHOOK_PATH = '/api/v1/leads/site';
function resolveLeadWebhookUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!url.pathname || url.pathname === '/') url.pathname = LEAD_WEBHOOK_PATH;
    return url.toString();
  } catch {
    return value;
  }
}
const CONSENT_TEXT_VERSION_DEFAULT = 'privacy-terms-v1';

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://treinador-ruan-business.vercel.app',
]);

// Estado em memória (por instância quente). Não é fonte durável de verdade.
const rateBuckets = new Map(); // ip -> number[] (timestamps)
const invalidRateBuckets = new Map();

function envOrigins() {
  return String(process.env.LEAD_ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

function isLocalhostOrigin(origin) {
  try {
    const u = new URL(origin);
    return (
      (u.protocol === 'http:' || u.protocol === 'https:') &&
      (u.hostname === 'localhost' ||
        u.hostname === '127.0.0.1' ||
        u.hostname === '::1')
    );
  } catch {
    return false;
  }
}

function originAllowed(request, origin) {
  if (!origin) return true; // cliente não-browser (curl/servidor): sem CORS a aplicar
  const normalized = origin.replace(/\/$/, '');
  if (DEFAULT_ALLOWED_ORIGINS.has(normalized)) return true;
  if (envOrigins().includes(normalized)) return true;
  if (isLocalhostOrigin(normalized)) return true;
  // Mesma origem do deployment atual (produção ou preview de homologação):
  // o formulário faz fetch('/api/lead') same-origin.
  try {
    const host = request.headers.get('host') || '';
    return host !== '' && new URL(normalized).host === host;
  } catch {
    return false;
  }
}

function corsHeaders(request) {
  const origin = request.headers.get('origin');
  const headers = {
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (origin && originAllowed(request, origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '600';
  }
  return headers;
}

function json(request, status, body, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request),
      ...extraHeaders,
    },
  });
}

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const first = forwarded.split(',')[0].trim();
  return first || request.headers.get('x-real-ip') || 'unknown';
}

function rateLimit(ip, consume = true, bucket = rateBuckets, maxOverride) {
  const max =
    maxOverride ||
    Number.parseInt(process.env.LEAD_RATE_LIMIT_MAX || '', 10) ||
    RATE_MAX_DEFAULT;
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  // Limpeza oportunista para o Map não crescer sem limite numa instância quente.
  if (rateBuckets.size > 5000) {
    for (const [key, stamps] of rateBuckets) {
      if (!stamps.some((t) => t > cutoff)) rateBuckets.delete(key);
    }
  }
  const stamps = (bucket.get(ip) || []).filter((t) => t > cutoff);
  if (stamps.length >= max) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((stamps[0] + RATE_WINDOW_MS - now) / 1000),
    );
    bucket.set(ip, stamps);
    return { limited: true, retryAfterSec };
  }
  if (consume) stamps.push(now);
  bucket.set(ip, stamps);
  return { limited: false };
}

const clean = (value, maxLen) =>
  String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);

const isTruthy = (v) =>
  v === true ||
  v === 1 ||
  ['true', 'on', 'yes', 'sim'].includes(String(v).toLowerCase());

const QUESTIONNAIRE_FIELDS = [
  'objetivo',
  'objetivo_en',
  'nivel',
  'nivel_en',
  'local_treino',
  'local_treino_en',
  'preferencia_alimentar',
  'preferencia_alimentar_en',
  'duracao_treino',
  'duracao_treino_en',
  'frequencia_semanal',
  'frequencia_semanal_en',
  'barreira',
  'barreira_en',
];
const REQUIRED_QUESTIONNAIRE_FIELDS = [
  'objetivo',
  'nivel',
  'local_treino',
  'preferencia_alimentar',
  'duracao_treino',
  'frequencia_semanal',
];
function cleanQuestionnaire(raw, data) {
  const source =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const questionnaire = {};
  for (const field of QUESTIONNAIRE_FIELDS)
    questionnaire[field] = clean(source[field], 160);
  // Compatibilidade com payloads antigos que mandavam objetivo/barreira na raiz.
  if (!questionnaire.objetivo)
    questionnaire.objetivo = clean(data.objetivo, 160);
  if (!questionnaire.barreira)
    questionnaire.barreira = clean(data.barreira, 160);
  return questionnaire;
}

function sanitizeAttribution(data) {
  const cleanUtm = (v, max) => {
    const t = clean(v, max).toLowerCase();
    return /^[a-z0-9][a-z0-9._-]*$/.test(t) ? t : '';
  };
  const fbclid = clean(data.fbclid, 512);
  return {
    utm_source: cleanUtm(data.utm_source, 255),
    utm_campaign: cleanUtm(data.utm_campaign, 255),
    utm_medium: cleanUtm(data.utm_medium, 255),
    utm_content: cleanUtm(data.utm_content, 255),
    utm_term: cleanUtm(data.utm_term, 255),
    fbclid: /^[A-Za-z0-9._-]+$/.test(fbclid) ? fbclid : '',
  };
}

function validate(data) {
  const errors = [];
  const nome = clean(data.nome ?? data.name, 120);
  if (nome.length < 2) errors.push('nome');

  const email = clean(data.email, 254).toLowerCase();
  // Regex pragmática: um @, sem espaços, domínio com ponto e TLD >= 2.
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push('email');

  // WhatsApp opcional; se vier, precisa parecer telefone (8-15 dígitos, E.164).
  let whatsapp = '';
  const rawWhatsapp = clean(data.whatsapp ?? data.phone, 32);
  if (rawWhatsapp) {
    let digits = rawWhatsapp.replace(/\D/g, '');
    // Autofill may repeat the country code (+55 55 DDD number).
    if (
      (digits.length === 14 || digits.length === 15) &&
      digits.startsWith('5555')
    )
      digits = digits.slice(2);
    if (digits.length < 8 || digits.length > 15) errors.push('whatsapp');
    else if (rawWhatsapp.startsWith('+'))
      whatsapp =
        digits.length === 12 &&
        digits.startsWith('55') &&
        /[6-9]/.test(digits[4])
          ? '+' + digits.slice(0, 4) + '9' + digits.slice(4)
          : '+' + digits;
    else if (
      (digits.length === 12 || digits.length === 13) &&
      digits.startsWith('55')
    )
      whatsapp =
        digits.length === 12 && /[6-9]/.test(digits[4])
          ? '+' + digits.slice(0, 4) + '9' + digits.slice(4)
          : '+' + digits;
    else if (digits.length === 10 || digits.length === 11) {
      const d = '55' + digits;
      whatsapp =
        d.length === 12 && /[6-9]/.test(d[4])
          ? '+' + d.slice(0, 4) + '9' + d.slice(4)
          : '+' + d;
    } else whatsapp = '+' + digits;
    // BR numbers must have a valid DDD and mobile/landline shape; other
    // countries must arrive in explicit E.164 ('+' prefix).
    const brOk = /^\+55(?:1[1-9]|[2-9][1-9])(?:9[6-9]\d{7}|[2-5]\d{7})$/.test(
      whatsapp,
    );
    const intlOk =
      rawWhatsapp.startsWith('+') &&
      !whatsapp.startsWith('+55') &&
      /^\+[1-9]\d{7,14}$/.test(whatsapp);
    if (whatsapp && !brOk && !intlOk) errors.push('whatsapp');
  }

  // Consentimento (privacidade/termos) obrigatório e registrado.
  const consentGranted = isTruthy(data.consent ?? data.consentimento);
  if (!consentGranted) errors.push('consent');

  const questionnaire = cleanQuestionnaire(
    data.questionario ?? data.questionnaire,
    data,
  );
  const isOnboarding = clean(data.origem, 100).startsWith('comecar-onboarding');
  if (isOnboarding) {
    for (const field of REQUIRED_QUESTIONNAIRE_FIELDS) {
      if (!questionnaire[field]) errors.push(`questionario.${field}`);
    }
    if (!whatsapp) errors.push('whatsapp');
  }

  const paginaRaw = clean(data.pagina ?? data.page, 300);
  const pagina = paginaRaw.startsWith('/')
    ? paginaRaw
    : paginaRaw
      ? `/${paginaRaw}`
      : '/';
  const material = clean(data.material ?? data.origem ?? pagina, 200) || pagina;
  const lang = clean(data.lang, 10).toLowerCase() || 'pt';
  const countryRaw = clean(data.country, 2).toUpperCase();

  return {
    errors,
    fields: {
      nome,
      email,
      whatsapp,
      origem: clean(data.origem, 60) || 'site',
      pagina,
      material,
      objetivo: questionnaire.objetivo,
      barreira: questionnaire.barreira,
      questionario: questionnaire,
      questionario_versao:
        clean(data.questionario_versao, 40) ||
        (isOnboarding ? 'onboarding-v2' : ''),
      questionario_iniciado_em: clean(data.questionario_iniciado_em, 40),
      client_submission_id: clean(data.client_submission_id, 80),
      mensagem: clean(data.mensagem ?? data.message, 2000),
      lang: /^[a-z]{2}(-[a-z]{2})?$/.test(lang) ? lang : 'pt',
      country: /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : '',
      attribution: sanitizeAttribution(data),
      // CAPI CompleteRegistration: so com consentimento de marketing do
      // navegador (cookie aceito). test_event_code/fbp/fbc validados;
      // sem consentimento o servidor nao envia evento nenhum.
      meta: {
        marketing_tracking_consent: isTruthy(data.marketing_tracking_consent),
        test_event_code: /^TEST[A-Za-z0-9_-]{1,64}$/.test(
          clean(data.meta_test_event_code, 80),
        )
          ? clean(data.meta_test_event_code, 80)
          : '',
        fbp: /^fb\.\d+\.\d+\.\d+$/.test(clean(data.fbp, 120))
          ? clean(data.fbp, 120)
          : '',
        fbc: /^fb\.\d+\.\d+\.[A-Za-z0-9._-]+$/.test(clean(data.fbc, 512))
          ? clean(data.fbc, 512)
          : '',
        event_source_url: (() => {
          try {
            const u = new URL(clean(data.event_source_url, 500));
            return u.protocol === 'https:' &&
              (DEFAULT_ALLOWED_ORIGINS.has(u.origin) ||
                envOrigins().includes(u.origin))
              ? u.origin + u.pathname
              : '';
          } catch {
            return '';
          }
        })(),
      },
      consent: {
        granted: consentGranted,
        text_version:
          clean(data.consent_text_version, 60) || CONSENT_TEXT_VERSION_DEFAULT,
        // null = marketing was not asked: no ledger event, no revocation.
        // Only an explicit true/false decision touches consent.
        marketing_opt_in:
          data.marketing_opt_in === undefined || data.marketing_opt_in === null
            ? null
            : isTruthy(data.marketing_opt_in),
      },
    },
  };
}

function sanitizeLogText(value) {
  return clean(
    String(value || '')
      .replace(/https?:\/\/[^\s'")]+/g, (match) => {
        try {
          const parsed = new URL(match);
          return parsed.host + parsed.pathname;
        } catch {
          return '[url]';
        }
      })
      .replace(
        /(access_token|token|secret|signature)=[^\s&'"]+/gi,
        '$1=[redacted]',
      ),
    200,
  );
}

// Diagnóstico sem segredo: nome/mensagem/código do erro e da causa, mais
// host/path do destino (nunca query string, headers ou corpo).
function safeFetchError(error, url) {
  let targetHost = '';
  let targetPath = '';
  try {
    const parsed = new URL(url);
    targetHost = parsed.host;
    targetPath = parsed.pathname;
  } catch {
    targetHost = '';
    targetPath = '';
  }
  const cause = error && error.cause;
  return {
    error_name: clean(error && error.name, 80) || 'Error',
    error_message: sanitizeLogText(error && error.message) || undefined,
    error_code: clean(error && error.code, 80) || undefined,
    cause_name: clean(cause && cause.name, 80) || undefined,
    cause_message: sanitizeLogText(cause && cause.message) || undefined,
    cause_code: clean(cause && cause.code, 80) || undefined,
    target_host: targetHost || undefined,
    target_path: targetPath || undefined,
  };
}

// O claim é atômico e idempotente por submission_id: uma falha de rede
// (status 0, ex.: timeout/DNS/backend frio) pode ser repetida uma vez com
// segurança. Respostas HTTP nunca são repetidas aqui.
async function retryOnNetworkError(attempt) {
  const first = await attempt();
  if (!first || first.status !== 0) return { ...first, attempts: 1 };
  await new Promise((resolve) => setTimeout(resolve, 400));
  const second = await attempt();
  return { ...second, attempts: 2, first_error: first.error };
}

async function postJson(url, payload, extraHeaders = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...extraHeaders },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { ok: res.ok, status: res.status, body };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      body: null,
      error: safeFetchError(error, url),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function postSigned(url, payload, secret, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomUUID();
  const signature =
    'sha256=' +
    createHmac('sha256', secret)
      .update(`${timestamp}.${nonce}.${body}`)
      .digest('hex');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Lead-Secret': secret,
        'X-Lead-Timestamp': timestamp,
        'X-Lead-Nonce': nonce,
        'X-Lead-Signature': signature,
        ...extraHeaders,
      },
      body,
      signal: controller.signal,
    });
    let parsed = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
    return { ok: res.ok, status: res.status, body: parsed };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      body: null,
      error: safeFetchError(error, url),
    };
  } finally {
    clearTimeout(timer);
  }
}

function logEvent(event, detail) {
  // Nunca logar nome/e-mail/WhatsApp completos — só hash curto e metadados.
  console.info(JSON.stringify({ event, ...detail }));
}
function verifiedLeadFromEmail() {
  const from = clean(process.env.LEAD_FROM_EMAIL, 254);
  if (!from || /onboarding@resend\.dev/i.test(from)) return '';
  return from;
}
function leadDeliveryChannels() {
  const from = verifiedLeadFromEmail();
  return [
    ...(process.env.RESEND_API_KEY && process.env.LEAD_NOTIFY_EMAIL && from
      ? ['notify_email']
      : []),
    ...((process.env.BREVO_API_KEY || process.env.RESEND_API_KEY) && from
      ? ['participant_email']
      : []),
  ];
}

// --- Meta Conversions API: CompleteRegistration server-side -------------
// Espelho do evento do navegador com o MESMO event_id
// (= client_submission_id): a Meta deduplica Pixel+CAPI por
// event_name+event_id. test_event_code vai no TOPO do payload (fora de
// data), como a Meta exige para aparecer no Test Events. Token por
// pixel via env; sem token daquele pixel, aquele alvo e pulado (nunca
// inventar token, nunca falhar o lead por causa da CAPI).
const META_CAPI_TIMEOUT_MS = 5000;
const metaCapiSentEventIds = new Set(); // dedupe de retry na mesma instancia quente
function metaCapiTargets(env = process.env) {
  const cleanId = (v, fallback) =>
    /^\d{6,30}$/.test(String(v || '').trim()) ? String(v).trim() : fallback;
  return [
    {
      pixelId: cleanId(env.META_PIXEL_ID, '1191784586702069'),
      accessToken:
        env.META_CONVERSIONS_API_ACCESS_TOKEN ||
        env.META_CAPI_ACCESS_TOKEN ||
        '',
    },
    {
      pixelId: cleanId(env.META_PIXEL_ID_SECONDARY, '1363609741532417'),
      accessToken:
        env.META_CAPI_ACCESS_TOKEN_SECONDARY ||
        env.META_CONVERSIONS_API_ACCESS_TOKEN_SECONDARY ||
        '',
    },
  ].filter((t, i, all) => all.findIndex((x) => x.pixelId === t.pixelId) === i);
}
function sha256Hex(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}
function buildMetaCapiPayload(input) {
  const userData = {};
  if (input.email) userData.em = [sha256Hex(input.email.trim().toLowerCase())];
  const phoneDigits = String(input.whatsapp || '').replace(/\D/g, '');
  if (phoneDigits) userData.ph = [sha256Hex(phoneDigits)];
  if (input.clientIp && input.clientIp !== 'unknown')
    userData.client_ip_address = input.clientIp;
  if (input.userAgent) userData.client_user_agent = input.userAgent;
  if (input.fbp) userData.fbp = input.fbp;
  if (input.fbc) userData.fbc = input.fbc;
  const event = {
    event_name: 'CompleteRegistration',
    event_time: input.eventTime,
    event_id: input.eventId,
    action_source: 'website',
    user_data: userData,
    custom_data: {
      content_name: 'Protocolo Essencial',
      origem: input.origem || 'site',
    },
  };
  if (input.eventSourceUrl) event.event_source_url = input.eventSourceUrl;
  const payload = { data: [event] };
  if (input.testEventCode) payload.test_event_code = input.testEventCode;
  return payload;
}
async function sendMetaCompleteRegistration({
  fields,
  request,
  eventId,
  shortHash,
}) {
  if (eventId && metaCapiSentEventIds.has(eventId)) {
    logEvent('meta_capi_skipped', {
      hash: shortHash,
      event_id: eventId,
      reason: 'duplicate_retry',
    });
    return { sent: false, reason: 'duplicate_retry' };
  }
  if (!fields.meta || !fields.meta.marketing_tracking_consent) {
    logEvent('meta_capi_skipped', {
      hash: shortHash,
      event_id: eventId,
      reason: 'marketing_tracking_consent_absent',
    });
    return { sent: false, reason: 'marketing_tracking_consent_absent' };
  }
  const allTargets = metaCapiTargets();
  const targets = allTargets.filter((t) => t.accessToken);
  if (!allTargets.length) {
    logEvent('meta_capi_skipped', {
      hash: shortHash,
      event_id: eventId,
      reason: 'target_empty',
    });
    return { sent: false, reason: 'target_empty' };
  }
  if (!targets.length) {
    logEvent('meta_capi_skipped', {
      hash: shortHash,
      event_id: eventId,
      reason: 'token_absent',
      pixels: allTargets.map((t) => t.pixelId),
    });
    return { sent: false, reason: 'token_absent' };
  }
  const skippedPixels = allTargets
    .filter((t) => !t.accessToken)
    .map((t) => t.pixelId);
  if (skippedPixels.length)
    logEvent('meta_capi_target_skipped', {
      hash: shortHash,
      event_id: eventId,
      reason: 'token_absent',
      pixels: skippedPixels,
    });
  const version =
    String(process.env.META_CONVERSIONS_API_VERSION || '').trim() || 'v27.0';
  const fbc =
    fields.meta.fbc ||
    (fields.attribution.fbclid
      ? `fb.1.${Date.now()}.${fields.attribution.fbclid}`
      : '');
  const payload = buildMetaCapiPayload({
    eventId,
    eventTime: Math.floor(Date.now() / 1000),
    email: fields.email,
    whatsapp: fields.whatsapp,
    clientIp: clientIp(request),
    userAgent: clean(request.headers.get('user-agent'), 300),
    fbp: fields.meta.fbp,
    fbc,
    eventSourceUrl:
      fields.meta.event_source_url ||
      `https://treinador-ruan-business.vercel.app${fields.pagina}`,
    testEventCode: fields.meta.test_event_code,
    origem: fields.origem,
  });
  const results = await Promise.all(
    targets.map(async (target) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), META_CAPI_TIMEOUT_MS);
      try {
        const res = await fetch(
          `https://graph.facebook.com/${version}/${encodeURIComponent(target.pixelId)}/events`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...payload,
              access_token: target.accessToken,
            }),
            signal: controller.signal,
          },
        );
        let body = null;
        try {
          body = await res.json();
        } catch {
          body = null;
        }
        return {
          pixel: target.pixelId,
          ok: res.ok && Number((body && body.events_received) || 0) >= 1,
          status: res.status,
          events_received: Number((body && body.events_received) || 0),
          fbtrace_id: clean(body && body.fbtrace_id, 80) || undefined,
          error_code: body && body.error ? body.error.code : undefined,
          error_subcode:
            body && body.error ? body.error.error_subcode : undefined,
          error_message:
            body && body.error
              ? sanitizeLogText(body.error.message) || undefined
              : undefined,
        };
      } catch (error) {
        return {
          pixel: target.pixelId,
          ok: false,
          status: 0,
          events_received: 0,
          ...safeFetchError(
            error,
            `https://graph.facebook.com/${version}/${encodeURIComponent(target.pixelId)}/events`,
          ),
          error_code: 'network_or_timeout',
        };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  if (eventId && results.some((r) => r.ok)) metaCapiSentEventIds.add(eventId);
  logEvent('meta_capi_complete_registration', {
    hash: shortHash,
    event_id: eventId,
    test_event_code_present: Boolean(fields.meta.test_event_code),
    results,
  });
  return { sent: results.some((r) => r.ok), results };
}

async function handler(request) {
  const origin = request.headers.get('origin');

  if (request.method === 'OPTIONS') {
    if (origin && !originAllowed(request, origin)) {
      return json(request, 403, {
        ok: false,
        code: 'origin_not_allowed',
        error: 'Origem não permitida.',
      });
    }
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  if (request.method !== 'POST') {
    return json(
      request,
      405,
      {
        ok: false,
        code: 'method_not_allowed',
        error: 'Método não permitido. Use POST.',
      },
      { Allow: 'POST, OPTIONS' },
    );
  }

  if (origin && !originAllowed(request, origin)) {
    return json(request, 403, {
      ok: false,
      code: 'origin_not_allowed',
      error: 'Origem não permitida.',
    });
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return json(request, 415, {
      ok: false,
      code: 'unsupported_media_type',
      error: 'Envie JSON (Content-Type: application/json).',
    });
  }

  const { limited, retryAfterSec } = rateLimit(clientIp(request), false);
  if (limited) {
    return json(
      request,
      429,
      {
        ok: false,
        code: 'rate_limited',
        error: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
      },
      { 'Retry-After': String(retryAfterSec) },
    );
  }

  let data;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
      return json(request, 413, {
        ok: false,
        code: 'payload_too_large',
        error: 'Dados enviados são grandes demais.',
      });
    }
    data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data))
      throw new Error('not an object');
  } catch {
    return json(request, 400, {
      ok: false,
      code: 'invalid_json',
      error: 'JSON inválido.',
    });
  }

  const { errors, fields } = validate(data);
  if (errors.length > 0) {
    rateLimit(clientIp(request), true, invalidRateBuckets, 30);
    const consentOnly = errors.length === 1 && errors[0] === 'consent';
    return json(request, 400, {
      ok: false,
      code: consentOnly ? 'consent_required' : 'validation_error',
      error: consentOnly
        ? 'É preciso aceitar a Política de Privacidade e os Termos para continuar.'
        : 'Confira nome, e-mail e WhatsApp e tente de novo.',
      fields: errors,
    });
  }

  rateLimit(clientIp(request), true);
  const now = new Date();
  const clientKey = clean(
    request.headers.get('idempotency-key') || fields.client_submission_id,
    80,
  );
  const UUID_V4 =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (
    !UUID_V4.test(clientKey) ||
    (fields.client_submission_id && fields.client_submission_id !== clientKey)
  ) {
    return json(request, 400, {
      ok: false,
      code: 'invalid_submission_id',
      error: 'Identificador de envio inválido.',
    });
  }
  const idempotencyKey = clientKey;
  const stable = (v) =>
    Array.isArray(v)
      ? v.map(stable)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, stable(v[k])]),
          )
        : typeof v === 'string'
          ? v.trim().replace(/\s+/g, ' ')
          : v;
  const payloadHash = createHash('sha256')
    .update(
      JSON.stringify(
        stable({
          nome: fields.nome,
          email: fields.email.toLowerCase(),
          whatsapp: fields.whatsapp.replace(/\D/g, ''),
          origem: fields.origem,
          pagina: fields.pagina,
          material: fields.material,
          questionario: fields.questionario,
          mensagem: fields.mensagem,
          lang: fields.lang,
          country: fields.country,
          consent: fields.consent,
          attribution: fields.attribution,
          questionario_versao: fields.questionario_versao,
        }),
      ),
    )
    .digest('hex');
  const shortHash = payloadHash.slice(0, 12);

  const headerCountry = clean(
    request.headers.get('x-vercel-ip-country'),
    2,
  ).toUpperCase();
  const payload = {
    timestamp: now.toISOString(),
    nome: fields.nome,
    email: fields.email,
    whatsapp: fields.whatsapp,
    origem: fields.origem,
    pagina: fields.pagina,
    material: fields.material,
    objetivo: fields.objetivo,
    barreira: fields.barreira,
    questionario: fields.questionario,
    questionario_versao: fields.questionario_versao,
    questionario_iniciado_em: fields.questionario_iniciado_em,
    client_submission_id: idempotencyKey,
    lang: fields.lang,
    country: /^[A-Z]{2}$/.test(headerCountry) ? headerCountry : fields.country,
    ...fields.attribution,
    consent: { ...fields.consent, granted_at: now.toISOString() },
    consent_evidence: {
      ip_hash: createHash('sha256').update(clientIp(request)).digest('hex'),
      user_agent: clean(request.headers.get('user-agent'), 300),
    },
    delivery_channels: leadDeliveryChannels(),
    idempotency_key: idempotencyKey,
    payload_hash: payloadHash,
  };

  const webhookUrl = resolveLeadWebhookUrl(process.env.LEAD_WEBHOOK_URL);
  const resendKey = process.env.RESEND_API_KEY || '';
  const notifyEmail = process.env.LEAD_NOTIFY_EMAIL || '';
  const hasWebhook = webhookUrl !== '';
  const hasResend =
    resendKey !== '' && notifyEmail !== '' && verifiedLeadFromEmail() !== '';
  const allowLogOnly = process.env.LEAD_ALLOW_LOG_ONLY === 'true';

  if (hasWebhook && !(process.env.LEAD_WEBHOOK_SECRET || '') && !allowLogOnly) {
    // Claim/complete/fail are authenticated endpoints: without the shared
    // secret the backend rejects them, so fail closed before any e-mail.
    logEvent('lead_webhook_secret_not_configured', {
      hash: shortHash,
      origem: fields.origem,
    });
    return json(request, 503, {
      ok: false,
      code: 'lead_webhook_secret_not_configured',
      error:
        'Cadastro temporariamente indisponível. Tente novamente em instantes.',
    });
  }
  if (!hasWebhook && !allowLogOnly) {
    // Não fingir sucesso: sem canal de entrega o lead se perderia.
    logEvent('lead_delivery_not_configured', {
      hash: shortHash,
      origem: fields.origem,
    });
    return json(request, 503, {
      ok: false,
      code:
        hasResend || resendKey
          ? 'idempotency_store_not_configured'
          : 'lead_delivery_not_configured',
      error:
        'Cadastro temporariamente indisponível. Tente novamente em instantes.',
    });
  }

  const delivery = {
    webhook: null,
    email: null,
    participantEmail: null,
    brevoConfigured: Boolean(
      process.env.BREVO_API_KEY && verifiedLeadFromEmail(),
    ),
    trialUrl: TRIAL_URL,
  };

  if (hasWebhook) {
    let webhookValid = false;
    try {
      const u = new URL(webhookUrl);
      webhookValid =
        u.protocol === 'https:' ||
        (u.protocol === 'http:' &&
          (u.hostname === 'localhost' || u.hostname === '127.0.0.1'));
    } catch {
      webhookValid = false;
    }
    const secret = process.env.LEAD_WEBHOOK_SECRET || '';
    if (!webhookValid) {
      delivery.webhook = false;
      delivery.webhookStatus = 0;
      logEvent('lead_webhook_invalid_url', {
        hash: shortHash,
        origem: fields.origem,
        ...safeFetchError(new Error('invalid_webhook_url'), webhookUrl),
      });
    } else {
      const claim = await retryOnNetworkError(() =>
        secret
          ? postSigned(webhookUrl, payload, secret, {
              'Idempotency-Key': idempotencyKey,
            })
          : postJson(webhookUrl, payload, {
              'Idempotency-Key': idempotencyKey,
            }),
      );
      const state = claim.body && claim.body.state;
      delivery.webhookStatus = claim.status;
      logEvent('lead_webhook_claim', {
        event_id: idempotencyKey,
        hash: shortHash,
        origem: fields.origem,
        ok: claim.ok,
        status: claim.status,
        state: clean(state, 40) || 'unknown',
        attempts: claim.attempts || 1,
        ...(claim.error || {}),
        ...(claim.first_error ? { first_error: claim.first_error } : {}),
      });
      if (claim.ok && state === 'completed') {
        logEvent('lead_duplicate', {
          hash: shortHash,
          event_id: idempotencyKey,
          origem: fields.origem,
        });
        // Retry duplicado: CAPI ja enviado na primeira tentativa com o mesmo event_id; nao reenviar.
        if (false)
          // guard explicito contra duplicacao em retry do webhook
          await sendMetaCompleteRegistration({
            fields,
            request,
            eventId: idempotencyKey,
            shortHash,
          }).catch(() => {});
        return json(request, 200, {
          ok: true,
          duplicate: true,
          delivery: { trialUrl: TRIAL_URL },
          idempotency_key: idempotencyKey,
        });
      }
      if (claim.ok && state === 'identity_conflict') {
        return json(request, 409, {
          ok: false,
          code: 'identity_conflict',
          error:
            'E-mail e telefone pertencem a cadastros diferentes. Confira os dados e tente de novo.',
        });
      }
      if (claim.ok && state === 'processing') {
        return json(
          request,
          409,
          {
            ok: false,
            code: 'lead_processing',
            error: 'Cadastro em processamento. Tente novamente em instantes.',
          },
          { 'Retry-After': '2' },
        );
      }
      if (claim.status === 409) {
        const identityConflict = String(
          (claim.body && claim.body.message) || '',
        ).includes('cadastros diferentes');
        return json(request, 409, {
          ok: false,
          code: identityConflict ? 'identity_conflict' : 'submission_conflict',
          error: identityConflict
            ? 'E-mail e telefone pertencem a cadastros diferentes. Confira os dados e tente de novo.'
            : 'Identificador reutilizado com dados diferentes.',
        });
      }
      delivery.webhook = claim.ok && state === 'owner';
      delivery.leaseToken = delivery.webhook ? claim.body.leaseToken : null;
      delivery.fencingToken = delivery.webhook ? claim.body.fencingToken : null;
      delivery.duplicate = Boolean(claim.body && claim.body.duplicate);
      delivery.pendingChannels = Array.isArray(
        claim.body && claim.body.deliveries,
      )
        ? claim.body.deliveries
        : payload.delivery_channels;
    }
  }

  const pending = new Set(
    delivery.pendingChannels || payload.delivery_channels,
  );
  let leaseLost = false;
  const heartbeatOnce = async () => {
    if (!delivery.leaseToken || !process.env.LEAD_WEBHOOK_SECRET) return true;
    const beat = await postSigned(
      webhookUrl.replace(/\/?$/, '/heartbeat'),
      {
        client_submission_id: idempotencyKey,
        lease_token: delivery.leaseToken,
        fencing_token: delivery.fencingToken,
      },
      process.env.LEAD_WEBHOOK_SECRET,
    );
    if (!beat.ok) leaseLost = true;
    return beat.ok;
  };
  let heartbeat = null;
  if (delivery.leaseToken && process.env.LEAD_WEBHOOK_SECRET) {
    heartbeat = setInterval(() => {
      void heartbeatOnce();
    }, 15000);
    if (heartbeat.unref) heartbeat.unref();
  }
  const markDelivery = async (channel, ok) => {
    if (!delivery.leaseToken || !process.env.LEAD_WEBHOOK_SECRET) return true;
    const marked = await postSigned(
      webhookUrl.replace(/\/?$/, '/delivery'),
      {
        client_submission_id: idempotencyKey,
        lease_token: delivery.leaseToken,
        fencing_token: delivery.fencingToken,
        channel,
        sent: ok,
        error: ok ? undefined : 'provider_failed',
      },
      process.env.LEAD_WEBHOOK_SECRET,
    );
    if (!marked.ok) leaseLost = true;
    return marked.ok;
  };
  // Renew before any external effect: a lost lease must stop this worker
  // before it can duplicate a takeover owner's sends.
  if (pending.size > 0 && !(await heartbeatOnce())) {
    if (heartbeat) clearInterval(heartbeat);
    return json(
      request,
      409,
      {
        ok: false,
        code: 'lead_processing',
        error: 'Cadastro em processamento. Tente novamente em instantes.',
      },
      { 'Retry-After': '2' },
    );
  }
  if (hasResend && delivery.webhook !== false && pending.has('notify_email')) {
    delivery.email = await postJson(
      'https://api.resend.com/emails',
      {
        from: verifiedLeadFromEmail(),
        to: [notifyEmail],
        subject: `[Novo Lead · ${fields.origem}] ${fields.nome} (${payload.country || fields.lang.toUpperCase()})`,
        text:
          `Nome: ${fields.nome}\nE-mail: ${fields.email}\nWhatsApp: ${fields.whatsapp || '-'}\n` +
          `Origem: ${fields.origem} (${fields.pagina})\nMaterial: ${fields.material}\n` +
          `Objetivo: ${fields.objetivo || '-'}\nNível: ${fields.questionario.nivel || '-'}\nLocal/equipamento: ${fields.questionario.local_treino || '-'}\nAlimentação: ${fields.questionario.preferencia_alimentar || '-'}\nDuração: ${fields.questionario.duracao_treino || '-'}\nFrequência: ${fields.questionario.frequencia_semanal || '-'}\nBarreira: ${fields.barreira || '-'}\nMensagem: ${fields.mensagem || '-'}\n` +
          `Idioma/País: ${fields.lang.toUpperCase()} / ${payload.country || '-'}\n` +
          `Consentimento: sim (${fields.consent.text_version}); marketing: ${fields.consent.marketing_opt_in ? 'sim' : 'não'}\n` +
          `Data: ${payload.timestamp}`,
      },
      {
        Authorization: `Bearer ${resendKey}`,
        'Idempotency-Key': `${idempotencyKey}:notify`,
      },
    );
  }

  if (delivery.email && typeof delivery.email === 'object') {
    delivery.emailStatus = delivery.email.status;
    logEvent('lead_email_channel', {
      hash: shortHash,
      channel: 'notify_email',
      status: delivery.email.status,
      ok: delivery.email.ok,
    });
    delivery.email = delivery.email.ok;
  }
  if (pending.has('notify_email') && delivery.email !== null)
    await markDelivery('notify_email', delivery.email === true);
  if (!leaseLost && pending.has('participant_email')) await heartbeatOnce();
  const trialSubject =
    fields.lang === 'en'
      ? 'Your test workout is here'
      : 'Seu treino de teste chegou';
  const trialText =
    fields.lang === 'en'
      ? `Hi ${fields.nome}, here is your trial workout: ${TRIAL_URL}`
      : `Olá ${fields.nome}, aqui está seu treino de teste: ${TRIAL_URL}`;
  if (
    !leaseLost &&
    delivery.webhook !== false &&
    pending.has('participant_email') &&
    process.env.BREVO_API_KEY &&
    verifiedLeadFromEmail()
  ) {
    delivery.participantEmail = await postJson(
      'https://api.brevo.com/v3/smtp/email',
      {
        sender: { email: verifiedLeadFromEmail(), name: 'Ruan Kovacs' },
        to: [{ email: fields.email, name: fields.nome }],
        subject: trialSubject,
        textContent: trialText,
      },
      {
        'api-key': process.env.BREVO_API_KEY,
        'Idempotency-Key': `${idempotencyKey}:trial`,
      },
    );
  } else if (
    !leaseLost &&
    delivery.webhook !== false &&
    pending.has('participant_email') &&
    resendKey &&
    verifiedLeadFromEmail()
  ) {
    delivery.participantEmail = await postJson(
      'https://api.resend.com/emails',
      {
        from: verifiedLeadFromEmail(),
        to: [fields.email],
        subject: trialSubject,
        text: trialText,
      },
      {
        Authorization: `Bearer ${resendKey}`,
        'Idempotency-Key': `${idempotencyKey}:trial`,
      },
    );
  }
  if (delivery.email && typeof delivery.email === 'object')
    delivery.email = delivery.email.ok;
  if (
    delivery.participantEmail &&
    typeof delivery.participantEmail === 'object'
  ) {
    delivery.participantEmailStatus = delivery.participantEmail.status;
    logEvent('lead_email_channel', {
      hash: shortHash,
      channel: 'participant_email',
      status: delivery.participantEmail.status,
      ok: delivery.participantEmail.ok,
    });
    delivery.participantEmail = delivery.participantEmail.ok;
  }
  if (pending.has('participant_email') && delivery.participantEmail !== null)
    await markDelivery('participant_email', delivery.participantEmail === true);
  if (heartbeat) clearInterval(heartbeat);
  if (pending.has('notify_email') && delivery.email === null)
    delivery.email = false;
  if (pending.has('participant_email') && delivery.participantEmail === null)
    delivery.participantEmail = false;
  const emailFailed =
    delivery.email === false || delivery.participantEmail === false;
  const leadSaved = delivery.webhook === true;
  if (emailFailed && leadSaved && !leaseLost) {
    delivery.emailPending = true;
    logEvent('lead_saved_email_pending', {
      hash: shortHash,
      origem: fields.origem,
      email: delivery.email,
      participantEmail: delivery.participantEmail,
      emailStatus: delivery.emailStatus,
      participantEmailStatus: delivery.participantEmailStatus,
    });
  }
  const failed =
    leaseLost || delivery.webhook === false || (emailFailed && !leadSaved);
  if (failed) {
    // Não marca idempotência: o cliente pode tentar de novo sem duplicar no
    // receptor que deduplica por Idempotency-Key.
    if (delivery.leaseToken && process.env.LEAD_WEBHOOK_SECRET)
      await postSigned(
        webhookUrl.replace(/\/?$/, '/fail'),
        {
          client_submission_id: idempotencyKey,
          lease_token: delivery.leaseToken,
          fencing_token: delivery.fencingToken,
        },
        process.env.LEAD_WEBHOOK_SECRET,
      );
    const {
      leaseToken: _lt,
      fencingToken: _ft,
      pendingChannels: _pc,
      ...safeDelivery
    } = delivery;
    logEvent('lead_delivery_failed', {
      hash: shortHash,
      origem: fields.origem,
      delivery: safeDelivery,
    });
    // CAPI best-effort desacoplado do webhook: mesmo event_id da submissão,
    // então a Meta deduplica Pixel+CAPI e um retry do cliente não duplica.
    await sendMetaCompleteRegistration({
      fields,
      request,
      eventId: idempotencyKey,
      shortHash,
    }).catch(() => {});
    return json(request, 502, {
      ok: false,
      code: 'lead_delivery_failed',
      error:
        'Não conseguimos registrar seu cadastro agora. Tente novamente em instantes.',
      delivery: safeDelivery,
    });
  }

  if (delivery.leaseToken) {
    const done = await postSigned(
      webhookUrl.replace(/\/?$/, '/complete'),
      {
        client_submission_id: idempotencyKey,
        lease_token: delivery.leaseToken,
        fencing_token: delivery.fencingToken,
        delivery: {
          webhook: delivery.webhook,
          email: delivery.email,
          participantEmail: delivery.participantEmail,
        },
      },
      process.env.LEAD_WEBHOOK_SECRET || '',
    );
    if (!done.ok) {
      await postSigned(
        webhookUrl.replace(/\/?$/, '/fail'),
        {
          client_submission_id: idempotencyKey,
          lease_token: delivery.leaseToken,
          fencing_token: delivery.fencingToken,
        },
        process.env.LEAD_WEBHOOK_SECRET || '',
      );
      // CAPI best-effort desacoplado do webhook: mesmo event_id da submissão,
      // então a Meta deduplica Pixel+CAPI e um retry do cliente não duplica.
      await sendMetaCompleteRegistration({
        fields,
        request,
        eventId: idempotencyKey,
        shortHash,
      }).catch(() => {});
      return json(request, 502, {
        ok: false,
        code: 'lead_completion_failed',
        error:
          'Cadastro recebido, mas a confirmação falhou. Tente novamente com o mesmo envio.',
      });
    }
  }
  logEvent('lead_received', {
    event_id: idempotencyKey,
    hash: shortHash,
    origem: fields.origem,
    pagina: fields.pagina,
    lang: fields.lang,
    country: payload.country,
    delivery: (({ leaseToken, fencingToken, pendingChannels, ...rest }) =>
      rest)(delivery),
    log_only: !hasWebhook && !hasResend,
  });

  // CAPI depois do lead salvo; falha da Meta nunca derruba o cadastro.
  await sendMetaCompleteRegistration({
    fields,
    request,
    eventId: idempotencyKey,
    shortHash,
  }).catch(() => {});

  const { leaseToken, fencingToken, pendingChannels, ...publicDelivery } =
    delivery;
  return json(request, 200, {
    ok: true,
    duplicate: Boolean(delivery.duplicate),
    delivery: publicDelivery,
    idempotency_key: idempotencyKey,
  });
}

// Vercel Function (Node.js runtime, formato classico CommonJS):
// o deploy via Drop nao reconheceu export ESM/fetch ("No exports found"),
// entao exportamos o handler Node (req, res) adaptando para a logica
// interna baseada em Request/Response acima.
async function nodeHandler(req, res) {
  const host = req.headers.host || 'treinador-ruan-business.vercel.app';
  const url = `https://${host}${req.url || '/api/lead'}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers || {})) {
    if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
    else if (value != null) headers.set(key, String(value));
  }
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    body = Buffer.concat(chunks);
    if (body.length === 0) body = undefined;
  }
  const request = new Request(url, { method: req.method, headers, body });
  const response = await handler(request);
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  const text = await response.text();
  res.end(text);
}

module.exports = nodeHandler;
module.exports.fetch = handler;
module.exports.buildMetaCapiPayload = buildMetaCapiPayload;
module.exports.metaCapiTargets = metaCapiTargets;
module.exports.verifiedLeadFromEmail = verifiedLeadFromEmail;
module.exports.leadDeliveryChannels = leadDeliveryChannels;
module.exports.TRIAL_URL = TRIAL_URL;
module.exports.safeFetchError = safeFetchError;
module.exports.retryOnNetworkError = retryOnNetworkError;
module.exports.default = nodeHandler;
