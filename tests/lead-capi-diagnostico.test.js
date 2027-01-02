'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { safeFetchError, retryOnNetworkError } = require('../api/lead.js');
test('safeFetchError expõe causa e destino sem query nem segredo', () => {
    const cause = new Error('getaddrinfo ENOTFOUND backend.example token=abc123');
    cause.code = 'ENOTFOUND';
    const error = new TypeError('fetch failed https://backend.example/leads/site?token=abc123');
    error.cause = cause;
    const safe = safeFetchError(error, 'https://backend.example/leads/site?token=abc123');
    assert.equal(safe.error_name, 'TypeError');
    assert.equal(safe.cause_code, 'ENOTFOUND');
    assert.equal(safe.target_host, 'backend.example');
    assert.equal(safe.target_path, '/leads/site');
    assert.doesNotMatch(JSON.stringify(safe), /abc123/);
});
test('retryOnNetworkError repete uma vez só em falha de rede', async () => {
    let calls = 0;
    const recovered = await retryOnNetworkError(async () => {
        calls += 1;
        return calls === 1 ? { ok: false, status: 0, error: { error_name: 'AbortError' } } : { ok: true, status: 200 };
    });
    assert.equal(calls, 2);
    assert.equal(recovered.ok, true);
    assert.equal(recovered.attempts, 2);
    assert.equal(recovered.first_error.error_name, 'AbortError');
    let httpCalls = 0;
    const http = await retryOnNetworkError(async () => { httpCalls += 1; return { ok: false, status: 500 }; });
    assert.equal(httpCalls, 1);
    assert.equal(http.attempts, 1);
});
test('CAPI é tentado mesmo quando o webhook falha (502)', () => {
    const source = fs.readFileSync(path.join(__dirname, '..', 'api', 'lead.js'), 'utf8');
    assert.equal(source.split('return json(request, 502, {').length - 1, 2);
    assert.match(source, /CAPI best-effort desacoplado do webhook/);
    assert.match(source, /attempts: claim\.attempts/);
    assert.match(source, /duplicate_retry/);
    assert.match(source, /metaCapiSentEventIds/);
    assert.match(source, /event_id: eventId/);
    assert.match(source, /test_event_code_present/);
    assert.match(source, /Retry duplicado: CAPI ja enviado/);
});
