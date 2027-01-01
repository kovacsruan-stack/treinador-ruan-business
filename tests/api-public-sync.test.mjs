import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Vercel Root Directory = public/: functions publicadas vivem em public/api.
// Sem esta trava, remover public/api volta a dar 404 em producao (PR #114).
const pairs = ['lead.js', 'lead-outbox.js', 'tracking-config.js', 'geo.js'];
const normalize = (text) => text
  .replace(/^\/\/ Vercel Root Directory[^\n]*\n(\/\/ Manter sincronizada[^\n]*\n|\/\/ sincronizada[^\n]*\n)?/m, '')
  .replace(/\/\/ Localização canônica:[^\n]*\n\/\/ public\/api\/lead\.js[^\n]*\n/, '');
for (const name of pairs) {
  const root = readFileSync(new URL(`../api/${name}`, import.meta.url), 'utf8');
  const published = readFileSync(new URL(`../public/api/${name}`, import.meta.url), 'utf8');
  assert.equal(normalize(published), normalize(root), `public/api/${name} divergiu de api/${name}`);
}
const vercel = JSON.parse(readFileSync(new URL('../public/vercel.json', import.meta.url), 'utf8'));
assert.ok(vercel.crons?.some((c) => c.path === '/api/lead-outbox'), 'cron lead-outbox ausente em public/vercel.json');
console.log('api-public-sync ok');
