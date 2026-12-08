/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {
  BadRequestException,
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { CredentialCryptoService } from './domain/credential-crypto.service';
import { validateExternalEndpointUrl } from './domain/url-security.validator';
import { IntegrationAdapterRegistry } from './domain/integration-adapter.registry';
import { IntegrationConfigService } from './application/integration-config.service';
import { LgpdGovernanceService } from './application/lgpd-governance.service';
import {
  AdminRbacGuard,
  REQUIRED_ADMIN_ROLE_KEY,
  securityAuthMetrics,
} from '../admin/admin-rbac.guard';

describe('CredentialCryptoService (AES-256-GCM, Masking & Key Rotation)', () => {
  const envValues: Record<string, string | undefined> = {};
  const config = {
    get: jest.fn((key: string) => envValues[key]),
  } as unknown as ConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
    for (const k of Object.keys(envValues)) delete envValues[k];
  });

  it('blocks credential storage fail-closed when no master key is configured', () => {
    const crypto = new CredentialCryptoService(config);
    expect(crypto.isMasterKeyConfigured()).toBe(false);

    expect(() =>
      crypto.encryptSecret('sk-live-super-secret-key-1234567890', {
        tenantId: 'default',
        category: 'AI',
        providerKey: 'openai',
        fieldName: 'apiKey',
      }),
    ).toThrow(ServiceUnavailableException);
  });

  it('encrypts and decrypts secrets with AES-256-GCM and AAD context binding', () => {
    envValues.CREDENTIALS_MASTER_KEY =
      'master-key-v1-with-at-least-32-high-entropy-chars!!';
    const crypto = new CredentialCryptoService(config);

    const plaintext = 'sk-proj-abcdefghijklmnopqrstuvwxyz123456';
    const context = {
      tenantId: 'tenant-alpha',
      category: 'AI',
      providerKey: 'openai',
      fieldName: 'apiKey',
    };

    const envelope = crypto.encryptSecret(plaintext, context);
    expect(envelope.algorithm).toBe('aes-256-gcm');
    expect(envelope.keyVersion).toBe('v1');
    expect(envelope.ciphertext).not.toContain(plaintext);

    const decrypted = crypto.decryptSecret(envelope, context);
    expect(decrypted).toBe(plaintext);

    // Tampering with tenantId in AAD must fail authentication
    expect(() =>
      crypto.decryptSecret(envelope, {
        ...context,
        tenantId: 'tenant-beta',
      }),
    ).toThrow(BadRequestException);
  });

  it('rotates credentials from key version v1 to v2 without losing or exposing secrets', () => {
    envValues.CREDENTIALS_MASTER_KEY_V1 =
      'v1-master-key-with-at-least-32-characters-long-1111';
    envValues.CREDENTIALS_MASTER_KEY_V2 =
      'v2-master-key-with-at-least-32-characters-long-2222';
    envValues.CREDENTIALS_ACTIVE_KEY_VERSION = 'v1';

    const crypto = new CredentialCryptoService(config);
    const context = {
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
    };

    const skEnvelopeV1 = crypto.encryptSecret('sk_test_51abc1234567890xyz', {
      ...context,
      fieldName: 'secretKey',
    });
    const whsecEnvelopeV1 = crypto.encryptSecret(
      'whsec_abcdef1234567890abcdef',
      { ...context, fieldName: 'webhookSecret' },
    );
    expect(skEnvelopeV1.keyVersion).toBe('v1');

    // Switch active key version to v2 and rotate
    envValues.CREDENTIALS_ACTIVE_KEY_VERSION = 'v2';
    const rotated = crypto.rotateSecretsMap(
      {
        secretKey: skEnvelopeV1,
        webhookSecret: whsecEnvelopeV1,
      },
      context,
    );

    expect(rotated.activeKeyVersion).toBe('v2');
    expect(rotated.rotatedFields).toBe(2);
    expect(rotated.previousKeyVersions).toEqual(['v1']);
    expect(rotated.encryptedSecrets.secretKey.keyVersion).toBe('v2');
    expect(rotated.encryptedSecrets.secretKey.iv).not.toBe(skEnvelopeV1.iv);

    expect(
      crypto.decryptSecret(rotated.encryptedSecrets.secretKey, {
        ...context,
        fieldName: 'secretKey',
      }),
    ).toBe('sk_test_51abc1234567890xyz');
  });

  it('masks secrets safely without ever returning the raw value', () => {
    const crypto = new CredentialCryptoService(config);
    expect(crypto.maskSecret('sk-abcdefghijklmnopqrstuvwxyz1234')).toBe(
      'sk-****1234',
    );
    expect(crypto.maskSecret('whsec_1234567890abcdef5678')).toBe(
      'whsec_****5678',
    );
    expect(crypto.maskSecret('short')).toBe('********');
  });
});

describe('UrlSecurityValidator (SSRF & Endpoint Protection)', () => {
  it('accepts valid external HTTPS URLs', () => {
    expect(
      validateExternalEndpointUrl('https://api.openai.com/v1/responses'),
    ).toBe('https://api.openai.com/v1/responses');
    expect(
      validateExternalEndpointUrl(
        'https://openrouter.ai/api/v1/chat/completions',
      ),
    ).toBe('https://openrouter.ai/api/v1/chat/completions');
  });

  it.each([
    'http://api.openai.com/v1/responses',
    'https://user:pass@api.openai.com/v1/responses',
    'https://localhost:3000/api',
    'https://127.0.0.1/admin',
    'https://0.0.0.0/',
    'https://10.0.0.1/internal',
    'https://172.16.0.5/internal',
    'https://172.31.255.1/internal',
    'https://192.168.1.10/router',
    'https://169.254.169.254/latest/meta-data/',
    'https://100.100.100.200/latest/meta-data/',
    'https://metadata.google.internal/computeMetadata/v1/',
    'https://[::1]/admin',
    'https://[fe80::1]/link-local',
    'https://[fd00:ec2::254]/latest/meta-data/',
    'https://[::ffff:169.254.169.254]/latest/meta-data',
    'https://[::ffff:127.0.0.1]/admin',
    'https://redis.internal/keys',
    'https://service.local/api',
    'https://2130706433/',
  ])('blocks insecure or SSRF-vulnerable URL: %s', (maliciousUrl) => {
    expect(() => validateExternalEndpointUrl(maliciousUrl)).toThrow(
      BadRequestException,
    );
  });
});

describe('IntegrationConfigService (Dynamic Config, Tenant Isolation, Concurrency & Rollback)', () => {
  const envValues: Record<string, string | undefined> = {};
  const config = {
    get: jest.fn((key: string) => envValues[key]),
  } as unknown as ConfigService;

  const prisma = {
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    },
  };

  let service: IntegrationConfigService;

  beforeEach(() => {
    jest.clearAllMocks();
    for (const k of Object.keys(envValues)) delete envValues[k];
    envValues.CREDENTIALS_MASTER_KEY =
      'master-key-for-integration-config-tests-32chars!!';
    envValues.OPENAI_API_KEY = 'sk-initial-openai-key-1234567890';
    envValues.OPENAI_MODEL = 'gpt-6-luna';

    const crypto = new CredentialCryptoService(config);
    const registry = new IntegrationAdapterRegistry();
    service = new IntegrationConfigService(
      prisma as never,
      config,
      crypto,
      registry,
    );
  });

  it('distinguishes CONFIGURED from CONNECTED/TESTED and never exposes raw secrets', async () => {
    const openAi = await service.getIntegration('default', 'AI', 'openai');
    expect(openAi.secretMasks.apiKey).toBe('sk-****7890');
    expect(JSON.stringify(openAi)).not.toContain(
      'sk-initial-openai-key-1234567890',
    );
    // Has an API key, but connection test has not been executed yet -> CONFIGURED, not CONNECTED
    expect(openAi.lifecycleStatus).toBe('CONFIGURED');
    expect(openAi.maturity.configured).toBe(true);
    expect(openAi.maturity.tested).toBe(false);
    expect(openAi.maturity.connected).toBe(false);

    // After running connection test, status advances to CONNECTED
    const tested = await service.testIntegration('default', 'AI', 'openai');
    expect(tested.result.passed).toBe(true);
    expect(tested.integration.lifecycleStatus).toBe('CONNECTED');
    expect(tested.integration.maturity.tested).toBe(true);
    expect(tested.integration.maturity.connected).toBe(true);
  });

  it('registers a new OpenAI-compatible AI provider dynamically without code changes', async () => {
    const created = await service.upsertIntegration({
      tenantId: 'default',
      category: 'AI',
      providerKey: 'deepseek',
      displayName: 'DeepSeek V3',
      adapterType: 'openai-chat-completions',
      config: {
        baseUrl: 'https://api.deepseek.com/v1/chat/completions',
        defaultModel: 'deepseek-chat',
        availableModels: ['deepseek-chat', 'deepseek-reasoner'],
      },
      operationalParams: {
        timeoutMs: 10000,
        rateLimitRequestsPerMinute: 90,
        tokenLimitPerMinute: 200000,
        estimatedInputCostUsdPerMillion: 0.14,
        estimatedOutputCostUsdPerMillion: 0.28,
      },
      secrets: {
        apiKey: 'sk-deepseek-secret-key-9988776655',
      },
      isEnabled: true,
      priority: 3,
      testBeforeActivate: true,
    });

    expect(created.providerKey).toBe('deepseek');
    expect(created.secretMasks.apiKey).toBe('sk-****6655');
    expect(created.lifecycleStatus).toBe('CONNECTED');

    // Switch primary provider to deepseek
    const switched = await service.setPrimaryAiProvider('default', 'deepseek');
    expect(switched.isPrimary).toBe(true);
    expect(switched.priority).toBe(1);

    const openAiAfter = await service.getIntegration('default', 'AI', 'openai');
    expect(openAiAfter.isPrimary).toBe(false);
  });

  it('enforces strict isolation between tenants', async () => {
    await service.upsertIntegration({
      tenantId: 'tenant-a',
      category: 'AI',
      providerKey: 'custom-ai',
      displayName: 'Tenant A AI',
      adapterType: 'openai-chat-completions',
      config: {
        baseUrl: 'https://api.tenanta.example.com/v1/chat/completions',
        defaultModel: 'model-a',
      },
      secrets: { apiKey: 'sk-tenanta-secret-key-11112222' },
    });

    const tenantAList = await service.listIntegrations('tenant-a', 'AI');
    const tenantBList = await service.listIntegrations('tenant-b', 'AI');

    expect(tenantAList.some((i) => i.providerKey === 'custom-ai')).toBe(true);
    expect(tenantBList.some((i) => i.providerKey === 'custom-ai')).toBe(false);

    await expect(
      service.getIntegration('tenant-b', 'AI', 'custom-ai'),
    ).rejects.toThrow();
  });

  it('enforces optimistic concurrency control (expectedVersion) and supports rollback', async () => {
    const initial = await service.getIntegration('default', 'AI', 'openai');
    expect(initial.version).toBe(1);

    const v2 = await service.upsertIntegration({
      tenantId: 'default',
      category: 'AI',
      providerKey: 'openai',
      config: {
        ...initial.config,
        defaultModel: 'gpt-4.1',
      },
      expectedVersion: 1,
      changeReason: 'Upgrade model to gpt-4.1',
    });
    expect(v2.version).toBe(2);
    expect(v2.config.defaultModel).toBe('gpt-4.1');

    // Stale expectedVersion=1 must fail with 409 Conflict
    await expect(
      service.upsertIntegration({
        tenantId: 'default',
        category: 'AI',
        providerKey: 'openai',
        config: {
          ...initial.config,
          defaultModel: 'gpt-4.1-mini',
        },
        expectedVersion: 1,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    // Rollback to version 1 restores gpt-6-luna as version 3
    const rolledBack = await service.rollbackToVersion(
      'default',
      'AI',
      'openai',
      1,
    );
    expect(rolledBack.version).toBe(3);
    expect(rolledBack.config.defaultModel).toBe('gpt-6-luna');
  });

  it('requires explicit confirmation to switch Stripe between Sandbox and Production and blocks premature checkout activation', async () => {
    // Switching from sandbox to production without confirmEnvironmentSwitch=true fails
    await expect(
      service.upsertIntegration({
        tenantId: 'default',
        category: 'STRIPE',
        providerKey: 'stripe',
        config: {
          environment: 'production',
          currency: 'BRL',
          checkoutMode: 'payment_link',
        },
        confirmEnvironmentSwitch: false,
      }),
    ).rejects.toThrow(/confirmação explícita/);

    // Enabling checkout before homologation fails
    await expect(
      service.upsertIntegration({
        tenantId: 'default',
        category: 'STRIPE',
        providerKey: 'stripe',
        operationalParams: {
          checkoutEnabled: true,
        },
      }),
    ).rejects.toThrow(
      /permanecer desativado até a conclusão formal da homologação/,
    );

    // With confirmEnvironmentSwitch=true, environment switch succeeds while keeping checkout disabled
    const updated = await service.upsertIntegration({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: {
        environment: 'production',
        currency: 'BRL',
        checkoutMode: 'payment_link',
      },
      confirmEnvironmentSwitch: true,
    });
    expect(updated.config.environment).toBe('production');
    expect(updated.operationalParams.checkoutEnabled).toBe(false);
  });
});

describe('StripePaymentsAdapter.testConnection (Real Auth, Sandbox Isolation & Anti-Replay)', () => {
  const registry = new IntegrationAdapterRegistry();
  const adapter = registry.getAdapter('stripe-payments');

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('returns SKIPPED_NO_CREDENTIAL when no secretKey or webhookSecret is provided', async () => {
    const result = await adapter.testConnection({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: { environment: 'sandbox' },
      decryptedSecrets: {},
      operationalParams: { checkoutEnabled: false },
    });
    expect(result.passed).toBe(false);
    expect(result.status).toBe('SKIPPED_NO_CREDENTIAL');
    expect(result.checks.checkoutGate.ok).toBe(true);
  });

  it('fails when secret key format does not match sandbox environment', async () => {
    const result = await adapter.testConnection({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: { environment: 'sandbox' },
      decryptedSecrets: { secretKey: 'sk_live_1234567890abcdef' },
      operationalParams: { checkoutEnabled: false },
    });
    expect(result.passed).toBe(false);
    expect(result.checks.secretKeyFormat.ok).toBe(false);
    expect(result.checks.secretKeyFormat.detail).toContain(
      'esperado prefixo sk_test_',
    );
  });

  it('authenticates against Stripe API in sandbox when livemode=false and validates webhook signature', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          id: 'acct_1234567890ABC',
          livemode: false,
          charges_enabled: true,
        }),
    } as unknown as Response);

    const result = await adapter.testConnection({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: { environment: 'sandbox' },
      decryptedSecrets: {
        secretKey: 'sk_test_51MockedSandboxKey123456',
        webhookSecret: 'whsec_MockedSecret1234567890',
      },
      operationalParams: { checkoutEnabled: false },
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.stripe.com/v1/account',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Authorization: 'Bearer sk_test_51MockedSandboxKey123456',
        }),
      }),
    );
    expect(result.passed).toBe(true);
    expect(result.status).toBe('PASSED');
    expect(result.checks.accountAuthentication.ok).toBe(true);
    expect(result.checks.accountAuthentication.detail).toContain(
      'acct_...0ABC',
    );
    expect(result.checks.accountAuthentication.detail).toContain(
      'livemode: false',
    );
    expect(result.checks.webhookSecret.ok).toBe(true);
    expect(result.checks.webhookSecret.detail).toContain('HMAC-SHA256');
  });

  it('detects livemode mismatch when configured for sandbox but Stripe returns livemode=true', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          id: 'acct_9999999999XYZ',
          livemode: true,
        }),
    } as unknown as Response);

    const result = await adapter.testConnection({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: { environment: 'sandbox' },
      decryptedSecrets: {
        secretKey: 'sk_test_51MockedSandboxKey123456',
      },
      operationalParams: { checkoutEnabled: false },
    });

    expect(result.passed).toBe(false);
    expect(result.checks.accountAuthentication.ok).toBe(false);
    expect(result.checks.accountAuthentication.detail).toContain(
      'Incompatibilidade detectada',
    );
  });

  it('handles Stripe 401 Unauthorized without leaking secrets', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: () => Promise.resolve({ error: { message: 'Invalid API Key' } }),
    } as unknown as Response);

    const result = await adapter.testConnection({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: { environment: 'sandbox' },
      decryptedSecrets: {
        secretKey: 'sk_test_51InvalidSandboxKey123',
      },
      operationalParams: { checkoutEnabled: false },
    });

    expect(result.passed).toBe(false);
    expect(result.checks.accountAuthentication.ok).toBe(false);
    expect(result.checks.accountAuthentication.detail).toContain('HTTP 401');
    expect(JSON.stringify(result)).not.toContain(
      'sk_test_51InvalidSandboxKey123',
    );
  });

  it('handles network or AbortSignal timeout cleanly', async () => {
    const timeoutError = new Error('The operation was aborted');
    timeoutError.name = 'AbortError';
    jest.spyOn(global, 'fetch').mockRejectedValueOnce(timeoutError);

    const result = await adapter.testConnection({
      tenantId: 'default',
      category: 'STRIPE',
      providerKey: 'stripe',
      config: { environment: 'sandbox' },
      decryptedSecrets: {
        secretKey: 'sk_test_51TimeoutKey123',
      },
      operationalParams: { checkoutEnabled: false },
    });

    expect(result.passed).toBe(false);
    expect(result.checks.accountAuthentication.ok).toBe(false);
    expect(result.checks.accountAuthentication.detail).toContain('Timeout');
  });
});

describe('AdminRbacGuard (Role-Based Access Control)', () => {
  const reflector = new Reflector();
  const guard = new AdminRbacGuard(reflector);

  function createMockContext(
    method: string,
    roleHeader?: string,
    requiredRole?: string,
  ): ExecutionContext {
    const handler = () => undefined;
    const cls = class {};
    if (requiredRole) {
      Reflect.defineMetadata(REQUIRED_ADMIN_ROLE_KEY, requiredRole, handler);
    }
    return {
      getHandler: () => handler,
      getClass: () => cls,
      switchToHttp: () => ({
        getRequest: () => ({
          method,
          header: (name: string) =>
            name.toLowerCase() === 'x-admin-role' ? roleHeader : undefined,
        }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(() => {
    securityAuthMetrics.reset();
  });

  it('allows VIEWER on read-only endpoints and blocks VIEWER on ADMIN endpoints', () => {
    expect(
      guard.canActivate(createMockContext('GET', 'VIEWER', 'VIEWER')),
    ).toBe(true);
    expect(() =>
      guard.canActivate(createMockContext('POST', 'VIEWER', 'ADMIN')),
    ).toThrow(ForbiddenException);
    expect(securityAuthMetrics.countRecentFailures()).toBe(1);
  });

  it('blocks unknown roles and records authentication/authorization failure metrics', () => {
    expect(() =>
      guard.canActivate(createMockContext('GET', 'HACKER_ROLE')),
    ).toThrow(ForbiddenException);
    expect(securityAuthMetrics.countRecentFailures()).toBe(1);
  });
});

describe('LgpdGovernanceService (Consent, External Sharing, Export, Anonymization & Retention)', () => {
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'AI_FREE_PROVIDER_FALLBACK_ENABLED') return 'false';
      if (key === 'AI_FREE_PROVIDER_DATA_SHARING_APPROVED') return 'false';
      return undefined;
    }),
  } as unknown as ConfigService;

  const tx = {
    customer: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    whatsAppConversation: {
      update: jest.fn().mockResolvedValue({}),
    },
    whatsAppConversationMessage: {
      updateMany: jest.fn().mockResolvedValue({ count: 3 }),
    },
    whatsAppOutbox: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lead: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
    },
    leadFollowUp: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    leadConsentEvent: {
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-lgpd' }),
    },
  };

  const prisma = {
    customer: {
      findFirst: jest.fn(),
    },
    lead: {
      findMany: jest.fn(),
    },
    apiRateLimitBucket: {
      count: jest.fn().mockResolvedValue(4),
      deleteMany: jest.fn().mockResolvedValue({ count: 4 }),
    },
    webhookEvent: {
      count: jest.fn().mockResolvedValue(2),
      deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    auditLog: {
      create: jest.fn().mockResolvedValue({ id: 'audit-lgpd' }),
    },
    $transaction: jest.fn(async (cb: (client: typeof tx) => Promise<unknown>) =>
      cb(tx),
    ),
  };

  let lgpd: LgpdGovernanceService;

  beforeEach(() => {
    jest.clearAllMocks();
    lgpd = new LgpdGovernanceService(prisma as never, config);
  });

  it('blocks external sharing when health/injury data is present or consent is absent', () => {
    expect(
      lgpd.evaluateExternalSharing({
        target: 'openai_primary',
        containsHealthOrInjuryData: true,
      }).allowed,
    ).toBe(false);

    expect(
      lgpd.evaluateExternalSharing({
        target: 'meta_capi',
        hasMarketingOrAdConsent: false,
      }).allowed,
    ).toBe(false);

    expect(
      lgpd.evaluateExternalSharing({
        target: 'ai_fallback_provider',
        fallbackEnabled: true,
        dataSharingApproved: false,
      }).allowed,
    ).toBe(false);

    expect(
      lgpd.evaluateExternalSharing({
        target: 'ai_fallback_provider',
        fallbackEnabled: true,
        dataSharingApproved: true,
        containsHealthOrInjuryData: false,
        hasOptOut: false,
      }).allowed,
    ).toBe(true);
  });

  it('exports subject data package and audits the portability request', async () => {
    prisma.customer.findFirst.mockResolvedValue({
      id: 'cust-1',
      name: 'Titular Teste',
      email: 'titular@example.com',
      phoneE164: '+5511988887777',
      consentEvents: [],
      orders: [{ id: 'ord-1', status: 'PAID', currency: 'BRL', total: 27.9 }],
      protocolAccesses: [],
    });
    prisma.lead.findMany.mockResolvedValue([]);

    const exported = await lgpd.exportSubjectData({ customerId: 'cust-1' });
    expect(exported.subjectReferenceHash).toEqual(expect.any(String));
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'LGPD_SUBJECT_DATA_EXPORTED',
        }),
      }),
    );
  });

  it('anonymizes customer PII while preserving fiscal orders and closing active conversations', async () => {
    tx.customer.findUnique.mockResolvedValue({
      id: 'cust-1',
      phoneE164: '+5511988887777',
      _count: { orders: 1 },
      whatsappConversation: { id: 'conv-1' },
    });

    const result = await lgpd.anonymizeOrDeleteSubject({
      customerId: 'cust-1',
      reason: 'Solicitação de exclusão LGPD pelo titular',
    });

    expect(result.actionExecuted).toBe('ANONYMIZED');
    expect(result.preservedFiscalOrders).toBe(1);
    expect(tx.customer.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'TITULAR ANONIMIZADO LGPD',
          email: null,
        }),
      }),
    );
    expect(tx.whatsAppConversationMessage.updateMany).toHaveBeenCalled();
    expect(tx.whatsAppOutbox.updateMany).toHaveBeenCalled();
  });
});
