import { isIP } from 'node:net';

export type Environment = Record<string, unknown>;

const OPTIONAL_SECRET_MIN_LENGTH: Readonly<Record<string, number>> = {
  INTERNAL_API_KEY: 32,
  CATALOG_ADMIN_API_KEY: 32,
  META_APP_SECRET: 24,
  META_WHATSAPP_VERIFY_TOKEN: 24,
  CHECKOUT_ACCESS_TOKEN_SECRET: 32,
};

function readString(config: Environment, key: string): string | undefined {
  const value = config[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value !== 'string') {
    throw new Error(
      `Invalid environment configuration: ${key} must be a string.`,
    );
  }
  return value.trim();
}

function requireHttpsUrl(config: Environment, key: string): void {
  const value = readString(config, key);
  if (!value) {
    throw new Error(
      `Invalid environment configuration: ${key} is required when checkout is enabled.`,
    );
  }
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !url.hostname)
      throw new Error('invalid URL');
  } catch {
    throw new Error(
      `Invalid environment configuration: ${key} must be a valid HTTPS URL.`,
    );
  }
}

export function validateEnvironment(config: Environment): Environment {
  const nodeEnv = readString(config, 'NODE_ENV');
  if (
    nodeEnv !== undefined &&
    !['development', 'test', 'production'].includes(nodeEnv)
  ) {
    throw new Error(
      'Invalid environment configuration: NODE_ENV must be development, test or production.',
    );
  }

  const port = readString(config, 'PORT');
  if (port !== undefined) {
    const parsedPort = Number(port);
    if (
      !/^\d+$/.test(port) ||
      !Number.isInteger(parsedPort) ||
      parsedPort < 1 ||
      parsedPort > 65535
    ) {
      throw new Error(
        'Invalid environment configuration: PORT must be an integer between 1 and 65535.',
      );
    }
  }

  const trustProxyHops = readString(config, 'TRUST_PROXY_HOPS');
  if (trustProxyHops !== undefined) {
    const parsedHops = Number(trustProxyHops);
    if (
      !/^\d+$/.test(trustProxyHops) ||
      !Number.isInteger(parsedHops) ||
      parsedHops < 0 ||
      parsedHops > 5
    ) {
      throw new Error(
        'Invalid environment configuration: TRUST_PROXY_HOPS must be an integer between 0 and 5.',
      );
    }
  }

  const host = readString(config, 'HOST');
  if (host !== undefined) {
    const validHostname =
      host.length <= 253 &&
      host
        .split('.')
        .every(
          (label) =>
            label.length >= 1 &&
            label.length <= 63 &&
            /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label),
        );
    if (!isIP(host) && !validHostname) {
      throw new Error(
        'Invalid environment configuration: HOST must be a valid hostname or IP address.',
      );
    }
  }

  const databaseUrl = readString(config, 'DATABASE_URL');
  if (nodeEnv === 'production' && !databaseUrl) {
    throw new Error(
      'Invalid environment configuration: DATABASE_URL is required in production.',
    );
  }
  if (nodeEnv === 'production' && !readString(config, 'INTERNAL_API_KEY')) {
    throw new Error(
      'Invalid environment configuration: INTERNAL_API_KEY is required in production.',
    );
  }
  if (databaseUrl) {
    try {
      const url = new URL(databaseUrl);
      if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname)
        throw new Error('invalid database URL');
    } catch {
      throw new Error(
        'Invalid environment configuration: DATABASE_URL must be a valid PostgreSQL URL.',
      );
    }
  }

  for (const [key, minLength] of Object.entries(OPTIONAL_SECRET_MIN_LENGTH)) {
    const value = readString(config, key);
    if (value !== undefined && value.length < minLength) {
      throw new Error(
        `Invalid environment configuration: ${key} must contain at least ${minLength} characters when configured.`,
      );
    }
  }

  const publicWhatsAppNumber = readString(config, 'WHATSAPP_PUBLIC_NUMBER');
  if (
    publicWhatsAppNumber &&
    !/^\+?[1-9]\d{7,14}$/.test(publicWhatsAppNumber)
  ) {
    throw new Error(
      'Invalid environment configuration: WHATSAPP_PUBLIC_NUMBER must be an international phone number (E.164).',
    );
  }

  const checkoutEnabled = readString(config, 'CHECKOUT_ENABLED') ?? 'false';
  if (!['true', 'false'].includes(checkoutEnabled)) {
    throw new Error(
      'Invalid environment configuration: CHECKOUT_ENABLED must be true or false.',
    );
  }

  const stripeSecretKey = readString(config, 'STRIPE_SECRET_KEY');
  const stripeWebhookSecret = readString(config, 'STRIPE_WEBHOOK_SECRET');
  if (
    (stripeSecretKey && !stripeWebhookSecret) ||
    (!stripeSecretKey && stripeWebhookSecret)
  ) {
    throw new Error(
      'Invalid environment configuration: STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET must be configured together.',
    );
  }
  if (
    stripeSecretKey &&
    !/^(sk|rk)_(test|live)_[A-Za-z0-9]+$/.test(stripeSecretKey)
  ) {
    throw new Error(
      'Invalid environment configuration: STRIPE_SECRET_KEY has an unsupported format.',
    );
  }
  if (
    stripeWebhookSecret &&
    !/^whsec_[A-Za-z0-9]+$/.test(stripeWebhookSecret)
  ) {
    throw new Error(
      'Invalid environment configuration: STRIPE_WEBHOOK_SECRET has an unsupported format.',
    );
  }

  if (checkoutEnabled === 'true') {
    if (!stripeSecretKey || !stripeWebhookSecret) {
      throw new Error(
        'Invalid environment configuration: Stripe credentials are required when checkout is enabled.',
      );
    }
    requireHttpsUrl(config, 'CHECKOUT_SUCCESS_URL');
    requireHttpsUrl(config, 'CHECKOUT_CANCEL_URL');
    if (!readString(config, 'CHECKOUT_ACCESS_TOKEN_SECRET')) {
      throw new Error(
        'Invalid environment configuration: CHECKOUT_ACCESS_TOKEN_SECRET is required when checkout is enabled.',
      );
    }
    if (!publicWhatsAppNumber) {
      throw new Error(
        'Invalid environment configuration: WHATSAPP_PUBLIC_NUMBER is required when checkout is enabled.',
      );
    }
  }

  const metaAccessToken = readString(config, 'META_WHATSAPP_ACCESS_TOKEN');
  const metaPhoneNumberId = readString(config, 'META_WHATSAPP_PHONE_NUMBER_ID');
  if (Boolean(metaAccessToken) !== Boolean(metaPhoneNumberId)) {
    throw new Error(
      'Invalid environment configuration: META_WHATSAPP_ACCESS_TOKEN and META_WHATSAPP_PHONE_NUMBER_ID must be configured together.',
    );
  }
  if (metaPhoneNumberId && !/^\d{5,30}$/.test(metaPhoneNumberId)) {
    throw new Error(
      'Invalid environment configuration: META_WHATSAPP_PHONE_NUMBER_ID has an unsupported format.',
    );
  }
  const metaPixelId = readString(config, 'META_PIXEL_ID');
  const metaConversionsToken = readString(
    config,
    'META_CONVERSIONS_API_ACCESS_TOKEN',
  );
  if (metaPixelId && !/^\d{6,30}$/.test(metaPixelId)) {
    throw new Error(
      'Invalid environment configuration: META_PIXEL_ID must contain only 6 to 30 digits.',
    );
  }
  const metaDatasetId = readString(config, 'META_CAPI_DATASET_ID');
  const metaWabaId = readString(config, 'META_WHATSAPP_BUSINESS_ACCOUNT_ID');
  if (metaWabaId && !/^\d{6,30}$/.test(metaWabaId)) {
    throw new Error(
      'Invalid environment configuration: META_WHATSAPP_BUSINESS_ACCOUNT_ID must contain only 6 to 30 digits.',
    );
  }
  if (metaDatasetId && !/^\d{6,30}$/.test(metaDatasetId)) {
    throw new Error(
      'Invalid environment configuration: META_CAPI_DATASET_ID must contain only 6 to 30 digits.',
    );
  }
  if (metaConversionsToken && metaDatasetId && !metaWabaId) {
    throw new Error(
      'Invalid environment configuration: META_WHATSAPP_BUSINESS_ACCOUNT_ID is required when META_CAPI_DATASET_ID is configured.',
    );
  }
  if (metaConversionsToken && !metaPixelId && !metaDatasetId) {
    throw new Error(
      'Invalid environment configuration: META_PIXEL_ID or META_CAPI_DATASET_ID is required when META_CONVERSIONS_API_ACCESS_TOKEN is configured.',
    );
  }
  if (metaConversionsToken && metaPixelId)
    requireHttpsUrl(config, 'PUBLIC_SITE_URL');
  const conversionsVersion = readString(config, 'META_CONVERSIONS_API_VERSION');
  if (conversionsVersion && !/^v\d+\.\d+$/.test(conversionsVersion)) {
    throw new Error(
      'Invalid environment configuration: META_CONVERSIONS_API_VERSION must use the vNN.N format.',
    );
  }
  const testEventCode = readString(config, 'META_TEST_EVENT_CODE');
  if (testEventCode && testEventCode.length > 64) {
    throw new Error(
      'Invalid environment configuration: META_TEST_EVENT_CODE must be at most 64 characters.',
    );
  }

  const metaGraphVersion = readString(config, 'META_GRAPH_API_VERSION');
  if (metaGraphVersion && !/^v\d+\.\d+$/.test(metaGraphVersion)) {
    throw new Error(
      'Invalid environment configuration: META_GRAPH_API_VERSION must use the vNN.N format.',
    );
  }

  const metaAppSecret = readString(config, 'META_APP_SECRET');
  const metaVerifyToken = readString(config, 'META_WHATSAPP_VERIFY_TOKEN');
  if (Boolean(metaAppSecret) !== Boolean(metaVerifyToken)) {
    throw new Error(
      'Invalid environment configuration: META_APP_SECRET and META_WHATSAPP_VERIFY_TOKEN must be configured together.',
    );
  }

  const openAiKey = readString(config, 'OPENAI_API_KEY');
  if (openAiKey && !/^sk-[A-Za-z0-9_-]{20,}$/.test(openAiKey)) {
    throw new Error(
      'Invalid environment configuration: OPENAI_API_KEY has an unsupported format.',
    );
  }

  const optionalAiKeys = [
    'GEMINI_API_KEY',
    'GROQ_API_KEY',
    'OPENROUTER_API_KEY',
  ] as const;
  for (const key of optionalAiKeys) {
    const value = readString(config, key);
    if (value !== undefined && value.length < 20) {
      throw new Error(
        'Invalid environment configuration: ' +
          key +
          ' must contain at least 20 characters when configured.',
      );
    }
  }

  const aiModelKeys = [
    'GEMINI_MODEL',
    'GROQ_MODEL',
    'OPENROUTER_MODEL',
  ] as const;
  for (const key of aiModelKeys) {
    const value = readString(config, key);
    if (value !== undefined && !/^[A-Za-z0-9._:/-]{2,120}$/.test(value)) {
      throw new Error(
        'Invalid environment configuration: ' +
          key +
          ' has an unsupported format.',
      );
    }
  }

  const freeProviderFallback =
    readString(config, 'AI_FREE_PROVIDER_FALLBACK_ENABLED') ?? 'false';
  const freeProviderDataApproval =
    readString(config, 'AI_FREE_PROVIDER_DATA_SHARING_APPROVED') ?? 'false';
  if (
    !['true', 'false'].includes(freeProviderFallback) ||
    !['true', 'false'].includes(freeProviderDataApproval)
  ) {
    throw new Error(
      'Invalid environment configuration: AI free-provider flags must be true or false.',
    );
  }
  if (freeProviderFallback === 'true' && freeProviderDataApproval !== 'true') {
    throw new Error(
      'Invalid environment configuration: free-provider fallback requires explicit data-sharing approval.',
    );
  }
  const resilienceSettings = [
    { key: 'AI_PROVIDER_CIRCUIT_FAILURE_THRESHOLD', min: 1, max: 10 },
    { key: 'AI_PROVIDER_CIRCUIT_RESET_MS', min: 1_000, max: 300_000 },
  ] as const;
  for (const setting of resilienceSettings) {
    const value = readString(config, setting.key);
    if (value !== undefined) {
      const parsed = Number(value);
      if (
        !Number.isInteger(parsed) ||
        parsed < setting.min ||
        parsed > setting.max
      ) {
        throw new Error(
          'Invalid environment configuration: ' +
            setting.key +
            ' must be an integer between ' +
            setting.min +
            ' and ' +
            setting.max +
            '.',
        );
      }
    }
  }

  const openAiModel = readString(config, 'OPENAI_MODEL');
  if (openAiModel && !/^[A-Za-z0-9._-]{2,80}$/.test(openAiModel)) {
    throw new Error(
      'Invalid environment configuration: OPENAI_MODEL has an unsupported format.',
    );
  }

  return config;
}
