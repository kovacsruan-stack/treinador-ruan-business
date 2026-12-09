import process from 'node:process';

const required = ['NODE_ENV', 'DATABASE_URL', 'INTERNAL_API_KEY'];
const optionalSecrets = [
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'CHECKOUT_ACCESS_TOKEN_SECRET',
  'META_WHATSAPP_ACCESS_TOKEN',
  'META_APP_SECRET',
  'OPENAI_API_KEY',
  'EVOLUTION_API_KEY',
  'EVOLUTION_WEBHOOK_SECRET',
  'CREDENTIALS_MASTER_KEY',
];
const featureFlags = [
  'CHECKOUT_ENABLED',
  'STRIPE_WEBHOOK_WORKER_ENABLED',
  'WHATSAPP_INBOUND_WORKER_ENABLED',
  'WHATSAPP_OUTBOX_WORKER_ENABLED',
  'META_LEAD_EVENTS_WORKER_ENABLED',
  'WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED',
];
const secureSslModes = new Set(['require', 'verify-ca', 'verify-full']);
const present = (env, key) =>
  typeof env[key] === 'string' && env[key].trim().length > 0;

export function validateProductionEnvironment(env) {
  const failures = [];
  const warnings = [];

  for (const key of required) {
    if (!present(env, key)) failures.push(key + ' ausente');
  }

  if (env.NODE_ENV !== 'production') {
    failures.push('NODE_ENV deve ser production no ambiente publicado');
  }

  if (
    present(env, 'INTERNAL_API_KEY') &&
    env.INTERNAL_API_KEY.trim().length < 32
  ) {
    failures.push('INTERNAL_API_KEY deve possuir pelo menos 32 caracteres');
  }

  if (present(env, 'DATABASE_URL')) {
    try {
      const databaseUrl = new URL(env.DATABASE_URL);
      if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol)) {
        failures.push('DATABASE_URL deve usar PostgreSQL');
      }

      const hostname = databaseUrl.hostname.toLowerCase();
      const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(
        hostname,
      );
      const isComposeDatabase = hostname === 'db';

      if (isLoopback) failures.push('DATABASE_URL aponta para loopback');

      // Docker Compose database traffic stays inside the private application network.
      // Remote database endpoints must explicitly require TLS.
      if (!isLoopback && !isComposeDatabase) {
        const sslMode = databaseUrl.searchParams.get('sslmode');
        if (!sslMode || !secureSslModes.has(sslMode.toLowerCase())) {
          failures.push(
            'DATABASE_URL remoto deve exigir TLS via sslmode=require, verify-ca ou verify-full',
          );
        }
      }
    } catch {
      failures.push('DATABASE_URL não é uma URL válida');
    }
  }

  for (const key of featureFlags) {
    const value = env[key] ?? 'false';
    if (!['true', 'false'].includes(value)) {
      failures.push(key + ' deve ser true ou false');
    } else if (value === 'true') {
      warnings.push(key + '=true: exige homologação específica');
    }
  }

  if (
    present(env, 'STRIPE_SECRET_KEY') !== present(env, 'STRIPE_WEBHOOK_SECRET')
  ) {
    failures.push(
      'STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET devem ser configurados em conjunto',
    );
  }

  if (
    present(env, 'STRIPE_SECRET_KEY') &&
    !/^sk_live_[A-Za-z0-9]+$/.test(env.STRIPE_SECRET_KEY)
  ) {
    failures.push('produção exige chave Stripe live (valor omitido do log)');
  }

  for (const key of optionalSecrets) {
    if (present(env, key) && env[key].trim().length < 24) {
      failures.push(key + ' parece curta demais');
    }
  }

  return { failures, warnings };
}

function main() {
  const result = validateProductionEnvironment(process.env);
  for (const warning of result.warnings) console.warn('[AVISO] ' + warning);
  for (const failure of result.failures) console.error('[ERRO] ' + failure);

  if (result.failures.length > 0) {
    console.error(
      'Preflight reprovado: ' +
        result.failures.length +
        ' erro(s), ' +
        result.warnings.length +
        ' aviso(s).',
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    'Preflight básico aprovado: ' +
      result.warnings.length +
      ' aviso(s). Nenhum segredo foi exibido.',
  );
}

if (process.argv[1]?.toLowerCase().endsWith('verify-production-readiness.mjs'))
  main();
