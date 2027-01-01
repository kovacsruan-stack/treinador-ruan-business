import { validateEnvironment } from './environment.validation';

describe('validateEnvironment', () => {
  it('accepts a minimal local configuration and preserves its values', () => {
    const config = {
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: '3000',
      DATABASE_URL:
        'postgresql://user:password@localhost:5432/app?schema=public',
      CHECKOUT_ENABLED: 'false',
    };

    expect(validateEnvironment(config)).toBe(config);
  });

  it.each(['0', '-1', '65536', '3.5', 'invalid'])(
    'rejects invalid PORT value %s',
    (PORT) => {
      expect(() => validateEnvironment({ PORT })).toThrow(/PORT/);
    },
  );

  it('rejects non-PostgreSQL database URLs', () => {
    expect(() =>
      validateEnvironment({ DATABASE_URL: 'https://example.com' }),
    ).toThrow(/DATABASE_URL/);
  });

  it('rejects weak configured internal and administrative keys', () => {
    expect(() => validateEnvironment({ INTERNAL_API_KEY: 'short' })).toThrow(
      /INTERNAL_API_KEY/,
    );
    expect(() =>
      validateEnvironment({ CATALOG_ADMIN_API_KEY: 'short' }),
    ).toThrow(/CATALOG_ADMIN_API_KEY/);
  });

  it('allows an unused Stripe API key without a webhook secret while checkout is disabled', () => {
    const config = {
      STRIPE_SECRET_KEY: 'sk_test_1234567890123456',
      CHECKOUT_ENABLED: 'false',
      STRIPE_WEBHOOK_WORKER_ENABLED: 'false',
    };
    expect(validateEnvironment(config)).toBe(config);
  });

  it('requires paired Stripe credentials when checkout or webhook processing is enabled', () => {
    expect(() =>
      validateEnvironment({
        STRIPE_SECRET_KEY: 'sk_test_1234567890123456',
        STRIPE_WEBHOOK_WORKER_ENABLED: 'true',
      }),
    ).toThrow(/configured together/);
    expect(() =>
      validateEnvironment({ STRIPE_WEBHOOK_SECRET: 'whsec_123456' }),
    ).toThrow(/configured together/);
  });

  it('requires complete Stripe configuration and HTTPS return URLs when checkout is enabled', () => {
    expect(() => validateEnvironment({ CHECKOUT_ENABLED: 'true' })).toThrow(
      /Stripe credentials/,
    );

    expect(() =>
      validateEnvironment({
        CHECKOUT_ENABLED: 'true',
        STRIPE_SECRET_KEY: 'sk_test_123456',
        STRIPE_WEBHOOK_SECRET: 'whsec_123456',
        CHECKOUT_SUCCESS_URL: 'http://localhost/success',
        CHECKOUT_CANCEL_URL: 'https://example.com/cancel',
        CHECKOUT_ACCESS_TOKEN_SECRET: 's'.repeat(40),
        WHATSAPP_PUBLIC_NUMBER: '5511999999999',
      }),
    ).toThrow(/CHECKOUT_SUCCESS_URL/);
  });

  it('requires HTTPS return URLs for direct Checkout Sessions even when legacy Payment Link mode is selected', () => {
    expect(() =>
      validateEnvironment({
        CHECKOUT_ENABLED: 'true',
        STRIPE_CHECKOUT_MODE: 'payment_link',
        STRIPE_SECRET_KEY: 'sk_test_123456',
        STRIPE_WEBHOOK_SECRET: 'whsec_123456',
        CHECKOUT_ACCESS_TOKEN_SECRET: 's'.repeat(40),
        WHATSAPP_PUBLIC_NUMBER: '5511999999999',
      }),
    ).toThrow(/CHECKOUT_SUCCESS_URL/);

    const config = {
      CHECKOUT_ENABLED: 'true',
      STRIPE_CHECKOUT_MODE: 'payment_link',
      STRIPE_SECRET_KEY: 'sk_test_123456',
      STRIPE_WEBHOOK_SECRET: 'whsec_123456',
      CHECKOUT_SUCCESS_URL: 'https://example.com/success',
      CHECKOUT_CANCEL_URL: 'https://example.com/cancel',
      CHECKOUT_ACCESS_TOKEN_SECRET: 's'.repeat(40),
      WHATSAPP_PUBLIC_NUMBER: '5511999999999',
    };

    expect(validateEnvironment(config)).toBe(config);
  });

  it('accepts a generated HTTPS hosting URL for the Payment Link triage page', () => {
    const config = {
      CHECKOUT_ENABLED: 'true',
      STRIPE_CHECKOUT_MODE: 'payment_link',
      STRIPE_SECRET_KEY: 'sk_test_123456',
      STRIPE_WEBHOOK_SECRET: 'whsec_123456',
      CHECKOUT_SUCCESS_URL: 'https://example.com/success',
      CHECKOUT_CANCEL_URL: 'https://example.com/cancel',
      CHECKOUT_ACCESS_TOKEN_SECRET: 's'.repeat(40),
      WHATSAPP_PUBLIC_NUMBER: '5511999999999',
      CHECKOUT_PUBLIC_URL: 'https://treinador-ruan.vercel.app',
    };

    expect(validateEnvironment(config)).toBe(config);
  });

  it('rejects a non-HTTPS Payment Link triage URL', () => {
    expect(() =>
      validateEnvironment({
        STRIPE_CHECKOUT_MODE: 'payment_link',
        CHECKOUT_PUBLIC_URL: 'http://localhost:3000',
      }),
    ).toThrow(/CHECKOUT_PUBLIC_URL/);
  });

  it('rejects an unsupported Stripe checkout mode', () => {
    expect(() =>
      validateEnvironment({ STRIPE_CHECKOUT_MODE: 'hosted' }),
    ).toThrow(/STRIPE_CHECKOUT_MODE/);
  });

  it('accepts complete test-mode Stripe configuration with HTTPS return URLs', () => {
    const config = {
      CHECKOUT_ENABLED: 'true',
      STRIPE_SECRET_KEY: 'rk_test_123456',
      STRIPE_WEBHOOK_SECRET: 'whsec_123456',
      CHECKOUT_SUCCESS_URL: 'https://example.com/success',
      CHECKOUT_CANCEL_URL: 'https://example.com/cancel',
      CHECKOUT_ACCESS_TOKEN_SECRET: 's'.repeat(40),
      WHATSAPP_PUBLIC_NUMBER: '5511999999999',
    };

    expect(validateEnvironment(config)).toBe(config);
  });

  it('rejects test-mode Stripe credentials in production', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        APP_ENVIRONMENT: 'production',
        DATABASE_URL: 'postgresql://app:secret@db:5432/app',
        INTERNAL_API_KEY: 'i'.repeat(48),
        STRIPE_SECRET_KEY: 'sk_test_123456',
        STRIPE_WEBHOOK_SECRET: 'whsec_123456',
      }),
    ).toThrow(/live-mode Stripe secret key/);
  });

  it('rejects live-mode Stripe credentials outside production', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'development',
        STRIPE_SECRET_KEY: 'sk_live_123456',
        STRIPE_WEBHOOK_SECRET: 'whsec_123456',
      }),
    ).toThrow(/test-mode Stripe secret key/);
  });

  it('accepts live-mode Stripe credentials in production', () => {
    const config = {
      NODE_ENV: 'production',
      APP_ENVIRONMENT: 'production',
      DATABASE_URL: 'postgresql://app:secret@db:5432/app',
      INTERNAL_API_KEY: 'i'.repeat(48),
      STRIPE_SECRET_KEY: 'rk_live_123456',
      STRIPE_WEBHOOK_SECRET: 'whsec_123456',
    };

    expect(validateEnvironment(config)).toBe(config);
  });

  it('requires both Meta webhook credentials when either is configured', () => {
    expect(() =>
      validateEnvironment({ META_APP_SECRET: 'a'.repeat(24) }),
    ).toThrow(/configured together/);
    expect(() =>
      validateEnvironment({ META_WHATSAPP_VERIFY_TOKEN: 'b'.repeat(24) }),
    ).toThrow(/configured together/);
    expect(
      validateEnvironment({
        META_APP_SECRET: 'a'.repeat(24),
        META_WHATSAPP_VERIFY_TOKEN: 'b'.repeat(24),
      }),
    ).toBeTruthy();
  });

  it('rejects invalid boolean flags and malformed Stripe key formats', () => {
    expect(() => validateEnvironment({ CHECKOUT_ENABLED: 'yes' })).toThrow(
      /CHECKOUT_ENABLED/,
    );
    expect(() =>
      validateEnvironment({ WHATSAPP_INBOUND_WORKER_ENABLED: 'sometimes' }),
    ).toThrow(/WHATSAPP_INBOUND_WORKER_ENABLED/);
    expect(() =>
      validateEnvironment({ WHATSAPP_OUTBOX_WORKER_ENABLED: 'sometimes' }),
    ).toThrow(/WHATSAPP_OUTBOX_WORKER_ENABLED/);
    expect(() =>
      validateEnvironment({ META_LEAD_EVENTS_WORKER_ENABLED: 'sometimes' }),
    ).toThrow(/META_LEAD_EVENTS_WORKER_ENABLED/);
    expect(() =>
      validateEnvironment({
        WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED: 'sometimes',
      }),
    ).toThrow(/WHATSAPP_DELIVERY_STATUS_WORKER_ENABLED/);
    expect(() =>
      validateEnvironment({ STRIPE_WEBHOOK_WORKER_ENABLED: '1' }),
    ).toThrow(/STRIPE_WEBHOOK_WORKER_ENABLED/);
    expect(() =>
      validateEnvironment({ WHATSAPP_OUTBOX_WORKER_INTERVAL_MS: '1000' }),
    ).toThrow(/WHATSAPP_OUTBOX_WORKER_INTERVAL_MS/);
    expect(() =>
      validateEnvironment({
        STRIPE_SECRET_KEY: 'not-a-stripe-key',
        STRIPE_WEBHOOK_SECRET: 'whsec_123456',
      }),
    ).toThrow(/STRIPE_SECRET_KEY/);
  });
});

describe('production environment requirements', () => {
  it('rejects unsupported NODE_ENV values', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV/,
    );
  });

  it('requires database and internal API key in production', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'production' })).toThrow(
      /DATABASE_URL/,
    );
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        APP_ENVIRONMENT: 'production',
        DATABASE_URL: 'postgresql://user:password@db:5432/app',
      }),
    ).toThrow(/INTERNAL_API_KEY/);
  });

  it('rejects incomplete outbound Meta credentials', () => {
    expect(() =>
      validateEnvironment({ META_WHATSAPP_ACCESS_TOKEN: 'token' }),
    ).toThrow(/META_WHATSAPP_ACCESS_TOKEN/);
    expect(() =>
      validateEnvironment({ META_WHATSAPP_PHONE_NUMBER_ID: '123' }),
    ).toThrow(/META_WHATSAPP_ACCESS_TOKEN/);
  });
});

describe('Meta Graph API configuration', () => {
  it('rejects malformed phone number IDs and Graph API versions', () => {
    expect(() =>
      validateEnvironment({
        META_WHATSAPP_ACCESS_TOKEN: 'token',
        META_WHATSAPP_PHONE_NUMBER_ID: 'not-numeric',
      }),
    ).toThrow(/META_WHATSAPP_PHONE_NUMBER_ID/);
    expect(() =>
      validateEnvironment({ META_GRAPH_API_VERSION: 'latest' }),
    ).toThrow(/META_GRAPH_API_VERSION/);
  });
});

it('accepts a minimally complete production configuration', () => {
  const config = {
    NODE_ENV: 'production',
    APP_ENVIRONMENT: 'production',
    DATABASE_URL: 'postgresql://app:secret@db.internal:5432/treinador_ruan',
    INTERNAL_API_KEY: 'i'.repeat(48),
    CHECKOUT_ENABLED: 'false',
  };

  expect(validateEnvironment(config)).toBe(config);
});

describe('trusted reverse proxy configuration', () => {
  it.each(['-1', '6', '1.5', 'true', 'invalid'])(
    'rejects invalid TRUST_PROXY_HOPS value %s',
    (TRUST_PROXY_HOPS) => {
      expect(() => validateEnvironment({ TRUST_PROXY_HOPS })).toThrow(
        /TRUST_PROXY_HOPS/,
      );
    },
  );

  it.each(['0', '1', '2', '5'])(
    'accepts TRUST_PROXY_HOPS value %s',
    (TRUST_PROXY_HOPS) => {
      expect(validateEnvironment({ TRUST_PROXY_HOPS })).toBeTruthy();
    },
  );
});

describe('host configuration', () => {
  it('rejects URLs and malformed hostnames as HOST values', () => {
    expect(() => validateEnvironment({ HOST: 'https://localhost' })).toThrow(
      /HOST/,
    );
    expect(() => validateEnvironment({ HOST: 'bad..hostname' })).toThrow(
      /HOST/,
    );
  });

  it('accepts IPv4, IPv6 and localhost bind addresses', () => {
    expect(validateEnvironment({ HOST: '127.0.0.1' })).toBeTruthy();
    expect(validateEnvironment({ HOST: '::1' })).toBeTruthy();
    expect(validateEnvironment({ HOST: 'localhost' })).toBeTruthy();
  });
});

describe('Meta Ads configuration', () => {
  it('accepts a public Pixel ID without enabling server-side conversions', () => {
    const config = { META_PIXEL_ID: '123456789012345' };
    expect(validateEnvironment(config)).toBe(config);
  });

  it('allows WhatsApp Business Messaging CAPI without a website Pixel', () => {
    const config = {
      META_CAPI_DATASET_ID: '987654321012345',
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: '123456789012345',
      META_CONVERSIONS_API_ACCESS_TOKEN: 'system-user-token',
    };
    expect(validateEnvironment(config)).toBe(config);
  });

  it('requires WABA ID for WhatsApp dataset and HTTPS URL for website Pixel CAPI', () => {
    expect(() =>
      validateEnvironment({
        META_CAPI_DATASET_ID: '987654321012345',
        META_CONVERSIONS_API_ACCESS_TOKEN: 'system-user-token',
      }),
    ).toThrow(/META_WHATSAPP_BUSINESS_ACCOUNT_ID/);

    expect(() =>
      validateEnvironment({
        META_PIXEL_ID: '123456789012345',
        META_CONVERSIONS_API_ACCESS_TOKEN: 'token',
        PUBLIC_SITE_URL: 'http://localhost',
      }),
    ).toThrow(/PUBLIC_SITE_URL/);
  });

  it('rejects malformed Pixel IDs and Conversions API versions', () => {
    expect(() => validateEnvironment({ META_PIXEL_ID: 'pixel-id' })).toThrow(
      /META_PIXEL_ID/,
    );
    expect(() =>
      validateEnvironment({ META_CONVERSIONS_API_VERSION: 'latest' }),
    ).toThrow(/META_CONVERSIONS_API_VERSION/);
  });
});

describe('AI provider privacy configuration', () => {
  it('requires explicit data-sharing approval before enabling free-provider fallback', () => {
    expect(() =>
      validateEnvironment({ AI_FREE_PROVIDER_FALLBACK_ENABLED: 'true' }),
    ).toThrow(/data-sharing approval/);
  });

  it('accepts explicitly approved free-provider fallback configuration', () => {
    const config = {
      AI_FREE_PROVIDER_FALLBACK_ENABLED: 'true',
      AI_FREE_PROVIDER_DATA_SHARING_APPROVED: 'true',
      GEMINI_API_KEY: 'g'.repeat(32),
      GEMINI_MODEL: 'gemini-2.5-flash-lite',
      GROQ_API_KEY: 'r'.repeat(32),
      GROQ_MODEL: 'openai/gpt-oss-20b',
      OPENROUTER_API_KEY: 'o'.repeat(32),
      OPENROUTER_MODEL: 'openrouter/free',
    };
    expect(validateEnvironment(config)).toBe(config);
  });
});

describe('Evolution API configuration', () => {
  const validEvolutionConfig = {
    NODE_ENV: 'development',
    WHATSAPP_PROVIDER: 'evolution',
    EVOLUTION_API_URL: 'http://127.0.0.1:8080',
    EVOLUTION_API_KEY: 'e'.repeat(48),
    EVOLUTION_INSTANCE_NAME: 'Atendente',
    EVOLUTION_WEBHOOK_SECRET: 'w'.repeat(48),
  };

  it('accepts the local Evolution API configuration', () => {
    expect(validateEnvironment(validEvolutionConfig)).toBe(
      validEvolutionConfig,
    );
  });

  it('rejects incomplete Evolution credentials', () => {
    const incomplete: Record<string, string> = {
      ...validEvolutionConfig,
    };
    delete incomplete.EVOLUTION_API_KEY;
    expect(() => validateEnvironment(incomplete)).toThrow(
      /Evolution API requires/,
    );
  });

  it('rejects insecure HTTP Evolution URLs in production', () => {
    expect(() =>
      validateEnvironment({
        ...validEvolutionConfig,
        NODE_ENV: 'production',
        APP_ENVIRONMENT: 'production',
        DATABASE_URL: 'postgresql://app:secret@db.internal:5432/treinador_ruan',
        INTERNAL_API_KEY: 'i'.repeat(48),
        EVOLUTION_API_URL: 'http://127.0.0.1:8080',
      }),
    ).toThrow(/must use HTTPS in production/);
  });

  it('rejects malformed Evolution instance names', () => {
    expect(() =>
      validateEnvironment({
        ...validEvolutionConfig,
        EVOLUTION_INSTANCE_NAME: 'Atendente / Principal',
      }),
    ).toThrow(/EVOLUTION_INSTANCE_NAME/);
  });

  it('rejects unknown WhatsApp providers', () => {
    expect(() => validateEnvironment({ WHATSAPP_PROVIDER: 'unknown' })).toThrow(
      /WHATSAPP_PROVIDER/,
    );
  });
  it('homologação com NODE_ENV=production aceita chave test e recusa live', () => {
    const base = {
      NODE_ENV: 'production',
      APP_ENVIRONMENT: 'homologation',
      DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
      INTERNAL_API_KEY: 'x'.repeat(40),
      STRIPE_WEBHOOK_SECRET: 'whsec_1234567890123456',
    };
    expect(() =>
      validateEnvironment({
        ...base,
        STRIPE_SECRET_KEY: 'sk_test_1234567890123456',
      }),
    ).not.toThrow();
    expect(() =>
      validateEnvironment({
        ...base,
        STRIPE_SECRET_KEY: 'sk_live_1234567890123456',
      }),
    ).toThrow(/test-mode/);
    expect(() =>
      validateEnvironment({
        ...base,
        APP_ENVIRONMENT: undefined,
        STRIPE_SECRET_KEY: 'sk_test_1234567890123456',
      }),
    ).toThrow(/APP_ENVIRONMENT is required/);
  });
});
