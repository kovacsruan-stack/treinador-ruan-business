// Teste local/homologacao de api/lead.js com webhook MOCK em localhost.
// Dados 100% ficticios. Nao acessa rede externa, nao publica, nao gasta.
// Uso: node tests/lead.mock.test.mjs   (a partir da raiz do projeto)
import http from 'node:http';
import leadFunction from '../api/lead.js';
const handler = leadFunction.fetch;

let received = [];
let webhookStatus = 200;
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    received.push({ headers: req.headers, json: JSON.parse(body || '{}') });
    res.writeHead(webhookStatus, { 'Content-Type': 'application/json' });
    res.end('{}');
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
  client_submission_id: 'mock-submission-1',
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
check('webhook mock recebeu 1x', received.length === 1);
const got = received[0] || { headers: {}, json: {} };
check('payload com questionario completo', got.json.questionario?.objetivo === 'Emagrecer com saúde' && got.json.questionario?.frequencia_semanal === '3 dias');
check('payload com consent registrado', got.json.consent?.granted === true && !!got.json.consent?.granted_at);
check('header Idempotency-Key presente', !!got.headers['idempotency-key'] && got.headers['idempotency-key'] === got.json.idempotency_key);
check('header X-Lead-Secret enviado', got.headers['x-lead-secret'] === 'segredo-ficticio-de-teste');

// 2) duplicado (mesmo client_submission_id) -> 200 duplicate, sem reenviar
res = await post(onboarding);
body = await res.json();
check('duplicado -> 200 duplicate:true', res.status === 200 && body.duplicate === true);
check('webhook nao recebeu de novo', received.length === 1);

// 3) sem consentimento -> 400 consent_required
res = await post({ ...onboarding, email: 'sem.consent@exemplo.com', client_submission_id: 'mock-2', consent: false });
body = await res.json();
check('sem consent -> 400 consent_required', res.status === 400 && body.code === 'consent_required', `status=${res.status} code=${body.code}`);

// 4) onboarding incompleto (sem whatsapp/questionario) -> 400 com fields
res = await post({ nome: 'Teste', email: 'incompleto@exemplo.com', origem: 'comecar-onboarding', consent: true });
body = await res.json();
check('onboarding incompleto -> 400 validation_error', res.status === 400 && body.code === 'validation_error' && body.fields?.includes('whatsapp') && body.fields?.some((f) => f.startsWith('questionario.')), `fields=${(body.fields || []).join(',')}`);

// 5) metodo/origem/content-type
res = await handler(new Request('http://localhost/api/lead', { method: 'GET' }));
check('GET -> 405', res.status === 405);
res = await post({ ...onboarding, email: 'origem@exemplo.com', client_submission_id: 'mock-3' }, { Origin: 'https://site-externo.example' });
check('origem externa -> 403', res.status === 403, `status=${res.status}`);
res = await handler(new Request('http://localhost/api/lead', { method: 'POST', headers: { 'Content-Type': 'text/plain', 'x-forwarded-for': '10.0.0.99' }, body: 'x' }));
check('content-type errado -> 415', res.status === 415, `status=${res.status}`);

// 6) webhook falhando (500) -> 502, sem fingir sucesso
webhookStatus = 500;
res = await post({ ...onboarding, email: 'webhook.falha@exemplo.com', client_submission_id: 'mock-4' });
body = await res.json();
check('webhook 500 -> 502 lead_delivery_failed', res.status === 502 && body.code === 'lead_delivery_failed', `status=${res.status}`);
webhookStatus = 200;

// 7) nenhum canal configurado -> 503 (nao perde lead fingindo sucesso)
delete process.env.LEAD_WEBHOOK_URL;
res = await post({ ...onboarding, email: 'sem.canal@exemplo.com', client_submission_id: 'mock-5' });
body = await res.json();
check('sem canal -> 503 lead_delivery_not_configured', res.status === 503 && body.code === 'lead_delivery_not_configured', `status=${res.status}`);

// 8) log-only explicito de homologacao -> 200
process.env.LEAD_ALLOW_LOG_ONLY = 'true';
res = await post({ ...onboarding, email: 'log.only@exemplo.com', client_submission_id: 'mock-6' });
body = await res.json();
check('LEAD_ALLOW_LOG_ONLY=true -> 200', res.status === 200 && body.ok === true, `status=${res.status}`);
delete process.env.LEAD_ALLOW_LOG_ONLY;

server.close();
console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
