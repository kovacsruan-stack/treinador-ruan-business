export const config = { runtime: 'edge' };

export default async function handler(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  if (request.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405 });
  }

  try {
    const data = await request.json();
    const nome = String(data?.nome || '').trim();
    const email = String(data?.email || '').trim().toLowerCase();
    const whatsapp = String(data?.whatsapp || '').trim();
    const origem = String(data?.origem || 'site').trim();
    const pagina = String(data?.pagina || '/').trim();
    const objetivo = String(data?.objetivo || '').trim();
    const barreira = String(data?.barreira || '').trim();
    const lang = String(data?.lang || 'pt').trim();
    const country = String(request.headers.get('x-vercel-ip-country') || '').toUpperCase();

    if (!nome || !email || !email.includes('@')) {
      return Response.json({ ok: false, error: 'Nome e e-mail válidos são obrigatórios.' }, { status: 400 });
    }

    const payload = {
      timestamp: new Date().toISOString(),
      nome,
      email,
      whatsapp,
      origem,
      pagina,
      objetivo,
      barreira,
      lang,
      country,
    };

    // 1. Structured log (visível em Vercel > Logs)
    console.log('[RK_LEAD]', JSON.stringify(payload));

    // 2. Opcional: encaminhar para Webhook (Make / Zapier / n8n / Google Sheets Apps Script)
    const webhookUrl = process.env.LEAD_WEBHOOK_URL;
    if (webhookUrl) {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }

    // 3. Opcional: enviar notificação por e-mail via Resend API
    const resendKey = process.env.RESEND_API_KEY;
    const notifyEmail = process.env.LEAD_NOTIFY_EMAIL;
    if (resendKey && notifyEmail) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.LEAD_FROM_EMAIL || 'Site Ruan Kovacs <onboarding@resend.dev>',
          to: [notifyEmail],
          subject: `[Novo Lead · ${origem}] ${nome} (${country || lang.toUpperCase()})`,
          text:
            `Nome: ${nome}\n` +
            `E-mail: ${email}\n` +
            `WhatsApp: ${whatsapp || '-'}\n` +
            `Origem: ${origem} (${pagina})\n` +
            `Objetivo: ${objetivo || '-'}\n` +
            `Barreira: ${barreira || '-'}\n` +
            `Idioma/País: ${lang.toUpperCase()} / ${country || '-'}\n` +
            `Data: ${payload.timestamp}`,
        }),
      }).catch(() => {});
    }

    return Response.json({ ok: true }, { status: 200 });
  } catch (err) {
    return Response.json({ ok: false, error: 'Invalid JSON payload' }, { status: 400 });
  }
}
