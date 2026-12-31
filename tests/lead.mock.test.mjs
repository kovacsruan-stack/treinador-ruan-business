// Teste local/homologacao de api/lead.js com webhook MOCK em localhost.
// Dados 100% ficticios. Nao acessa rede externa, nao publica, nao gasta.
// Uso: node tests/lead.mock.test.mjs   (a partir da raiz do projeto)
import http from 'node:http';
import leadFunction from '../api/lead.js';
const handler = leadFunction.fetch;

let received = [];
let webhookStatus = 200;
const claims = new Map();
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = JSON.parse(body || '{}');
    received.push({ url: req.url, headers: req.headers, json });
    if (webhookStatus !== 200) { res.writeHead(webhookStatus, { 'Content-Type': 'application/json' }); return res.end('{}'); }
    const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});return res.end(JSON.stringify(obj));};
    if (req.url.endsWith('/delivery') || req.url.endsWith('/heartbeat')) return send(200,{ state: 'ok' });
    if (req.url.endsWith('/complete')) { const c = claims.get(json.client_submission_id); if (c) c.state = 'completed'; return send(200,{ state: 'completed' }); }
    if (req.url.endsWith('/fail')) { const c = claims.get(json.client_submission_id); if (c) c.state = 'failed'; return send(200,{ state: 'failed' }); }
    const existing = claims.get(json.client_submission_id);
    if (existing && existing.hash !== json.payload_hash) return send(409,{ state: 'conflict' });
    if (existing && existing.state === 'completed') return send(200,{ state: 'completed', duplicate: true });
    if (existing && existing.state === 'processing') return send(200,{ state: 'processing', duplicate: true });
    claims.set(json.client_submission_id, { hash: json.payload_hash, state: 'processing' });
    return send(200,{ state: 'owner', leaseToken: '11111111-1111-4111-8111-111111111111', fencingToken: 1, duplicate: !!existing, deliveries: json.delivery_channels || [] });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

process.env.LEAD_WEBHOOK_URL = `http://127.0.0.1:${port}/webhook-homologacao`;
process.env.LEAD_WEBHOOK_SECRET = 'segredo-ficticio-de-teste';
delete process.env.RESEND_API_KEY;
delete process.env.LEAD_NOTIFY_EMAIL;
delete process.env.LEAD_ALLOW_LOG_ONLY;

let ipSeq = 0;
const post = (payload, extra = {}) =>
  handler(
    new Request('http://localhost/api/lead', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:3000',
        'x-forwarded-for': `10.0.0.${++ipSeq}`,
        ...extra,
      },
      body: JSON.stringify(payload),
    }),
  );

const onboarding = {
  nome: 'Teste Homologacao',
  email: 'teste.homologacao@exemplo.com',
  whatsapp: '+5511999999999',
  origem: 'comecar-onboarding',
  pagina: '/comecar/',
  lang: 'pt',
  consent: true,
  marketing_opt_in: false,
  consent_text_version: 'privacy-terms-v1',
  client_submission_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  questionario_versao: 'onboarding-v2',
  questionario: {
    objetivo: 'Emagrecer com saúde',
    nivel: 'Iniciante',
    local_treino: 'Casa sem equipamentos',
    preferencia_alimentar: 'Sem restrição',
    duracao_treino: '30 minutos',
    frequencia_semanal: '3 dias',
    barreira: 'Falta de um plano estruturado',
  },
};

let pass = 0, fail = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  cond ? pass++ : fail++;
};

// 1) onboarding completo -> 200 e webhook mock recebe payload + headers
let res = await post(onboarding);
let body = await res.json();
check('onboarding valido -> 200 ok', res.status === 200 && body.ok === true && body.duplicate === false, `status=${res.status}`);
check('webhook claim+complete', received.length === 2);
const got = received[0] || { headers: {}, json: {} };
check('payload com questionario completo', got.json.questionario?.objetivo === 'Emagrecer com saúde' && got.json.questionario?.frequencia_semanal === '3 dias');
check('payload com consent registrado', got.json.consent?.granted === true && !!got.json.consent?.granted_at);
check('header Idempotency-Key presente', !!got.headers['idempotency-key'] && got.headers['idempotency-key'] === got.json.idempotency_key);
check('header X-Lead-Secret enviado', got.headers['x-lead-secret'] === 'segredo-ficticio-de-teste');
check('header HMAC assinatura presente', /^sha256=[0-9a-f]{64}$/.test(got.headers['x-lead-signature'] || '') && !!got.headers['x-lead-nonce'] && !!got.headers['x-lead-timestamp']);
check('consent evidence ip_hash presente', /^[0-9a-f]{64}$/.test(got.json.consent_evidence?.ip_hash || ''));

// 2) duplicado (mesmo client_submission_id) -> 200 duplicate, sem reenviar
res = await post(onboarding);
body = await res.json();
check('duplicado -> 200 duplicate:true', res.status === 200 && body.duplicate === true);
check('duplicado sem novo complete', received.filter(r=>r.url.endsWith('/complete')).length === 1);

// 3) sem consentimento -> 400 consent_required
res = await post({ ...onboarding, email: 'sem.consent@exemplo.com', client_submission_id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', consent: false });
body = await res.json();
check('sem consent -> 400 consent_required', res.status === 400 && body.code === 'consent_required', `status=${res.status} code=${body.code}`);

// 4) onboarding incompleto (sem whatsapp/questionario) -> 400 com fields
res = await post({ nome: 'Teste', email: 'incompleto@exemplo.com', origem: 'comecar-onboarding', consent: true });
body = await res.json();
check('onboarding incompleto -> 400 validation_error', res.status === 400 && body.code === 'validation_error' && body.fields?.includes('whatsapp') && body.fields?.some((f) => f.startsWith('questionario.')), `fields=${(body.fields || []).join(',')}`);

// 5) metodo/origem/content-type
res = await handler(new Request('http://localhost/api/lead', { method: 'GET' }));
check('GET -> 405', res.status === 405);
res = await post({ ...onboarding, email: 'origem@exemplo.com', client_submission_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' }, { Origin: 'https://site-externo.example' });
check('origem externa -> 403', res.status === 403, `status=${res.status}`);
res = await handler(new Request('http://localhost/api/lead', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'x-forwarded-for': '10.0.0.99' }, body: 'x' }));
check('content-type errado -> 415', res.status === 415, `status=${res.status}`);

// 6) webhook falhando (500) -> 502, sem fingir sucesso
webhookStatus = 500;
res = await post({ ...onboarding, email: 'webhook.falha@exemplo.com', client_submission_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' });
body = await res.json();
check('webhook 500 -> 502 lead_delivery_failed', res.status === 502 && body.code === 'lead_delivery_failed', `status=${res.status}`);
webhookStatus = 200;

// 7) nenhum canal configurado -> 503 (nao perde lead fingindo sucesso)
delete process.env.LEAD_WEBHOOK_URL;
res = await post({ ...onboarding, email: 'sem.canal@exemplo.com', client_submission_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' });
body = await res.json();
check('sem canal -> 503 lead_delivery_not_configured', res.status === 503 && body.code === 'lead_delivery_not_configured', `status=${res.status}`);

// 8) log-only explicito de homologacao -> 200
process.env.LEAD_ALLOW_LOG_ONLY = 'true';
res = await post({ ...onboarding, email: 'log.only@exemplo.com', client_submission_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff' });
body = await res.json();
check('LEAD_ALLOW_LOG_ONLY=true -> 200', res.status === 200 && body.ok === true, `status=${res.status}`);
delete process.env.LEAD_ALLOW_LOG_ONLY;

process.env.LEAD_WEBHOOK_URL = `http://127.0.0.1:${port}/webhook-homologacao`;
// 9) mesmo submissionId com dados diferentes -> 409 conflito
res = await post({ ...onboarding, nome: 'Outra Pessoa' });
check('mesmo id dados diferentes -> 409', res.status === 409, `status=${res.status}`);
// 10) mesmo email, novo submissionId legitimo -> nao suprime por dia
res = await post({ ...onboarding, client_submission_id: '99999999-9999-4999-8999-999999999999' });
body = await res.json();
check('novo submissionId mesmo email -> 200 nao duplicado', res.status === 200 && body.duplicate === false, `status=${res.status}`);
check('complete carries fencing token', received.filter(r=>r.url.endsWith('/complete')).every(r=>r.json.fencing_token===1));
// 12) canonical hash: key order / spacing do not create conflict on duplicate
res = await post({ ...onboarding, nome: ' Teste   Homologacao ', questionario: Object.fromEntries(Object.entries(onboarding.questionario).reverse()) });
body = await res.json();
check('hash canonico duplicado -> 200 duplicate', res.status === 200 && body.duplicate === true, `status=${res.status}`);
// 11) submissionId invalido -> 400
res = await post({ ...onboarding, client_submission_id: 'mock' });
check('submissionId invalido -> 400', res.status === 400, `status=${res.status}`);
check('complete/fail carry X-Lead-Secret', received.filter(r=>r.url.endsWith('/complete')||r.url.endsWith('/fail')).every(r=>r.headers['x-lead-secret']==='segredo-ficticio-de-teste' && /^sha256=/.test(r.headers['x-lead-signature']||'')));
// 13) webhook sem segredo -> 503 fail-closed, sem claim
delete process.env.LEAD_WEBHOOK_SECRET;
const beforeSecret = received.length;
res = await post({ ...onboarding, email: 'sem.segredo@exemplo.com', client_submission_id: '12121212-1212-4212-8212-121212121212' });
body = await res.json();
check('webhook sem segredo -> 503', res.status === 503 && body.code === 'lead_webhook_secret_not_configured', `status=${res.status} code=${body.code}`);
check('sem segredo nao chama webhook', received.length === beforeSecret);
process.env.LEAD_WEBHOOK_SECRET = 'segredo-ficticio-de-teste';
// 14) whatsapp BR sem + normaliza para E.164 no payload
res = await post({ ...onboarding, email: 'fone.br@exemplo.com', whatsapp: '11999999999', client_submission_id: '34343434-3434-4343-8343-343434343434' });
check('whatsapp BR sem + -> 200', res.status === 200, `status=${res.status}`);
check('payload whatsapp E.164', received.at(-2)?.json?.whatsapp === '+5511999999999' || received.some(r=>r.json?.whatsapp==='+5511999999999'));
res = await post({ ...onboarding, email: 'utm@exemplo.com', client_submission_id: '56565656-5656-4565-8565-565656565656', utm_source: 'Instagram Ads!', utm_campaign: 'Essencial_Jan', fbclid: 'abc.DEF-123' });
check('utm sanitizado -> 200', res.status === 200, `status=${res.status}`);
const utmPayload = received.filter(r=>r.json?.email==='utm@exemplo.com')[0]?.json || {};
check('utm invalido descartado, valido normalizado', utmPayload.utm_source === '' && utmPayload.utm_campaign === 'essencial_jan' && utmPayload.fbclid === 'abc.DEF-123', JSON.stringify(utmPayload.utm_source)+'/'+utmPayload.utm_campaign);
// 15) marketing ausente nao vira recusa registrada
const noMarketing = { ...onboarding, email: 'sem.marketing@exemplo.com', client_submission_id: '78787878-7878-4787-8787-787878787878' };
delete noMarketing.marketing_opt_in;
res = await post(noMarketing);
check('sem marketing_opt_in -> 200', res.status === 200, `status=${res.status}`);
check('marketing ausente vai null, nao revoga', received.some(r=>r.json?.email==='sem.marketing@exemplo.com' && r.json?.consent?.marketing_opt_in === null));
// 16) whatsapp com codigo do pais duplicado normaliza
res = await post({ ...onboarding, email: 'fone.dup@exemplo.com', whatsapp: '+55 55 11 99999-9999', client_submission_id: '90909090-9090-4909-8909-909090909090' });
check('whatsapp +55 duplicado -> 200', res.status === 200, `status=${res.status}`);
check('payload whatsapp sem duplicar pais', received.some(r=>r.json?.email==='fone.dup@exemplo.com' && r.json?.whatsapp==='+5511999999999'));
server.close();
console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
