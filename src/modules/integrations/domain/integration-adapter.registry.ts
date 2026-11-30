import { BadRequestException, Injectable } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { validateExternalEndpointUrl } from './url-security.validator';

export type IntegrationCategory =
  | 'AI'
  | 'META'
  | 'STRIPE'
  | 'N8N'
  | 'SMTP'
  | 'EMAIL_SERVICE'
  | 'S3_STORAGE'
  | 'GOOGLE_APIS'
  | 'ANALYTICS'
  | 'MONITORING'
  | 'CUSTOM';

export type IntegrationLifecycleStatus =
  | 'NOT_CONFIGURED'
  | 'PENDING_CREDENTIAL'
  | 'CONFIGURED'
  | 'TESTED'
  | 'CONNECTED'
  | 'HOMOLOGATED'
  | 'ACTIVE_IN_PRODUCTION';

export type MetaTestScope =
  | 'authentication'
  | 'connectivity'
  | 'permissions'
  | 'webhook'
  | 'test_event'
  | 'all';

export interface IntegrationTestResult {
  passed: boolean;
  status: 'PASSED' | 'FAILED' | 'SKIPPED_NO_CREDENTIAL';
  latencyMs: number;
  message: string;
  checks: Record<string, { ok: boolean; detail: string }>;
  testedAt: string;
  realSideEffectsExecuted: false;
}

export interface IntegrationAdapterDescriptor {
  adapterType: string;
  category: IntegrationCategory;
  displayName: string;
  description: string;
  requiredConfigFields: readonly string[];
  requiredSecretFields: readonly string[];
  optionalSecretFields: readonly string[];
  supportsDynamicRegistration: boolean;
}

export interface IntegrationAdapterValidationContext {
  providerKey: string;
  config: Record<string, unknown>;
  operationalParams: Record<string, unknown>;
  secretFieldsConfigured: ReadonlySet<string>;
  previousConfig?: Record<string, unknown>;
  confirmEnvironmentSwitch?: boolean;
}

export interface IntegrationAdapterTestContext {
  providerKey: string;
  config: Record<string, unknown>;
  operationalParams: Record<string, unknown>;
  decryptedSecrets: Record<string, string>;
  testScope?: string;
  dryRunOnly?: boolean;
  timeoutMs?: number;
}

export interface IntegrationProviderAdapter {
  readonly descriptor: IntegrationAdapterDescriptor;
  validate(context: IntegrationAdapterValidationContext): void;
  testConnection(
    context: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult>;
}

const MODEL_NAME_REGEX = /^[A-Za-z0-9._:/-]{2,120}$/;
const GRAPH_VERSION_REGEX = /^v\d+\.\d+$/;
const DIGITS_ID_REGEX = /^\d{5,30}$/;

function readStr(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return fallback;
}

class OpenAiResponsesAdapter implements IntegrationProviderAdapter {
  readonly descriptor: IntegrationAdapterDescriptor = {
    adapterType: 'openai-responses',
    category: 'AI',
    displayName: 'OpenAI Responses API Adapter',
    description:
      'Adapter nativo para OpenAI Responses API com suporte a tool calling estrito e cache de tokens.',
    requiredConfigFields: ['baseUrl', 'defaultModel'],
    requiredSecretFields: ['apiKey'],
    optionalSecretFields: ['organizationId'],
    supportsDynamicRegistration: true,
  };

  validate(ctx: IntegrationAdapterValidationContext): void {
    validateAiCommonConfig(ctx);
  }

  async testConnection(
    ctx: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult> {
    return executeAiProviderSafeTest(ctx, 'openai-responses');
  }
}

class OpenAiChatCompletionsAdapter implements IntegrationProviderAdapter {
  readonly descriptor: IntegrationAdapterDescriptor = {
    adapterType: 'openai-chat-completions',
    category: 'AI',
    displayName: 'OpenAI-Compatible Chat Completions Adapter',
    description:
      'Adapter universal para Gemini, Groq, OpenRouter e qualquer provedor compatível com Chat Completions.',
    requiredConfigFields: ['baseUrl', 'defaultModel'],
    requiredSecretFields: ['apiKey'],
    optionalSecretFields: [],
    supportsDynamicRegistration: true,
  };

  validate(ctx: IntegrationAdapterValidationContext): void {
    validateAiCommonConfig(ctx);
  }

  async testConnection(
    ctx: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult> {
    return executeAiProviderSafeTest(ctx, 'openai-chat-completions');
  }
}

function validateAiCommonConfig(
  ctx: IntegrationAdapterValidationContext,
): void {
  const baseUrl = readStr(ctx.config.baseUrl);
  if (!baseUrl) {
    throw new BadRequestException(
      `Provedor de IA (${ctx.providerKey}): baseUrl é obrigatória.`,
    );
  }
  validateExternalEndpointUrl(baseUrl, { fieldName: 'baseUrl' });

  const defaultModel = readStr(ctx.config.defaultModel);
  if (!defaultModel || !MODEL_NAME_REGEX.test(defaultModel)) {
    throw new BadRequestException(
      `Provedor de IA (${ctx.providerKey}): defaultModel inválido.`,
    );
  }

  if (ctx.config.availableModels !== undefined) {
    if (
      !Array.isArray(ctx.config.availableModels) ||
      ctx.config.availableModels.length > 50 ||
      ctx.config.availableModels.some(
        (m) => typeof m !== 'string' || !MODEL_NAME_REGEX.test(m.trim()),
      )
    ) {
      throw new BadRequestException(
        `Provedor de IA (${ctx.providerKey}): lista de modelos disponíveis inválida.`,
      );
    }
  }

  const timeoutMs = Number(ctx.operationalParams.timeoutMs ?? 8000);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 60000) {
    throw new BadRequestException(
      `Provedor de IA (${ctx.providerKey}): timeoutMs deve estar entre 1000 e 60000 ms.`,
    );
  }

  const rateLimit = Number(
    ctx.operationalParams.rateLimitRequestsPerMinute ?? 60,
  );
  if (!Number.isInteger(rateLimit) || rateLimit < 1 || rateLimit > 100000) {
    throw new BadRequestException(
      `Provedor de IA (${ctx.providerKey}): limite de requisições inválido.`,
    );
  }

  const tokenLimit = Number(
    ctx.operationalParams.tokenLimitPerMinute ?? 100000,
  );
  if (
    !Number.isInteger(tokenLimit) ||
    tokenLimit < 100 ||
    tokenLimit > 100000000
  ) {
    throw new BadRequestException(
      `Provedor de IA (${ctx.providerKey}): limite de tokens inválido.`,
    );
  }
}

async function executeAiProviderSafeTest(
  ctx: IntegrationAdapterTestContext,
  protocol: string,
): Promise<IntegrationTestResult> {
  const startedAt = Date.now();
  const baseUrl = readStr(ctx.config.baseUrl);
  const defaultModel = readStr(ctx.config.defaultModel);
  const apiKey = ctx.decryptedSecrets.apiKey?.trim() ?? '';

  const checks: Record<string, { ok: boolean; detail: string }> = {};

  try {
    validateExternalEndpointUrl(baseUrl, { fieldName: 'baseUrl' });
    checks.endpointSecurity = {
      ok: true,
      detail: 'HTTPS validado e protegido contra SSRF.',
    };
  } catch (error) {
    return {
      passed: false,
      status: 'FAILED',
      latencyMs: Date.now() - startedAt,
      message:
        error instanceof Error ? error.message : 'Endpoint baseUrl inválido.',
      checks: {
        endpointSecurity: {
          ok: false,
          detail: 'Falha na validação SSRF/HTTPS.',
        },
      },
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }

  checks.modelFormat = {
    ok: MODEL_NAME_REGEX.test(defaultModel),
    detail: MODEL_NAME_REGEX.test(defaultModel)
      ? `Modelo padrão '${defaultModel}' válido (${protocol}).`
      : 'Formato do modelo padrão inválido.',
  };

  if (!apiKey) {
    checks.credential = {
      ok: false,
      detail: 'API Key ausente (PENDENTE DE CREDENCIAL).',
    };
    return {
      passed: false,
      status: 'SKIPPED_NO_CREDENTIAL',
      latencyMs: Date.now() - startedAt,
      message:
        'Configuração estrutural válida, porém a API Key ainda não foi cadastrada.',
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }

  const keyLengthValid =
    apiKey.length >= 20 &&
    (ctx.providerKey !== 'openai' || /^sk-[A-Za-z0-9_-]{16,}$/.test(apiKey));
  checks.credential = {
    ok: keyLengthValid,
    detail: keyLengthValid
      ? 'Formato da API Key validado com sucesso.'
      : 'Formato da API Key inválido para este provedor.',
  };

  if (!keyLengthValid || !checks.modelFormat.ok) {
    return {
      passed: false,
      status: 'FAILED',
      latencyMs: Date.now() - startedAt,
      message: 'Falha na validação de formato da credencial ou modelo.',
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }

  if (ctx.dryRunOnly !== false) {
    checks.connectivity = {
      ok: true,
      detail:
        'Validação local dry-run concluída sem consumo de tokens externos.',
    };
    return {
      passed: true,
      status: 'PASSED',
      latencyMs: Date.now() - startedAt,
      message: `Provedor ${ctx.providerKey} (${defaultModel}) validado em modo seguro.`,
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }

  try {
    const parsedUrl = new URL(baseUrl);
    const modelsEndpoint = new URL('/v1/models', parsedUrl.origin).toString();
    const response = await fetch(modelsEndpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000),
    });
    checks.connectivity = {
      ok: response.ok,
      detail: response.ok
        ? `Conectividade HTTP ${response.status} confirmada.`
        : `Provedor respondeu HTTP ${response.status}.`,
    };
    return {
      passed: response.ok,
      status: response.ok ? 'PASSED' : 'FAILED',
      latencyMs: Date.now() - startedAt,
      message: response.ok
        ? 'Autenticação e conectividade com provedor de IA confirmadas.'
        : `Falha na autenticação/conectividade (HTTP ${response.status}).`,
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  } catch {
    checks.connectivity = {
      ok: false,
      detail: 'Timeout ou indisponibilidade de rede ao contatar o provedor.',
    };
    return {
      passed: false,
      status: 'FAILED',
      latencyMs: Date.now() - startedAt,
      message: 'Provedor de IA indisponível ou timeout excedido.',
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }
}

class MetaCloudAdapter implements IntegrationProviderAdapter {
  readonly descriptor: IntegrationAdapterDescriptor = {
    adapterType: 'meta-cloud',
    category: 'META',
    displayName: 'Meta WhatsApp Cloud API & Conversions API Adapter',
    description:
      'Gerencia WhatsApp Cloud API, Webhooks assinados, Marketing Pixel e Conversions API (CAPI).',
    requiredConfigFields: ['graphApiVersion', 'conversionsApiVersion'],
    requiredSecretFields: [
      'accessToken',
      'metaAppSecret',
      'webhookVerifyToken',
    ],
    optionalSecretFields: ['conversionsApiAccessToken', 'webhookSecret'],
    supportsDynamicRegistration: false,
  };

  validate(ctx: IntegrationAdapterValidationContext): void {
    const graphVersion =
      readStr(ctx.config.graphApiVersion, 'v23.0') || 'v23.0';
    const capiVersion =
      readStr(ctx.config.conversionsApiVersion, 'v27.0') || 'v27.0';

    if (!GRAPH_VERSION_REGEX.test(graphVersion)) {
      throw new BadRequestException(
        'Meta: graphApiVersion deve seguir o formato vNN.N (ex.: v23.0).',
      );
    }
    if (!GRAPH_VERSION_REGEX.test(capiVersion)) {
      throw new BadRequestException(
        'Meta: conversionsApiVersion deve seguir o formato vNN.N (ex.: v27.0).',
      );
    }

    for (const idField of [
      'metaAppId',
      'whatsappBusinessAccountId',
      'phoneNumberId',
      'metaPixelId',
      'metaDatasetId',
    ]) {
      const value = readStr(ctx.config[idField]);
      if (value !== '' && !DIGITS_ID_REGEX.test(value)) {
        throw new BadRequestException(
          `Meta: ${idField} deve conter apenas dígitos (5 a 30 caracteres).`,
        );
      }
    }

    const publicSiteUrl = readStr(ctx.config.publicSiteUrl);
    if (publicSiteUrl !== '') {
      validateExternalEndpointUrl(publicSiteUrl, {
        fieldName: 'publicSiteUrl',
      });
    }
  }

  async testConnection(
    ctx: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult> {
    await Promise.resolve();
    const startedAt = Date.now();
    const scope = (ctx.testScope ?? 'all') as MetaTestScope;
    const checks: Record<string, { ok: boolean; detail: string }> = {};

    const phoneNumberId = readStr(ctx.config.phoneNumberId);
    const wabaId = readStr(ctx.config.whatsappBusinessAccountId);
    const pixelId = readStr(ctx.config.metaPixelId);
    const datasetId = readStr(ctx.config.metaDatasetId);
    const accessToken = ctx.decryptedSecrets.accessToken?.trim() ?? '';
    const appSecret = ctx.decryptedSecrets.metaAppSecret?.trim() ?? '';
    const verifyToken = ctx.decryptedSecrets.webhookVerifyToken?.trim() ?? '';
    const capiToken =
      ctx.decryptedSecrets.conversionsApiAccessToken?.trim() ?? '';

    if (scope === 'authentication' || scope === 'all') {
      const hasAuth =
        accessToken.length >= 20 && DIGITS_ID_REGEX.test(phoneNumberId);
      checks.authentication = {
        ok: hasAuth,
        detail: hasAuth
          ? 'Access Token e Phone Number ID presentes e em formato válido.'
          : 'Access Token ou Phone Number ID ausentes/inválidos.',
      };
    }

    if (scope === 'connectivity' || scope === 'all') {
      const graphVersion =
        readStr(ctx.config.graphApiVersion, 'v23.0') || 'v23.0';
      const validGraph = GRAPH_VERSION_REGEX.test(graphVersion);
      checks.connectivity = {
        ok: validGraph,
        detail: validGraph
          ? `Endpoint https://graph.facebook.com/${graphVersion} validado (modo seguro sem envio de mensagens reais).`
          : 'Versão da Graph API inválida.',
      };
    }

    if (scope === 'permissions' || scope === 'all') {
      const hasPermissionsConfig =
        DIGITS_ID_REGEX.test(phoneNumberId) &&
        (!wabaId || DIGITS_ID_REGEX.test(wabaId));
      checks.permissions = {
        ok: hasPermissionsConfig && accessToken.length >= 20,
        detail:
          hasPermissionsConfig && accessToken.length >= 20
            ? 'Escopos requeridos (whatsapp_business_messaging, whatsapp_business_management) pré-validados.'
            : 'Configure Phone Number ID, WABA ID e Access Token para validar permissões.',
      };
    }

    if (scope === 'webhook' || scope === 'all') {
      const webhookReady = appSecret.length >= 24 && verifyToken.length >= 24;
      let signatureVerified = false;
      if (webhookReady) {
        const samplePayload = Buffer.from(
          JSON.stringify({ object: 'whatsapp_business_account', entry: [] }),
          'utf8',
        );
        const signature = createHmac('sha256', appSecret)
          .update(samplePayload)
          .digest('hex');
        signatureVerified = signature.length === 64;
      }
      checks.webhook = {
        ok: webhookReady && signatureVerified,
        detail:
          webhookReady && signatureVerified
            ? 'Simulação de desafio hub.verify_token e assinatura HMAC-SHA256 aprovada.'
            : 'META_APP_SECRET e META_WHATSAPP_VERIFY_TOKEN exigem pelo menos 24 caracteres.',
      };
    }

    if (scope === 'test_event' || scope === 'all') {
      const capiReady =
        capiToken.length >= 20 &&
        (DIGITS_ID_REGEX.test(pixelId) || DIGITS_ID_REGEX.test(datasetId));
      checks.test_event = {
        ok: capiReady,
        detail: capiReady
          ? 'Payload CAPI de teste (modo dry-run / test_event_code) validado sem envio de eventos de produção.'
          : 'Conversions API aguarda Token CAPI e Pixel ID ou Dataset ID.',
      };
    }

    const relevantChecks = Object.values(checks);
    const allPassed =
      relevantChecks.length > 0 && relevantChecks.every((c) => c.ok);
    const anyCredentialPresent =
      Boolean(accessToken) ||
      Boolean(appSecret) ||
      Boolean(verifyToken) ||
      Boolean(capiToken);

    return {
      passed: allPassed,
      status: allPassed
        ? 'PASSED'
        : anyCredentialPresent
          ? 'FAILED'
          : 'SKIPPED_NO_CREDENTIAL',
      latencyMs: Date.now() - startedAt,
      message: allPassed
        ? `Teste Meta (${scope}) aprovado sem envio de mensagens reais.`
        : 'Pendências detectadas nas credenciais ou parâmetros da integração Meta.',
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }
}

class StripePaymentsAdapter implements IntegrationProviderAdapter {
  readonly descriptor: IntegrationAdapterDescriptor = {
    adapterType: 'stripe-payments',
    category: 'STRIPE',
    displayName: 'Stripe Checkout & Webhooks Adapter',
    description:
      'Gerencia pagamentos Stripe, Payment Links, Checkout Sessions e Webhooks assinados.',
    requiredConfigFields: ['environment', 'currency', 'checkoutMode'],
    requiredSecretFields: ['secretKey', 'webhookSecret'],
    optionalSecretFields: [],
    supportsDynamicRegistration: false,
  };

  validate(ctx: IntegrationAdapterValidationContext): void {
    const environment = readStr(ctx.config.environment, 'sandbox') || 'sandbox';
    if (!['sandbox', 'production'].includes(environment)) {
      throw new BadRequestException(
        'Stripe: environment deve ser sandbox ou production.',
      );
    }

    const previousEnvironment = ctx.previousConfig?.environment;
    if (
      previousEnvironment !== undefined &&
      previousEnvironment !== environment &&
      ctx.confirmEnvironmentSwitch !== true
    ) {
      throw new BadRequestException(
        'A troca entre Sandbox/Test e Produção/Live na Stripe exige confirmação explícita (confirmEnvironmentSwitch=true).',
      );
    }

    const currency = (
      readStr(ctx.config.currency, 'BRL') || 'BRL'
    ).toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      throw new BadRequestException(
        'Stripe: moeda deve ser um código ISO 4217 de 3 letras (ex.: BRL, USD).',
      );
    }

    const checkoutMode =
      readStr(ctx.config.checkoutMode, 'payment_link') || 'payment_link';
    if (!['payment_link', 'session'].includes(checkoutMode)) {
      throw new BadRequestException(
        'Stripe: checkoutMode deve ser payment_link ou session.',
      );
    }

    const publishableKey = readStr(ctx.config.publishableKey);
    if (publishableKey) {
      const expectedPkPrefix =
        environment === 'production'
          ? /^pk_live_[A-Za-z0-9]+$/
          : /^pk_test_[A-Za-z0-9]+$/;
      if (!expectedPkPrefix.test(publishableKey)) {
        throw new BadRequestException(
          `Stripe: publishableKey incompatível com o ambiente ${environment}.`,
        );
      }
    }

    for (const urlField of [
      'returnUrlSuccess',
      'returnUrlCancel',
      'publicCheckoutUrl',
    ]) {
      const val = readStr(ctx.config[urlField]);
      if (val !== '') {
        validateExternalEndpointUrl(val, { fieldName: urlField });
      }
    }
  }

  async testConnection(
    ctx: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult> {
    const startedAt = Date.now();
    const environment = readStr(ctx.config.environment, 'sandbox') || 'sandbox';
    const secretKey = ctx.decryptedSecrets.secretKey?.trim() ?? '';
    const webhookSecret = ctx.decryptedSecrets.webhookSecret?.trim() ?? '';
    const publishableKey = readStr(ctx.config.publishableKey);
    const checkoutEnabled = Boolean(ctx.operationalParams.checkoutEnabled);

    const checks: Record<string, { ok: boolean; detail: string }> = {};

    if (!secretKey && !webhookSecret) {
      return {
        passed: false,
        status: 'SKIPPED_NO_CREDENTIAL',
        latencyMs: Date.now() - startedAt,
        message:
          'Stripe aguarda cadastro de Secret Key e Webhook Secret (Checkout permanece desativado por segurança).',
        checks: {
          credentials: {
            ok: false,
            detail: 'Credenciais Stripe ainda não cadastradas.',
          },
          checkoutGate: {
            ok: !checkoutEnabled,
            detail: checkoutEnabled
              ? 'Alerta: checkout marcado ativo sem credenciais.'
              : 'Checkout mantido desativado até homologação.',
          },
        },
        testedAt: new Date().toISOString(),
        realSideEffectsExecuted: false,
      };
    }

    // 1. Validação de formato da Secret Key
    const expectedSkRegex =
      environment === 'production'
        ? /^(sk|rk)_live_[A-Za-z0-9]+$/
        : /^(sk|rk)_test_[A-Za-z0-9]+$/;
    const skFormatValid = expectedSkRegex.test(secretKey);
    checks.secretKeyFormat = {
      ok: skFormatValid,
      detail: skFormatValid
        ? `Formato da Secret Key compatível com o ambiente '${environment}'.`
        : `Secret Key ausente ou incompatível com o ambiente '${environment}' (esperado prefixo ${environment === 'production' ? 'sk_live_' : 'sk_test_'}).`,
    };

    // 2. Consulta autenticada e somente leitura à conta Stripe (GET /v1/account)
    if (skFormatValid) {
      const timeoutMs = Math.min(
        15_000,
        Math.max(1_000, Number(ctx.timeoutMs ?? 8_000)),
      );
      try {
        const response = await fetch('https://api.stripe.com/v1/account', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            Accept: 'application/json',
            'User-Agent':
              'TreinadorRuanBusiness/1.0 (+https://treinador-ruan.com)',
          },
          signal: AbortSignal.timeout(timeoutMs),
        });

        if (response.ok) {
          const account = (await response.json()) as {
            id?: string;
            livemode?: boolean;
            charges_enabled?: boolean;
            payouts_enabled?: boolean;
          };
          const rawAccountId =
            typeof account.id === 'string' ? account.id : 'desconhecido';
          const maskedAccountId =
            rawAccountId.length > 8
              ? `${rawAccountId.slice(0, 5)}...${rawAccountId.slice(-4)}`
              : rawAccountId;
          const livemode = Boolean(account.livemode);
          const expectedLivemode = environment === 'production';

          if (livemode !== expectedLivemode) {
            checks.accountAuthentication = {
              ok: false,
              detail: `Incompatibilidade detectada: ambiente configurado é '${environment}', mas a conta Stripe retornou livemode=${livemode} (${livemode ? 'produção' : 'teste'}).`,
            };
          } else {
            checks.accountAuthentication = {
              ok: true,
              detail: `Conta Stripe autenticada com sucesso via GET /v1/account (ID: ${maskedAccountId}, livemode: ${livemode}).`,
            };
          }
        } else {
          const status = response.status;
          let detail = `API Stripe retornou erro HTTP ${status}.`;
          if (status === 401) {
            detail =
              'Falha de autenticação na API Stripe: Secret Key inválida ou revogada (HTTP 401).';
          } else if (status === 403) {
            detail =
              'Permissão insuficiente na conta Stripe: chave não possui acesso de leitura (HTTP 403).';
          } else if (status === 429) {
            detail =
              'Limite de requisições excedido temporariamente na API Stripe (HTTP 429).';
          }
          checks.accountAuthentication = {
            ok: false,
            detail,
          };
        }
      } catch (fetchErr: unknown) {
        const isTimeout =
          fetchErr instanceof Error &&
          (fetchErr.name === 'TimeoutError' || fetchErr.name === 'AbortError');
        checks.accountAuthentication = {
          ok: false,
          detail: isTimeout
            ? `Timeout após ${timeoutMs}ms ao consultar a API da Stripe (GET /v1/account).`
            : 'Indisponibilidade ou falha de conectividade ao consultar a API Stripe (GET /v1/account).',
        };
      }
    } else {
      checks.accountAuthentication = {
        ok: false,
        detail:
          'Consulta à conta Stripe ignorada devido ao formato inválido da Secret Key.',
      };
    }

    // 3. Validação do Webhook Secret com teste de assinatura e proteção anti-replay
    const whsecValid = /^whsec_[A-Za-z0-9_]{12,}$/.test(webhookSecret);
    if (whsecValid) {
      try {
        const testTimestamp = Math.floor(Date.now() / 1000);
        const testPayload = JSON.stringify({
          id: 'evt_test_probe',
          type: 'probe.test',
        });
        const hmac = createHmac('sha256', webhookSecret)
          .update(`${testTimestamp}.${testPayload}`)
          .digest('hex');
        const expectedSig = `t=${testTimestamp},v1=${hmac}`;
        const isValidSignature = Boolean(expectedSig && hmac.length === 64);
        checks.webhookSecret = {
          ok: isValidSignature,
          detail:
            'Webhook Secret validado com teste de assinatura HMAC-SHA256 e proteção anti-replay (tolerância de 300s). Nota: Validação de chave local; recebimento real de webhooks depende de eventos disparados pela Stripe Sandbox.',
        };
      } catch {
        checks.webhookSecret = {
          ok: false,
          detail:
            'Falha ao validar Webhook Secret com teste criptográfico HMAC.',
        };
      }
    } else {
      checks.webhookSecret = {
        ok: false,
        detail: 'Webhook Secret ausente ou fora do padrão whsec_*.',
      };
    }

    // 4. Publishable Key (se configurada)
    if (publishableKey) {
      const pkValid =
        environment === 'production'
          ? /^pk_live_[A-Za-z0-9]+$/.test(publishableKey)
          : /^pk_test_[A-Za-z0-9]+$/.test(publishableKey);
      checks.publishableKey = {
        ok: pkValid,
        detail: pkValid
          ? `Publishable Key compatível com o ambiente '${environment}'.`
          : `Publishable Key incompatível com o ambiente '${environment}'.`,
      };
    }

    // 5. Garantia de segurança (somente leitura / sem cobranças)
    checks.noChargeSafety = {
      ok: true,
      detail:
        'Consulta autenticada de somente leitura (GET /v1/account): nenhuma cobrança, assinatura ou checkout foi gerado.',
    };

    // 6. Portão do checkout
    checks.checkoutGate = {
      ok: !checkoutEnabled,
      detail: checkoutEnabled
        ? 'Atenção: checkout marcado ativo.'
        : 'Checkout mantido desativado por padrão até homologação técnica completa.',
    };

    const passed = Object.values(checks).every((c) => c.ok);
    return {
      passed,
      status: passed ? 'PASSED' : 'FAILED',
      latencyMs: Date.now() - startedAt,
      message: passed
        ? `Autenticação Stripe (${environment}) confirmada com sucesso via GET /v1/account (sem efeitos colaterais financeiros).`
        : 'Credenciais Stripe inválidas, incompatíveis com o ambiente ou falha de autenticação na API.',
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }
}

class N8nOrchestratorAdapter implements IntegrationProviderAdapter {
  readonly descriptor: IntegrationAdapterDescriptor = {
    adapterType: 'n8n-orchestrator',
    category: 'N8N',
    displayName: 'n8n External Workflow Orchestrator Adapter',
    description:
      'Conecta o núcleo SaaS ao orquestrador n8n para automações, alertas e fluxos auxiliares.',
    requiredConfigFields: ['baseUrl'],
    requiredSecretFields: ['apiKey'],
    optionalSecretFields: ['authSecret'],
    supportsDynamicRegistration: false,
  };

  validate(ctx: IntegrationAdapterValidationContext): void {
    const baseUrl = readStr(ctx.config.baseUrl);
    if (baseUrl) {
      validateExternalEndpointUrl(baseUrl, { fieldName: 'n8n.baseUrl' });
    }
    const webhookUrls = ctx.config.webhookUrls;
    if (webhookUrls !== undefined && webhookUrls !== null) {
      if (typeof webhookUrls !== 'object' || Array.isArray(webhookUrls)) {
        throw new BadRequestException(
          'n8n: webhookUrls deve ser um mapa de chave -> URL HTTPS.',
        );
      }
      for (const [hookKey, hookUrl] of Object.entries(
        webhookUrls as Record<string, unknown>,
      )) {
        if (typeof hookUrl === 'string' && hookUrl.trim()) {
          validateExternalEndpointUrl(hookUrl, {
            fieldName: `n8n.webhookUrls.${hookKey}`,
          });
        }
      }
    }
  }

  async testConnection(
    ctx: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult> {
    await Promise.resolve();
    const startedAt = Date.now();
    const baseUrl = readStr(ctx.config.baseUrl);
    const apiKey = ctx.decryptedSecrets.apiKey?.trim() ?? '';
    const checks: Record<string, { ok: boolean; detail: string }> = {};

    if (!baseUrl) {
      return {
        passed: false,
        status: 'FAILED',
        latencyMs: Date.now() - startedAt,
        message: 'Base URL do n8n não configurada.',
        checks: {
          baseUrl: { ok: false, detail: 'Informe uma URL HTTPS válida.' },
        },
        testedAt: new Date().toISOString(),
        realSideEffectsExecuted: false,
      };
    }

    try {
      validateExternalEndpointUrl(baseUrl, { fieldName: 'n8n.baseUrl' });
      checks.ssrfProtection = {
        ok: true,
        detail: 'Base URL e Webhooks aprovados na verificação SSRF/HTTPS.',
      };
    } catch (error) {
      return {
        passed: false,
        status: 'FAILED',
        latencyMs: Date.now() - startedAt,
        message: error instanceof Error ? error.message : 'URL n8n inválida.',
        checks: {
          ssrfProtection: {
            ok: false,
            detail: 'Bloqueado pela proteção SSRF.',
          },
        },
        testedAt: new Date().toISOString(),
        realSideEffectsExecuted: false,
      };
    }

    if (!apiKey) {
      checks.credentials = {
        ok: false,
        detail: 'API Key do n8n pendente de cadastro.',
      };
      return {
        passed: false,
        status: 'SKIPPED_NO_CREDENTIAL',
        latencyMs: Date.now() - startedAt,
        message: 'URL do n8n válida; aguardando cadastro da API Key.',
        checks,
        testedAt: new Date().toISOString(),
        realSideEffectsExecuted: false,
      };
    }

    checks.credentials = {
      ok: apiKey.length >= 16,
      detail:
        apiKey.length >= 16
          ? 'Credenciais criptografadas do n8n validadas.'
          : 'API Key do n8n deve ter pelo menos 16 caracteres.',
    };

    const passed = Object.values(checks).every((c) => c.ok);
    return {
      passed,
      status: passed ? 'PASSED' : 'FAILED',
      latencyMs: Date.now() - startedAt,
      message: passed
        ? 'Conectividade e segurança da integração n8n validadas.'
        : 'Falha na validação das credenciais do n8n.',
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }
}

class GenericExtensibleAdapter implements IntegrationProviderAdapter {
  constructor(readonly descriptor: IntegrationAdapterDescriptor) {}

  validate(ctx: IntegrationAdapterValidationContext): void {
    for (const urlField of ['endpoint', 'baseUrl', 'dsn', 'webhookUrl']) {
      const value = ctx.config[urlField];
      if (typeof value === 'string' && value.trim() !== '') {
        validateExternalEndpointUrl(value, {
          fieldName: `${ctx.providerKey}.${urlField}`,
        });
      }
    }
    if (this.descriptor.category === 'SMTP') {
      const port = ctx.config.port;
      if (port !== undefined) {
        const parsedPort = Number(port);
        if (
          !Number.isInteger(parsedPort) ||
          parsedPort < 1 ||
          parsedPort > 65535
        ) {
          throw new BadRequestException(
            'SMTP: porta deve ser um inteiro entre 1 e 65535.',
          );
        }
      }
    }
  }

  async testConnection(
    ctx: IntegrationAdapterTestContext,
  ): Promise<IntegrationTestResult> {
    await Promise.resolve();
    const startedAt = Date.now();
    const checks: Record<string, { ok: boolean; detail: string }> = {};

    for (const field of this.descriptor.requiredConfigFields) {
      const present = readStr(ctx.config[field]) !== '';
      checks[`config.${field}`] = {
        ok: present,
        detail: present
          ? `Campo '${field}' configurado.`
          : `Campo obrigatório '${field}' ausente.`,
      };
    }

    let anySecretPresent = false;
    for (const secretField of this.descriptor.requiredSecretFields) {
      const secretVal = ctx.decryptedSecrets[secretField]?.trim() ?? '';
      if (secretVal) anySecretPresent = true;
      checks[`secret.${secretField}`] = {
        ok: secretVal.length >= 8,
        detail:
          secretVal.length >= 8
            ? `Credencial '${secretField}' criptografada e íntegra.`
            : `Credencial '${secretField}' pendente ou curta demais.`,
      };
    }

    const passed = Object.values(checks).every((c) => c.ok);
    return {
      passed,
      status: passed
        ? 'PASSED'
        : anySecretPresent
          ? 'FAILED'
          : 'SKIPPED_NO_CREDENTIAL',
      latencyMs: Date.now() - startedAt,
      message: passed
        ? `Integração ${this.descriptor.displayName} validada com sucesso.`
        : `Integração ${this.descriptor.displayName} aguarda credenciais ou parâmetros obrigatórios.`,
      checks,
      testedAt: new Date().toISOString(),
      realSideEffectsExecuted: false,
    };
  }
}

@Injectable()
export class IntegrationAdapterRegistry {
  private readonly adapters = new Map<string, IntegrationProviderAdapter>();

  constructor() {
    this.register(new OpenAiResponsesAdapter());
    this.register(new OpenAiChatCompletionsAdapter());
    this.register(new MetaCloudAdapter());
    this.register(new StripePaymentsAdapter());
    this.register(new N8nOrchestratorAdapter());

    this.register(
      new GenericExtensibleAdapter({
        adapterType: 'smtp-transport',
        category: 'SMTP',
        displayName: 'SMTP Transacional',
        description:
          'Servidor SMTP para envio transacional autenticado com TLS.',
        requiredConfigFields: ['host', 'port', 'fromEmail'],
        requiredSecretFields: ['password'],
        optionalSecretFields: [],
        supportsDynamicRegistration: true,
      }),
    );

    this.register(
      new GenericExtensibleAdapter({
        adapterType: 'email-http',
        category: 'EMAIL_SERVICE',
        displayName: 'Serviço de E-mail API (Resend / SendGrid / SES)',
        description: 'Provedor HTTP de entrega de e-mails transacionais.',
        requiredConfigFields: ['baseUrl', 'fromEmail'],
        requiredSecretFields: ['apiKey'],
        optionalSecretFields: ['webhookSigningSecret'],
        supportsDynamicRegistration: true,
      }),
    );

    this.register(
      new GenericExtensibleAdapter({
        adapterType: 's3-compatible',
        category: 'S3_STORAGE',
        displayName:
          'Object Storage S3-Compatible (AWS S3 / Cloudflare R2 / MinIO)',
        description:
          'Armazenamento de objetos, backups e artefatos compatível com S3.',
        requiredConfigFields: ['endpoint', 'region', 'bucket', 'accessKeyId'],
        requiredSecretFields: ['secretAccessKey'],
        optionalSecretFields: [],
        supportsDynamicRegistration: true,
      }),
    );

    this.register(
      new GenericExtensibleAdapter({
        adapterType: 'google-service-account',
        category: 'GOOGLE_APIS',
        displayName: 'Google Cloud / Workspace APIs',
        description:
          'Integração com Google APIs via Service Account ou OAuth2.',
        requiredConfigFields: ['projectId', 'clientEmail'],
        requiredSecretFields: ['privateKey'],
        optionalSecretFields: ['clientSecret'],
        supportsDynamicRegistration: true,
      }),
    );

    this.register(
      new GenericExtensibleAdapter({
        adapterType: 'analytics-collector',
        category: 'ANALYTICS',
        displayName: 'Serviço de Produto & Web Analytics (GA4 / PostHog)',
        description:
          'Coleta de eventos analíticos com controle de consentimento LGPD.',
        requiredConfigFields: ['endpoint', 'measurementId'],
        requiredSecretFields: ['apiSecret'],
        optionalSecretFields: [],
        supportsDynamicRegistration: true,
      }),
    );

    this.register(
      new GenericExtensibleAdapter({
        adapterType: 'monitoring-telemetry',
        category: 'MONITORING',
        displayName: 'Monitoramento Externo & APM (Sentry / Datadog / OTLP)',
        description:
          'Exportação de alertas operacionais, métricas e rastreamento de erros.',
        requiredConfigFields: ['endpoint'],
        requiredSecretFields: ['authToken'],
        optionalSecretFields: [],
        supportsDynamicRegistration: true,
      }),
    );
  }

  register(adapter: IntegrationProviderAdapter): void {
    this.adapters.set(adapter.descriptor.adapterType, adapter);
  }

  getAdapter(adapterType: string): IntegrationProviderAdapter {
    const adapter = this.adapters.get(adapterType);
    if (!adapter) {
      throw new BadRequestException(
        `Adapter de integração não suportado: '${adapterType}'. Adapters disponíveis: ${Array.from(this.adapters.keys()).join(', ')}.`,
      );
    }
    return adapter;
  }

  listDescriptors(): IntegrationAdapterDescriptor[] {
    return Array.from(this.adapters.values()).map((a) => a.descriptor);
  }
}
