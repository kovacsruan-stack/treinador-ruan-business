import assert from 'node:assert/strict';
import test from 'node:test';
import { validateProductionEnvironment } from './verify-production-readiness.mjs';

const validBase = {
  NODE_ENV: 'production',
  DATABASE_URL: 'postgresql://app:secret@db:5432/app?schema=public',
  INTERNAL_API_KEY: 'a'.repeat(64),
};

test('accepts the private Docker Compose database without a public TLS parameter', () => {
  assert.deepEqual(validateProductionEnvironment(validBase), {
    failures: [],
    warnings: [],
  });
});

test('rejects missing required variables', () => {
  const result = validateProductionEnvironment({});
  assert.ok(
    result.failures.some((message) => message.includes('DATABASE_URL ausente')),
  );
  assert.ok(
    result.failures.some((message) =>
      message.includes('INTERNAL_API_KEY ausente'),
    ),
  );
});

test('rejects loopback database URLs in production', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    DATABASE_URL: 'postgresql://app:secret@127.0.0.1:5432/app',
  });
  assert.ok(result.failures.some((message) => message.includes('loopback')));
});

test('requires TLS for remote database URLs', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    DATABASE_URL: 'postgresql://app:secret@db.example.com:5432/app',
  });
  assert.ok(
    result.failures.some((message) => message.includes('deve exigir TLS')),
  );
});

test('accepts remote database URLs with a secure TLS mode', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    DATABASE_URL:
      'postgresql://app:secret@db.example.com:5432/app?sslmode=verify-full',
  });
  assert.deepEqual(result, { failures: [], warnings: [] });
});

test('rejects invalid SSL modes', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    DATABASE_URL:
      'postgresql://app:secret@db.example.com:5432/app?sslmode=disable',
  });
  assert.ok(
    result.failures.some((message) => message.includes('deve exigir TLS')),
  );
});

test('rejects a weak internal API key', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    INTERNAL_API_KEY: 'short',
  });
  assert.ok(
    result.failures.some((message) => message.includes('pelo menos 32')),
  );
});

test('requires Stripe secret and webhook secret as a pair', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    STRIPE_SECRET_KEY: 'sk_live_example123',
  });
  assert.ok(
    result.failures.some((message) =>
      message.includes('configurados em conjunto'),
    ),
  );
});

test('rejects test-mode Stripe keys without printing the key', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    STRIPE_SECRET_KEY: 'sk_test_example123',
    STRIPE_WEBHOOK_SECRET: 'whsec_example123',
  });
  assert.ok(
    result.failures.some((message) => message.includes('chave Stripe live')),
  );
  assert.ok(!JSON.stringify(result).includes('sk_test_example123'));
});

test('reports enabled integrations as warnings', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    CHECKOUT_ENABLED: 'true',
  });
  assert.deepEqual(result.failures, []);
  assert.ok(
    result.warnings.some((message) =>
      message.includes('CHECKOUT_ENABLED=true'),
    ),
  );
});

test('rejects malformed feature flags', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    WHATSAPP_OUTBOX_WORKER_ENABLED: 'yes',
  });
  assert.ok(
    result.failures.some((message) =>
      message.includes('deve ser true ou false'),
    ),
  );
});

test('rejects non-production runtime mode', () => {
  const result = validateProductionEnvironment({
    ...validBase,
    NODE_ENV: 'development',
  });
  assert.ok(result.failures.some((message) => message.includes('NODE_ENV')));
});
