// Vercel Root Directory deste projeto = public/; esta copia e a function publicada.
// Manter sincronizada com api/lead-outbox.js (tests/api-public-sync.test.mjs).
// Vercel Function — outbox consumer for lead e-mail deliveries.
// Triggered by the backend worker (LEAD_OUTBOX_CONSUMER_URL) every minute
// and by the daily Vercel cron as fallback. Auth: Bearer CRON_SECRET.
// Claims stale submissions atomically in the backend (fencing token),
// sends only channels not yet SENT, marks each delivery, then completes
// or fails the submission so a later tick can retry with backoff.
const { createHmac, randomUUID, timingSafeEqual } = require('node:crypto');

const TRIAL_URL = 'https://desafio.mfitpersonal.com.br/desafio/157r';
const TIMEOUT_MS = 8000;

function verifiedLeadFromEmail() {
  const from = String(process.env.LEAD_FROM_EMAIL || '').trim();
  return !from || /onboarding@resend\.dev/i.test(from) ? '' : from;
}
function resolveWebhookUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!url.pathname || url.pathname === '/')
      url.pathname = '/api/v1/leads/site';
    return url.toString();
  } catch {
    return value;
  }
}

async function postJson(url, payload, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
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
  } catch {
    return { ok: false, status: 0, body: null };
  } finally {
    clearTimeout(timer);
  }
}

async function postSigned(url, payload, secret) {
  const body = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = randomUUID();
  const signature =
    'sha256=' +
    createHmac('sha256', secret)
      .update(`${timestamp}.${nonce}.${body}`)
      .digest('hex');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Lead-Secret': secret,
        'X-Lead-Timestamp': timestamp,
        'X-Lead-Nonce': nonce,
        'X-Lead-Signature': signature,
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
  } catch {
    return { ok: false, status: 0, body: null };
  } finally {
    clearTimeout(timer);
  }
}

async function sendChannel(channel, item) {
  const p = item.payload || {};
  const key = item.client_submission_id;
  if (channel === 'notify_email') {
    if (!process.env.RESEND_API_KEY || !process.env.LEAD_NOTIFY_EMAIL || !verifiedLeadFromEmail())
      return false;
    const q = p.questionario || {};
    const res = await postJson(
      'https://api.resend.com/emails',
      {
        from: verifiedLeadFromEmail(),
        to: [process.env.LEAD_NOTIFY_EMAIL],
        subject: `[Novo Lead · ${p.origem || 'site'}] ${p.nome || ''}`,
        text:
          `Nome: ${p.nome || '-'}\nE-mail: ${p.email || '-'}\nWhatsApp: ${p.whatsapp || '-'}\n` +
          `Origem: ${p.origem || '-'} (${p.pagina || '-'})\nMaterial: ${p.material || '-'}\n` +
          `Objetivo: ${q.objetivo || '-'}\nNível: ${q.nivel || '-'}\nLocal/equipamento: ${q.local_treino || '-'}\n` +
          `Alimentação: ${q.preferencia_alimentar || '-'}\nDuração: ${q.duracao_treino || '-'}\nFrequência: ${q.frequencia_semanal || '-'}\nBarreira: ${q.barreira || '-'}\n` +
          `Idioma/País: ${(p.lang || 'pt').toUpperCase()} / ${p.country || '-'}\n` +
          `Marketing: ${p.marketing_opt_in === true ? 'sim' : p.marketing_opt_in === false ? 'não' : 'não informado'}`,
      },
      {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Idempotency-Key': `${key}:notify`,
      },
    );
    return res.ok;
  }
  if (channel === 'participant_email') {
    const en = p.lang === 'en';
    const subject = en
      ? 'Your test workout is here'
      : 'Seu treino de teste chegou';
    const text = en
      ? `Hi ${p.nome || ''}, here is your test workout: ${TRIAL_URL}`
      : `Ola ${p.nome || ''}, aqui esta seu treino de teste: ${TRIAL_URL}`;
    if (process.env.BREVO_API_KEY && verifiedLeadFromEmail()) {
      const res = await postJson(
        'https://api.brevo.com/v3/smtp/email',
        {
          sender: { email: verifiedLeadFromEmail(), name: 'Ruan Kovacs' },
          to: [{ email: p.email, name: p.nome }],
          subject,
          textContent: text,
        },
        {
          'api-key': process.env.BREVO_API_KEY,
          'Idempotency-Key': `${key}:trial`,
        },
      );
      return res.ok;
    }
    if (process.env.RESEND_API_KEY && verifiedLeadFromEmail()) {
      const res = await postJson(
        'https://api.resend.com/emails',
        {
          from: verifiedLeadFromEmail(),
          to: [p.email],
          subject,
          text,
        },
        {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Idempotency-Key': `${key}:trial`,
        },
      );
      return res.ok;
    }
    return false;
  }
  return false;
}

async function processItem(webhookUrl, secret, item) {
  const lease = {
    client_submission_id: item.client_submission_id,
    lease_token: item.leaseToken,
    fencing_token: item.fencingToken,
  };
  const call = (suffix, payload) =>
    postSigned(webhookUrl.replace(/\/?$/, suffix), payload, secret);
  let allSent = true;
  for (const channel of item.deliveries || []) {
    const beat = await call('/heartbeat', lease);
    if (!beat.ok) return { id: item.client_submission_id, state: 'lease_lost' };
    const sent = await sendChannel(channel, item);
    const marked = await call('/delivery', {
      ...lease,
      channel,
      sent,
      error: sent ? undefined : 'provider_failed',
    });
    if (!marked.ok)
      return { id: item.client_submission_id, state: 'lease_lost' };
    if (!sent) allSent = false;
  }
  const done = await call(allSent ? '/complete' : '/fail', {
    ...lease,
    delivery: { recovered: true },
  });
  return {
    id: item.client_submission_id,
    state: done.ok ? (allSent ? 'completed' : 'failed') : 'finish_failed',
  };
}

async function handler(request) {
  const cronSecret = process.env.CRON_SECRET || '';
  const auth = request.headers.get('authorization') || '';
  const expected = Buffer.from(`Bearer ${cronSecret}`);
  const given = Buffer.from(auth);
  if (
    !cronSecret ||
    given.length !== expected.length ||
    !timingSafeEqual(given, expected)
  )
    return new Response(JSON.stringify({ ok: false }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  const webhookUrl = resolveWebhookUrl(process.env.LEAD_WEBHOOK_URL);
  const secret = process.env.LEAD_WEBHOOK_SECRET || '';
  if (!webhookUrl || !secret)
    return new Response(
      JSON.stringify({ ok: false, code: 'not_configured' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    );
  const recovered = await postSigned(
    webhookUrl.replace(/\/?$/, '/recover'),
    { limit: 3 },
    secret,
  );
  if (!recovered.ok)
    return new Response(
      JSON.stringify({ ok: false, code: 'recover_failed' }),
      { status: 502, headers: { 'Content-Type': 'application/json' } },
    );
  const items = Array.isArray(recovered.body?.items)
    ? recovered.body.items
    : [];
  const results = [];
  for (const item of items)
    results.push(await processItem(webhookUrl, secret, item));
  return new Response(JSON.stringify({ ok: true, results }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function nodeHandler(req, res) {
  const host = req.headers.host || 'treinador-ruan-business.vercel.app';
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers || {})) {
    if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
    else if (value != null) headers.set(key, String(value));
  }
  const request = new Request(`https://${host}${req.url || '/api/lead-outbox'}`, {
    method: req.method,
    headers,
  });
  const response = await handler(request);
  res.statusCode = response.status;
  response.headers.forEach((value, key) => res.setHeader(key, value));
  res.end(await response.text());
}

module.exports = nodeHandler;
module.exports.fetch = handler;
module.exports.default = nodeHandler;
