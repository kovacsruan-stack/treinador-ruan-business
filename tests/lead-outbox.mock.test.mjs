// Teste local do consumidor do outbox (api/lead-outbox.js) com backend mock.
// Dados fictícios, sem rede externa. Uso: node tests/lead-outbox.mock.test.mjs
import http from 'node:http';
import outboxFunction from '../api/lead-outbox.js';
const handler = outboxFunction.fetch;

const calls = [];
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = JSON.parse(body || '{}');
    calls.push({ url: req.url, json, headers: req.headers });
    const send = (obj) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    if (req.url.endsWith('/recover'))
      return send({
        items: [
          {
            client_submission_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
            leaseToken: '11111111-1111-4111-8111-111111111111',
            fencingToken: 4,
            deliveries: ['participant_email'],
            payload: {
              nome: 'Teste',
              email: 'teste@exemplo.com',
              lang: 'pt',
              marketing_opt_in: null,
            },
          },
        ],
      });
    return send({ state: 'ok' });
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
process.env.LEAD_WEBHOOK_URL = `http://127.0.0.1:${port}/api/v1/leads/site`;
process.env.LEAD_WEBHOOK_SECRET = 'segredo-ficticio-de-teste';
process.env.CRON_SECRET = 'cron-ficticio-de-teste';
delete process.env.BREVO_API_KEY;
delete process.env.RESEND_API_KEY;

let pass = 0,
  fail = 0;
const check = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  cond ? pass++ : fail++;
};

let res = await handler(
  new Request('http://localhost/api/lead-outbox', { method: 'POST' }),
);
check('sem bearer -> 401', res.status === 401);

res = await handler(
  new Request('http://localhost/api/lead-outbox', {
    method: 'POST',
    headers: { Authorization: 'Bearer cron-ficticio-de-teste' },
  }),
);
const body = await res.json();
check('consumer -> 200', res.status === 200 && body.ok === true);
// Sem provedor configurado, entrega falha e submissão volta para retry.
check(
  'sem provedor -> failed para retry',
  body.results?.[0]?.state === 'failed',
);
check(
  'recover assinado',
  calls.some(
    (c) => c.url.endsWith('/recover') && /^sha256=/.test(c.headers['x-lead-signature'] || ''),
  ),
);
check(
  'heartbeat antes do envio',
  calls.findIndex((c) => c.url.endsWith('/heartbeat')) <
    calls.findIndex((c) => c.url.endsWith('/delivery')),
);
check(
  'delivery marcada com fencing novo',
  calls.some((c) => c.url.endsWith('/delivery') && c.json.fencing_token === 4 && c.json.sent === false),
);
check('fail chamado para reagendar', calls.some((c) => c.url.endsWith('/fail')));
server.close();
console.log(`\n${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
