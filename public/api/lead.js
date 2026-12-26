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

const { createHash } = require('node:crypto');

const MAX_BODY_BYTES = 32 * 1024;
const TRIAL_URL = 'https://www.mfitpersonal.com.br/157r';
const LEAD_WEBHOOK_PATH = '/api/v1/leads/site';
function resolveLeadWebhookUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!url.pathname || url.pathname === '/') url.pathname = LEAD_WEBHOOK_PATH;
    return url.toString();
  } catch { return value; }
}
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_DEFAULT = 10;
// Cold start Render Free medido em 33s (25/12/2026): timeout precisa cobrir
// a acordada do servico. Configuravel por env, limitado a 55s para caber
// no maxDuration=60 da funcao. LEAD_WEBHOOK_TIMEOUT_MS=45000 (padrao).
function envInt(name, fallback, min, max) {
  const n = Number.parseInt(process.env[name] || '', 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
const WEBHOOK_TIMEOUT_MS = envInt('LEAD_WEBHOOK_TIMEOUT_MS', 45000, 1000, 55000);
const WEBHOOK_ATTEMPTS = envInt('LEAD_WEBHOOK_ATTEMPTS', 2, 1, 3);
const WEBHOOK_RETRY_DELAY_MS = envInt('LEAD_WEBHOOK_RETRY_DELAY_MS', 3000, 0, 15000);
const CONSENT_TEXT_VERSION_DEFAULT = 'privacy-terms-v1';

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://treinador-ruan-business.vercel.app',
]);

// Estado em memória (por instância quente). Não é fonte durável de verdade.
const rateBuckets = new Map(); // ip -> number[] (timestamps)
const deliveredKeys = new Map(); // idempotencyKey -> timestamp ms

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
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '::1')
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
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders(request), ...extraHeaders },
  });
}

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for') || '';
  const first = forwarded.split(',')[0].trim();
  return first || request.headers.get('x-real-ip') || 'unknown';
}

function rateLimit(ip) {
  const max = Number.parseInt(process.env.LEAD_RATE_LIMIT_MAX || '', 10) || RATE_MAX_DEFAULT;
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  // Limpeza oportunista para o Map não crescer sem limite numa instância quente.
  if (rateBuckets.size > 5000) {
    for (const [key, stamps] of rateBuckets) {
      if (!stamps.some((t) => t > cutoff)) rateBuckets.delete(key);
    }
  }
  const stamps = (rateBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (stamps.length >= max) {
    const retryAfterSec = Math.max(1, Math.ceil((stamps[0] + RATE_WINDOW_MS - now) / 1000));
    rateBuckets.set(ip, stamps);
    return { limited: true, retryAfterSec };
  }
  stamps.push(now);
  rateBuckets.set(ip, stamps);
  return { limited: false };
}

const clean = (value, maxLen) =>
  String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);

const isTruthy = (v) => v === true || v === 1 || ['true', 'on', 'yes', 'sim'].includes(String(v).toLowerCase());


const QUESTIONNAIRE_FIELDS = [
  'objetivo','objetivo_en','nivel','nivel_en','local_treino','local_treino_en',
  'preferencia_alimentar','preferencia_alimentar_en','duracao_treino','duracao_treino_en',
  'frequencia_semanal','frequencia_semanal_en','barreira','barreira_en',
];
const REQUIRED_QUESTIONNAIRE_FIELDS = [
  'objetivo','nivel','local_treino','preferencia_alimentar','duracao_treino','frequencia_semanal','barreira',
];
function cleanQuestionnaire(raw, data) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const questionnaire = {};
  for (const field of QUESTIONNAIRE_FIELDS) questionnaire[field] = clean(source[field], 160);
  // Compatibilidade com payloads antigos que mandavam objetivo/barreira na raiz.
  if (!questionnaire.objetivo) questionnaire.objetivo = clean(data.objetivo, 160);
  if (!questionnaire.barreira) questionnaire.barreira = clean(data.barreira, 160);
  return questionnaire;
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
    const digits = rawWhatsapp.replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 15) errors.push('whatsapp');
    else whatsapp = (rawWhatsapp.startsWith('+') ? '+' : '') + digits;
  }

  // Consentimento (privacidade/termos) obrigatório e registrado.
  const consentGranted = isTruthy(data.consent ?? data.consentimento);
  if (!consentGranted) errors.push('consent');

  const questionnaire = cleanQuestionnaire(data.questionario ?? data.questionnaire, data);
  const isOnboarding = clean(data.origem, 100).startsWith('comecar-onboarding');
  if (isOnboarding) {
    for (const field of REQUIRED_QUESTIONNAIRE_FIELDS) {
      if (!questionnaire[field]) errors.push(`questionario.${field}`);
    }
    if (!whatsapp) errors.push('whatsapp');
  }

  const paginaRaw = clean(data.pagina ?? data.page, 300);
  const pagina = paginaRaw.startsWith('/') ? paginaRaw : paginaRaw ? `/${paginaRaw}` : '/';
  const material = clean(data.material ?? data.origem ?? pagina, 200) || pagina;
  const lang = clean(data.lang, 10).toLowerCase() || 'pt';
  const countryRaw = clean(data.country, 2).toUpperCase();

  return {
    errors,
    fields: {
      nome,
      email,
      whatsapp,
      origem: clean(data.origem, 100) || 'site',
      pagina,
      material,
      objetivo: questionnaire.objetivo,
      barreira: questionnaire.barreira,
      questionario: questionnaire,
      questionario_versao: clean(data.questionario_versao, 40) || (isOnboarding ? 'onboarding-v2' : ''),
      questionario_iniciado_em: clean(data.questionario_iniciado_em, 40),
      client_submission_id: clean(data.client_submission_id, 80),
      mensagem: clean(data.mensagem ?? data.message, 2000),
      lang: /^[a-z]{2}(-[a-z]{2})?$/.test(lang) ? lang : 'pt',
      country: /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : '',
      consent: {
        granted: consentGranted,
        text_version: clean(data.consent_text_version, 60) || CONSENT_TEXT_VERSION_DEFAULT,
        marketing_opt_in: isTruthy(data.marketing_opt_in),
      },
    },
  };
}

async function postJsonOnce(url, payload, extraHeaders = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...extraHeaders },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    // 5xx/429 = receptor acordando/indisponivel: vale retry com a MESMA
    // Idempotency-Key (receptor deduplica). 4xx = erro definitivo.
    return { ok: res.ok, retryable: res.status >= 500 || res.status === 429 };
  } catch {
    return { ok: false, retryable: true }; // timeout/rede: cold start provavel
  } finally {
    clearTimeout(timer);
  }
}

async function postJson(url, payload, extraHeaders = {}, attempts = 1) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const result = await postJsonOnce(url, payload, extraHeaders);
    if (result.ok) return true;
    if (!result.retryable || attempt === attempts) return false;
    if (WEBHOOK_RETRY_DELAY_MS > 0) {
      await new Promise((resolve) => setTimeout(resolve, WEBHOOK_RETRY_DELAY_MS * attempt));
    }
  }
  return false;
}

function logEvent(event, detail) {
  // Nunca logar nome/e-mail/WhatsApp completos — só hash curto e metadados.
  console.info(JSON.stringify({ event, ...detail }));
}

async function handler(request) {
  const origin = request.headers.get('origin');

  if (request.method === 'OPTIONS') {
    if (origin && !originAllowed(request, origin)) {
      return json(request, 403, { ok: false, code: 'origin_not_allowed', error: 'Origem não permitida.' });
    }
    return new Response(null, { status: 204, headers: corsHeaders(request) });
  }

  if (request.method !== 'POST') {
    return json(
      request,
      405,
      { ok: false, code: 'method_not_allowed', error: 'Método não permitido. Use POST.' },
      { Allow: 'POST, OPTIONS' },
    );
  }

  if (origin && !originAllowed(request, origin)) {
    return json(request, 403, { ok: false, code: 'origin_not_allowed', error: 'Origem não permitida.' });
  }

  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return json(request, 415, { ok: false, code: 'unsupported_media_type', error: 'Envie JSON (Content-Type: application/json).' });
  }

  const { limited, retryAfterSec } = rateLimit(clientIp(request));
  if (limited) {
    return json(
      request,
      429,
      { ok: false, code: 'rate_limited', error: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' },
      { 'Retry-After': String(retryAfterSec) },
    );
  }

  let data;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
      return json(request, 413, { ok: false, code: 'payload_too_large', error: 'Dados enviados são grandes demais.' });
    }
    data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
  } catch {
    return json(request, 400, { ok: false, code: 'invalid_json', error: 'JSON inválido.' });
  }

  const { errors, fields } = validate(data);
  if (errors.length > 0) {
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

  const now = new Date();
  const dayUtc = now.toISOString().slice(0, 10);
  const clientKey = clean(request.headers.get('idempotency-key') || fields.client_submission_id, 80);
  const idempotencySeed = clientKey
    ? `${fields.email}|${clientKey}`
    : `${fields.email}|${fields.material}|${dayUtc}|${JSON.stringify(fields.questionario)}`;
  const idempotencyKey = createHash('sha256').update(idempotencySeed).digest('hex');
  const shortHash = idempotencyKey.slice(0, 12);

  // Limpeza oportunista das chaves de dias anteriores.
  if (deliveredKeys.size > 5000) {
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    for (const [key, at] of deliveredKeys) if (at < cutoff) deliveredKeys.delete(key);
  }

  if (deliveredKeys.has(idempotencyKey)) {
    logEvent('lead_duplicate', { hash: shortHash, origem: fields.origem, pagina: fields.pagina });
    return json(request, 200, { ok: true, duplicate: true, idempotency_key: idempotencyKey });
  }

  const headerCountry = clean(request.headers.get('x-vercel-ip-country'), 2).toUpperCase();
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
    client_submission_id: fields.client_submission_id,
    lang: fields.lang,
    country: /^[A-Z]{2}$/.test(headerCountry) ? headerCountry : fields.country,
    consent: { ...fields.consent, granted_at: now.toISOString() },
    idempotency_key: idempotencyKey,
  };

  const webhookUrl = resolveLeadWebhookUrl(process.env.LEAD_WEBHOOK_URL);
  const resendKey = process.env.RESEND_API_KEY || '';
  const notifyEmail = process.env.LEAD_NOTIFY_EMAIL || '';
  const hasWebhook = webhookUrl !== '';
  const hasResend = resendKey !== '' && notifyEmail !== '';
  const allowLogOnly = process.env.LEAD_ALLOW_LOG_ONLY === 'true';

  if (!hasWebhook && !hasResend && !allowLogOnly) {
    // Não fingir sucesso: sem canal de entrega o lead se perderia.
    logEvent('lead_delivery_not_configured', { hash: shortHash, origem: fields.origem });
    return json(request, 503, {
      ok: false,
      code: 'lead_delivery_not_configured',
      error: 'Cadastro temporariamente indisponível. Tente novamente em instantes.',
    });
  }

  const delivery = { webhook: null, email: null, participantEmail: null, brevoConfigured: Boolean(process.env.BREVO_API_KEY && process.env.LEAD_FROM_EMAIL), trialUrl: TRIAL_URL };

  if (hasWebhook) {
    let webhookValid = false;
    try {
      const u = new URL(webhookUrl);
      webhookValid =
        u.protocol === 'https:' ||
        (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'));
    } catch {
      webhookValid = false;
    }
    const secret = process.env.LEAD_WEBHOOK_SECRET || '';
    delivery.webhook = webhookValid
      ? await postJson(
          webhookUrl,
          payload,
          {
            'Idempotency-Key': idempotencyKey,
            ...(secret ? { 'X-Lead-Secret': secret } : {}),
          },
          WEBHOOK_ATTEMPTS,
        )
      : false;
  }

  if (hasResend) {
    delivery.email = await postJson(
      'https://api.resend.com/emails',
      {
        from: process.env.LEAD_FROM_EMAIL || 'Site Ruan Kovacs <onboarding@resend.dev>',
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
      { Authorization: `Bearer ${resendKey}` },
    );
  }

  if (process.env.BREVO_API_KEY && process.env.LEAD_FROM_EMAIL && fields.email) { const en = fields.lang === 'en'; const safeName = String(fields.nome || '').replace(/[<>&"]/g, ''); const subject = en ? 'Your test workout is here' : 'Seu treino de teste chegou'; delivery.participantEmail = await postJson('https://api.brevo.com/v3/smtp/email', { sender: { name: 'Ruan Kovacs', email: process.env.LEAD_FROM_EMAIL }, to: [{ email: fields.email, name: fields.nome }], subject, htmlContent: '<!doctype html><html lang="' + (en ? 'en' : 'pt-BR') + '"><body style="margin:0;padding:0;background:#050505;font-family:Arial,Helvetica,sans-serif;color:#f5f5f5"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#050505;padding:32px 16px"><tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#101010;border:1px solid #1f3d2b;border-radius:24px;overflow:hidden"><tr><td style="height:6px;background:#22c55e;font-size:0;line-height:0">&nbsp;</td></tr><tr><td style="padding:30px 34px 6px"><div style="color:#4ade80;font-size:14px;font-weight:800;letter-spacing:3px">RUAN KOVACS</div><div style="color:#9ca3af;font-size:11px;letter-spacing:2px;margin-top:6px">' + (en ? 'TRAIN WITH DIRECTION' : 'TREINO COM DIREÇÃO') + '</div></td></tr><tr><td style="padding:18px 34px 6px"><span style="display:inline-block;background:#052e16;color:#4ade80;border:1px solid #166534;border-radius:999px;padding:7px 13px;font-size:12px;font-weight:700;letter-spacing:1px">' + (en ? 'ACCESS GRANTED' : 'ACESSO LIBERADO') + '</span><h1 style="margin:20px 0 12px;font-size:34px;line-height:1.12;color:#ffffff">' + subject + '</h1><p style="margin:0;font-size:16px;line-height:1.65;color:#d1d5db">' + (en ? 'Hi ' + safeName + ', your 1-day test workout is ready in MFIT. No card and no automatic renewal.' : 'Olá, ' + safeName + '! Seu treino de teste de 1 dia está pronto no MFIT. Sem cartão e sem renovação automática.') + '</p></td></tr><tr><td style="padding:14px 34px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;border:1px solid #262626;border-radius:16px"><tr><td style="padding:16px 18px;font-size:14px;line-height:1.9;color:#e5e7eb">✓ ' + (en ? '1-day test workout in MFIT' : 'Treino de teste de 1 dia no MFIT') + '<br>✓ ' + (en ? 'No card, no automatic renewal' : 'Sem cartão e sem renovação automática') + '<br>✓ ' + (en ? 'Train at your own pace' : 'Treine no seu ritmo') + '</td></tr></table></td></tr><tr><td align="center" style="padding:26px 34px 10px"><a href="' + TRIAL_URL + '" style="display:inline-block;background:#22c55e;color:#04150a;text-decoration:none;font-size:16px;font-weight:800;letter-spacing:.5px;padding:16px 28px;border-radius:999px">' + (en ? 'OPEN MY TEST WORKOUT IN MFIT →' : 'ACESSAR TREINO DE TESTE NO MFIT →') + '</a><p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:#9ca3af">' + (en ? 'If the button does not open, copy this link:' : 'Se o botão não abrir, copie este link:') + '<br><a href="' + TRIAL_URL + '" style="color:#4ade80;word-break:break-all">' + TRIAL_URL + '</a></p></td></tr><tr><td style="padding:18px 34px 30px;border-top:1px solid #1f2937"><p style="margin:0;font-size:13px;line-height:1.6;color:#9ca3af">' + (en ? 'Need help? Just reply to this email.' : 'Precisa de ajuda? É só responder este e-mail.') + '<br><strong style="color:#f5f5f5">Ruan Kovacs</strong> · ' + (en ? 'Train with direction' : 'Treino com direção') + '</p></td></tr></table></td></tr></table></body></html>', textContent: (en ? 'Hi ' + safeName + ', your test workout is here. Open it in MFIT: ' : 'Olá, ' + safeName + '! Seu treino de teste chegou. Acesse no MFIT: ') + TRIAL_URL }, { 'api-key': process.env.BREVO_API_KEY }); }
    const failed = Object.values(delivery).some((v) => v === false);
  if (failed) {
    // Não marca idempotência: o cliente pode tentar de novo sem duplicar no
    // receptor que deduplica por Idempotency-Key.
    logEvent('lead_delivery_failed', { hash: shortHash, origem: fields.origem, delivery });
    return json(request, 502, {
      ok: false,
      code: 'lead_delivery_failed',
      error: 'Não conseguimos registrar seu cadastro agora. Tente novamente em instantes.',
      delivery,
    });
  }

  deliveredKeys.set(idempotencyKey, Date.now());
  logEvent('lead_received', {
    hash: shortHash,
    origem: fields.origem,
    pagina: fields.pagina,
    lang: fields.lang,
    country: payload.country,
    delivery,
    log_only: !hasWebhook && !hasResend,
  });

  return json(request, 200, { ok: true, duplicate: false, idempotency_key: idempotencyKey });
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
module.exports.config = { maxDuration: 60 };
module.exports.fetch = handler;
module.exports.default = nodeHandler;
