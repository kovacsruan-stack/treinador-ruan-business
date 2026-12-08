import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiProviderCircuitBreaker } from './ai-provider-circuit-breaker';
import { validateExternalEndpointUrl } from '../../integrations/domain/url-security.validator';
import { AI_PROVIDER_DEFAULT_MODELS } from '../domain/ai-provider-defaults';

export type AiProviderName = string;
export type AiMessage = { role: 'user' | 'assistant'; content: string };

export interface AiCompletionRequest {
  instructions: string;
  input: AiMessage[];
  maxOutputTokens: number;
  customerId?: string;
  conversationId?: string;
}

export interface AiFunctionToolDefinition {
  type: 'function';
  name: string;
  description: string;
  strict: true;
  parameters: Record<string, unknown>;
}

export type AiFunctionToolExecutor = (
  name: string,
  argumentsJson: string,
) => Promise<unknown>;

export interface AiCompletionResult {
  text: string;
  provider: AiProviderName;
  model: string;
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface DynamicAiProviderRegistration {
  name: string;
  displayName?: string;
  protocol: 'openai-responses' | 'openai-chat-completions';
  apiKey: string;
  endpoint: string;
  model: string;
  availableModels?: string[];
  priority?: number;
  timeoutMs?: number;
  rateLimitRequestsPerMinute?: number;
  tokenLimitPerMinute?: number;
  estimatedInputCostUsdPerMillion?: number;
  estimatedOutputCostUsdPerMillion?: number;
  dailyBudgetUsd?: number;
  enabled?: boolean;
  isPrimary?: boolean;
  supportsTools?: boolean;
  dataSharingApproved?: boolean;
}

export interface AiBudgetPolicy {
  dailyBudgetUsd: number;
  monthlyBudgetUsd: number;
  perCustomerDailyBudgetUsd: number;
  perConversationBudgetUsd: number;
  perConversationTokenLimit: number;
  perProviderDailyBudgetUsd: Record<string, number>;
}

export interface AiFinancialGovernanceSnapshot {
  killSwitch: {
    active: boolean;
    reason: string | null;
    triggeredAt: string | null;
    triggeredBy: 'MANUAL' | 'BUDGET_LIMIT' | null;
  };
  budgets: AiBudgetPolicy;
  usage: {
    dailySpendUsd: number;
    monthlySpendUsd: number;
    dailyBudgetRemainingUsd: number;
    monthlyBudgetRemainingUsd: number;
    totalTokensToday: number;
    byProviderSpendUsd: Record<string, number>;
    byProviderTokens: Record<string, number>;
  };
}

interface OpenAiResponsesPayload {
  status?: string;
  incomplete_details?: { reason?: string } | null;
  output?: Array<{
    type?: string;
    call_id?: string;
    name?: string;
    arguments?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    input_tokens_details?: { cached_tokens?: number };
  };
}

interface ChatCompletionPayload {
  choices?: Array<{
    finish_reason?: string | null;
    message?: {
      content?: string | null;
      tool_calls?: Array<{
        id: string;
        type: 'function';
        function: { name: string; arguments: string };
      }>;
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    prompt_tokens_details?: { cached_tokens?: number };
  };
}

type ProviderConfig = {
  name: string;
  keyName: string;
  modelName: string;
  defaultModel: string;
  endpoint: string;
};

type ProviderErrorDetails = {
  code?: string;
  type?: string;
  message?: string;
  parameter?: string;
  requestId?: string;
  contentType?: string;
  statusText?: string;
};

const PROVIDER_DIAGNOSTIC_VALUE_LIMIT = 300;

function sanitizeProviderDiagnostic(value: unknown): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;

  return String(value)
    .replace(/\bBearer\s+[^\s,;]+/gi, 'Bearer [REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/gi, '[REDACTED_KEY]')
    .replace(/\b(?:sk|gsk)[-_][A-Za-z0-9_-]{8,}\b/gi, '[REDACTED_KEY]')
    .replace(
      /(api[_-]?key|access[_-]?token|authorization)(\s*[:=]\s*)[^\s,;]+/gi,
      '$1$2[REDACTED]',
    )
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, PROVIDER_DIAGNOSTIC_VALUE_LIMIT);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

async function readProviderResponse<T>(
  response: Response,
): Promise<{ payload: T | null; errorPayload: unknown }> {
  // Real Fetch Responses expose text(); the json() branch preserves compatibility
  // with older unit-test doubles while production always reads the body once.
  if (typeof response.text === 'function') {
    const body = await response.text().catch(() => '');
    if (!body) return { payload: null, errorPayload: null };

    try {
      const parsed: unknown = JSON.parse(body);
      return { payload: parsed as T, errorPayload: parsed };
    } catch {
      return { payload: null, errorPayload: null };
    }
  }

  const payload = (await response.json().catch(() => null)) as T | null;
  return { payload, errorPayload: payload };
}

function extractProviderErrorDetails(
  response: Response,
  errorPayload: unknown,
): ProviderErrorDetails {
  const root = asRecord(errorPayload);
  const nestedError = asRecord(root?.error);
  const messageCandidate =
    nestedError?.message ??
    (typeof root?.error === 'string' ? root.error : root?.message);

  let requestId: string | undefined;
  try {
    requestId =
      sanitizeProviderDiagnostic(response.headers?.get('x-request-id')) ??
      sanitizeProviderDiagnostic(response.headers?.get('request-id'));
  } catch {
    requestId = undefined;
  }

  return {
    code: sanitizeProviderDiagnostic(nestedError?.code ?? root?.code),
    type: sanitizeProviderDiagnostic(nestedError?.type ?? root?.type),
    message: sanitizeProviderDiagnostic(messageCandidate),
    parameter: sanitizeProviderDiagnostic(nestedError?.param ?? root?.param),
    requestId,
    contentType: sanitizeProviderDiagnostic(
      response.headers?.get('content-type'),
    ),
    statusText: sanitizeProviderDiagnostic(response.statusText),
  };
}

class AiProviderHttpError extends Error {
  constructor(
    readonly status: number,
    readonly provider: string,
    readonly model: string,
    private readonly details: ProviderErrorDetails,
  ) {
    super(provider + ' request failed with HTTP ' + status + '.');
    this.name = 'AiProviderHttpError';
  }

  toDiagnosticRecord(): Record<string, string | number> {
    return {
      provider: this.provider,
      model: this.model,
      status: this.status,
      ...(this.details.code ? { code: this.details.code } : {}),
      ...(this.details.type ? { type: this.details.type } : {}),
      ...(this.details.parameter ? { parameter: this.details.parameter } : {}),
      ...(this.details.message
        ? { providerMessage: this.details.message }
        : {}),
      ...(this.details.requestId ? { requestId: this.details.requestId } : {}),
      ...(this.details.contentType
        ? { contentType: this.details.contentType }
        : {}),
      ...(this.details.statusText
        ? { statusText: this.details.statusText }
        : {}),
    };
  }

  get retryable(): boolean {
    return (
      this.status === 408 ||
      this.status === 425 ||
      this.status === 429 ||
      this.status >= 500
    );
  }
}

const FREE_PROVIDERS: readonly ProviderConfig[] = [
  {
    name: 'gemini',
    keyName: 'GEMINI_API_KEY',
    modelName: 'GEMINI_MODEL',
    defaultModel: AI_PROVIDER_DEFAULT_MODELS.gemini,
    endpoint:
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  },
  {
    name: 'groq',
    keyName: 'GROQ_API_KEY',
    modelName: 'GROQ_MODEL',
    defaultModel: AI_PROVIDER_DEFAULT_MODELS.groq,
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
  },
  {
    name: 'openrouter',
    keyName: 'OPENROUTER_API_KEY',
    modelName: 'OPENROUTER_MODEL',
    defaultModel: AI_PROVIDER_DEFAULT_MODELS.openrouter,
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
  },
];

export type AiProviderResponseFailure = 'EMPTY' | 'TRUNCATED' | 'OVERSIZED';

/**
 * Raised when a provider answers HTTP 2xx but the content cannot be delivered
 * safely (empty, cut by the token limit or larger than a WhatsApp message).
 * It never carries prompt or completion text, only stable diagnostics.
 */
export class AiProviderResponseError extends Error {
  constructor(
    readonly provider: string,
    readonly model: string,
    readonly reason: AiProviderResponseFailure,
  ) {
    super(provider + ' returned an unusable response (' + reason + ').');
    this.name = 'AiProviderResponseError';
  }

  toDiagnosticRecord(): Record<string, string> {
    return { provider: this.provider, model: this.model, reason: this.reason };
  }
}

const MAX_DELIVERABLE_TEXT_LENGTH = 4096;

function assertDeliverableText(
  provider: string,
  model: string,
  text: string | undefined,
  truncated: boolean,
): string {
  if (truncated)
    throw new AiProviderResponseError(provider, model, 'TRUNCATED');
  if (!text) throw new AiProviderResponseError(provider, model, 'EMPTY');
  if (text.length > MAX_DELIVERABLE_TEXT_LENGTH) {
    throw new AiProviderResponseError(provider, model, 'OVERSIZED');
  }
  return text;
}

function isOpenAiResponseTruncated(
  payload: OpenAiResponsesPayload | null,
): boolean {
  return (
    payload?.status === 'incomplete' &&
    payload.incomplete_details?.reason === 'max_output_tokens'
  );
}

interface ProviderRateWindow {
  minuteBucket: number;
  requests: number;
  tokens: number;
}

@Injectable()
export class AiProviderGateway {
  private readonly logger = new Logger(AiProviderGateway.name);
  private readonly circuitBreaker: AiProviderCircuitBreaker;
  private readonly dynamicProviders = new Map<
    string,
    DynamicAiProviderRegistration
  >();
  private readonly rateWindows = new Map<string, ProviderRateWindow>();
  private readonly providerSpendUsd = new Map<string, number>();
  private readonly providerTokens = new Map<string, number>();
  private readonly customerSpendUsd = new Map<string, number>();
  private readonly conversationSpendUsd = new Map<string, number>();
  private readonly conversationTokens = new Map<string, number>();

  private dailySpendUsd = 0;
  private monthlySpendUsd = 0;
  private totalTokensToday = 0;
  private primaryProviderOverride: string | null = null;
  private maxRetriesPerProvider = 0;
  private retryBaseDelayMs = 150;

  private killSwitchState: AiFinancialGovernanceSnapshot['killSwitch'] = {
    active: false,
    reason: null,
    triggeredAt: null,
    triggeredBy: null,
  };

  private budgetPolicy: AiBudgetPolicy = {
    dailyBudgetUsd: 15,
    monthlyBudgetUsd: 300,
    perCustomerDailyBudgetUsd: 2.5,
    perConversationBudgetUsd: 1.5,
    perConversationTokenLimit: 50_000,
    perProviderDailyBudgetUsd: {
      openai: 15,
      gemini: 5,
      groq: 5,
      openrouter: 5,
    },
  };

  constructor(private readonly config: ConfigService) {
    this.circuitBreaker = new AiProviderCircuitBreaker(
      this.configNumber('AI_PROVIDER_CIRCUIT_FAILURE_THRESHOLD', 3, 1, 10),
      this.configNumber('AI_PROVIDER_CIRCUIT_RESET_MS', 30_000, 1_000, 300_000),
    );
  }

  getProviderReadiness(): {
    primary: {
      provider: 'openai';
      model: string;
      credentialConfigured: boolean;
      enabled: boolean;
      circuit: ReturnType<AiProviderCircuitBreaker['snapshot']>;
    };
    fallbackPolicy: {
      enabled: boolean;
      dataSharingApproved: boolean;
      active: boolean;
    };
    fallbacks: Array<{
      provider: AiProviderName;
      model: string | null;
      credentialConfigured: boolean;
      modelConfigured: boolean;
      enabled: boolean;
      circuit: ReturnType<AiProviderCircuitBreaker['snapshot']>;
    }>;
  } {
    const fallbackEnabled =
      this.config.get<string>('AI_FREE_PROVIDER_FALLBACK_ENABLED') === 'true';
    const dataSharingApproved =
      this.config.get<string>('AI_FREE_PROVIDER_DATA_SHARING_APPROVED') ===
      'true';
    const fallbackActive = fallbackEnabled && dataSharingApproved;

    return {
      primary: {
        provider: 'openai',
        model: this.resolveOpenAiModel(),
        credentialConfigured: this.configured('OPENAI_API_KEY'),
        enabled:
          this.configured('OPENAI_API_KEY') && !this.killSwitchState.active,
        circuit: this.circuitBreaker.snapshot('openai'),
      },
      fallbackPolicy: {
        enabled: fallbackEnabled,
        dataSharingApproved,
        active: fallbackActive,
      },
      fallbacks: FREE_PROVIDERS.map((provider) => {
        const credentialConfigured = this.configured(provider.keyName);
        // modelConfigured reports an explicit *_MODEL override; the effective
        // model falls back to the shared catalog default (never null).
        const modelConfigured = this.configured(provider.modelName);
        const model = this.resolveModel(provider);

        return {
          provider: provider.name,
          model,
          credentialConfigured,
          modelConfigured,
          enabled:
            fallbackActive &&
            credentialConfigured &&
            !this.killSwitchState.active,
          circuit: this.circuitBreaker.snapshot(provider.name),
        };
      }),
    };
  }

  registerDynamicProvider(registration: DynamicAiProviderRegistration): void {
    const normalizedName = registration.name?.trim().toLowerCase();
    if (!normalizedName || !/^[a-z0-9][a-z0-9_-]{1,62}$/.test(normalizedName)) {
      throw new BadRequestException(
        'Identificador de provedor de IA inválido.',
      );
    }
    validateExternalEndpointUrl(registration.endpoint, {
      fieldName: `aiProvider.${normalizedName}.endpoint`,
    });
    if (
      !registration.model ||
      !/^[A-Za-z0-9._:/-]{2,120}$/.test(registration.model)
    ) {
      throw new BadRequestException(
        'Modelo padrão do provedor de IA inválido.',
      );
    }
    if (!registration.apiKey || registration.apiKey.trim().length < 16) {
      throw new BadRequestException(
        'API Key do provedor de IA deve ter pelo menos 16 caracteres.',
      );
    }

    this.dynamicProviders.set(normalizedName, {
      ...registration,
      name: normalizedName,
      enabled: registration.enabled ?? true,
      priority: registration.priority ?? 5,
      timeoutMs: registration.timeoutMs ?? 8_000,
      rateLimitRequestsPerMinute: registration.rateLimitRequestsPerMinute ?? 60,
      tokenLimitPerMinute: registration.tokenLimitPerMinute ?? 120_000,
      estimatedInputCostUsdPerMillion:
        registration.estimatedInputCostUsdPerMillion ?? 0,
      estimatedOutputCostUsdPerMillion:
        registration.estimatedOutputCostUsdPerMillion ?? 0,
      supportsTools: registration.supportsTools ?? true,
    });

    if (registration.isPrimary) {
      this.primaryProviderOverride = normalizedName;
    }
  }

  removeDynamicProvider(name: string): boolean {
    const normalized = name.trim().toLowerCase();
    if (this.primaryProviderOverride === normalized) {
      this.primaryProviderOverride = null;
    }
    return this.dynamicProviders.delete(normalized);
  }

  setPrimaryProvider(name: string): void {
    const normalized = name.trim().toLowerCase();
    this.primaryProviderOverride = normalized === 'openai' ? null : normalized;
  }

  configureRetryPolicy(options: {
    maxRetriesPerProvider?: number;
    retryBaseDelayMs?: number;
  }): void {
    if (options.maxRetriesPerProvider !== undefined) {
      this.maxRetriesPerProvider = Math.max(
        0,
        Math.min(3, Math.trunc(options.maxRetriesPerProvider)),
      );
    }
    if (options.retryBaseDelayMs !== undefined) {
      this.retryBaseDelayMs = Math.max(
        10,
        Math.min(5_000, Math.trunc(options.retryBaseDelayMs)),
      );
    }
  }

  updateBudgetPolicy(policy: Partial<AiBudgetPolicy>): AiBudgetPolicy {
    if (
      policy.dailyBudgetUsd !== undefined &&
      Number.isFinite(policy.dailyBudgetUsd) &&
      policy.dailyBudgetUsd >= 0
    ) {
      this.budgetPolicy.dailyBudgetUsd = policy.dailyBudgetUsd;
    }
    if (
      policy.monthlyBudgetUsd !== undefined &&
      Number.isFinite(policy.monthlyBudgetUsd) &&
      policy.monthlyBudgetUsd >= 0
    ) {
      this.budgetPolicy.monthlyBudgetUsd = policy.monthlyBudgetUsd;
    }
    if (
      policy.perCustomerDailyBudgetUsd !== undefined &&
      Number.isFinite(policy.perCustomerDailyBudgetUsd) &&
      policy.perCustomerDailyBudgetUsd >= 0
    ) {
      this.budgetPolicy.perCustomerDailyBudgetUsd =
        policy.perCustomerDailyBudgetUsd;
    }
    if (
      policy.perConversationBudgetUsd !== undefined &&
      Number.isFinite(policy.perConversationBudgetUsd) &&
      policy.perConversationBudgetUsd >= 0
    ) {
      this.budgetPolicy.perConversationBudgetUsd =
        policy.perConversationBudgetUsd;
    }
    if (
      policy.perConversationTokenLimit !== undefined &&
      Number.isInteger(policy.perConversationTokenLimit) &&
      policy.perConversationTokenLimit >= 100
    ) {
      this.budgetPolicy.perConversationTokenLimit =
        policy.perConversationTokenLimit;
    }
    if (policy.perProviderDailyBudgetUsd) {
      this.budgetPolicy.perProviderDailyBudgetUsd = {
        ...this.budgetPolicy.perProviderDailyBudgetUsd,
        ...policy.perProviderDailyBudgetUsd,
      };
    }
    return { ...this.budgetPolicy };
  }

  setFinancialKillSwitch(
    active: boolean,
    reason?: string,
    triggeredBy: 'MANUAL' | 'BUDGET_LIMIT' = 'MANUAL',
  ): AiFinancialGovernanceSnapshot['killSwitch'] {
    this.killSwitchState = active
      ? {
          active: true,
          reason: reason?.trim() || 'Acionado pelo administrador.',
          triggeredAt: new Date().toISOString(),
          triggeredBy,
        }
      : {
          active: false,
          reason: null,
          triggeredAt: null,
          triggeredBy: null,
        };
    return { ...this.killSwitchState };
  }

  getFinancialGovernanceSnapshot(): AiFinancialGovernanceSnapshot {
    return {
      killSwitch: { ...this.killSwitchState },
      budgets: {
        ...this.budgetPolicy,
        perProviderDailyBudgetUsd: {
          ...this.budgetPolicy.perProviderDailyBudgetUsd,
        },
      },
      usage: {
        dailySpendUsd: Number(this.dailySpendUsd.toFixed(6)),
        monthlySpendUsd: Number(this.monthlySpendUsd.toFixed(6)),
        dailyBudgetRemainingUsd: Number(
          Math.max(
            0,
            this.budgetPolicy.dailyBudgetUsd - this.dailySpendUsd,
          ).toFixed(6),
        ),
        monthlyBudgetRemainingUsd: Number(
          Math.max(
            0,
            this.budgetPolicy.monthlyBudgetUsd - this.monthlySpendUsd,
          ).toFixed(6),
        ),
        totalTokensToday: this.totalTokensToday,
        byProviderSpendUsd: Object.fromEntries(this.providerSpendUsd.entries()),
        byProviderTokens: Object.fromEntries(this.providerTokens.entries()),
      },
    };
  }

  checkProviderHealth(providerName: string): {
    provider: string;
    configured: boolean;
    enabled: boolean;
    healthy: boolean;
    circuit: ReturnType<AiProviderCircuitBreaker['snapshot']>;
    spendTodayUsd: number;
    tokensToday: number;
    budgetLimitUsd: number | null;
    killSwitchActive: boolean;
    reason: string;
  } {
    const normalized = providerName.trim().toLowerCase();
    const circuit = this.circuitBreaker.snapshot(normalized);
    const spendTodayUsd = this.providerSpendUsd.get(normalized) ?? 0;
    const tokensToday = this.providerTokens.get(normalized) ?? 0;
    const budgetLimitUsd =
      this.budgetPolicy.perProviderDailyBudgetUsd[normalized] ?? null;

    let configured = false;
    let enabled = false;

    if (normalized === 'openai') {
      configured = this.configured('OPENAI_API_KEY');
      enabled = configured;
    } else {
      const builtIn = FREE_PROVIDERS.find((p) => p.name === normalized);
      if (builtIn) {
        configured = this.isFreeProviderConfigured(builtIn);
        enabled = configured && this.freeProvidersAllowed();
      } else {
        const dynamic = this.dynamicProviders.get(normalized);
        configured = Boolean(dynamic?.apiKey && dynamic?.model);
        enabled = Boolean(dynamic?.enabled && configured);
      }
    }

    const withinBudget =
      budgetLimitUsd === null || spendTodayUsd < budgetLimitUsd;
    const withinRateLimit = this.isWithinRateLimit(normalized);
    const healthy =
      configured &&
      enabled &&
      !this.killSwitchState.active &&
      circuit.state !== 'OPEN' &&
      withinBudget &&
      withinRateLimit;

    let reason = 'READY';
    if (this.killSwitchState.active) reason = 'FINANCIAL_KILL_SWITCH_ACTIVE';
    else if (!configured) reason = 'MISSING_CREDENTIALS_OR_MODEL';
    else if (!enabled) reason = 'DISABLED_OR_DATA_SHARING_NOT_APPROVED';
    else if (circuit.state === 'OPEN') reason = 'CIRCUIT_BREAKER_OPEN';
    else if (!withinBudget) reason = 'PROVIDER_BUDGET_EXCEEDED';
    else if (!withinRateLimit) reason = 'RATE_LIMIT_EXCEEDED';

    return {
      provider: normalized,
      configured,
      enabled,
      healthy,
      circuit,
      spendTodayUsd,
      tokensToday,
      budgetLimitUsd,
      killSwitchActive: this.killSwitchState.active,
      reason,
    };
  }

  hasAvailableProvider(): boolean {
    if (this.killSwitchState.active) return false;
    if (this.configured('OPENAI_API_KEY')) return true;
    for (const dynamic of this.dynamicProviders.values()) {
      if (
        dynamic.enabled &&
        dynamic.apiKey &&
        (dynamic.isPrimary ||
          this.primaryProviderOverride === dynamic.name ||
          (this.freeProvidersAllowed() &&
            dynamic.dataSharingApproved !== false))
      ) {
        return true;
      }
    }
    return (
      this.freeProvidersAllowed() &&
      FREE_PROVIDERS.some((provider) => this.isFreeProviderConfigured(provider))
    );
  }

  private logProviderFailure(message: string, error: unknown): void {
    if (
      error instanceof AiProviderHttpError ||
      error instanceof AiProviderResponseError
    ) {
      this.logger.warn(message, JSON.stringify(error.toDiagnosticRecord()));
      return;
    }

    // Log only stable error metadata. Never log arbitrary Error.message,
    // request content, headers, or request bodies.
    if (error instanceof Error) {
      const enrichedError = error as Error & {
        code?: unknown;
        cause?: unknown;
      };
      const nestedCause = asRecord(enrichedError.cause);
      const errorCode = enrichedError.code ?? nestedCause?.code;
      const nestedName =
        nestedCause && typeof nestedCause.name === 'string'
          ? nestedCause.name
          : undefined;

      this.logger.warn(
        message,
        JSON.stringify({
          errorName: sanitizeProviderDiagnostic(error.name),
          errorMessage: sanitizeProviderDiagnostic(error.message),
          ...(errorCode !== undefined
            ? { errorCode: sanitizeProviderDiagnostic(errorCode) }
            : {}),
          ...(nestedName
            ? { causeName: sanitizeProviderDiagnostic(nestedName) }
            : {}),
        }),
      );
      return;
    }

    this.logger.warn(message);
  }

  async generate(request: AiCompletionRequest): Promise<AiCompletionResult> {
    this.assertFinancialGovernanceBeforeCall(request);
    const providers = this.buildCandidateRunners(request, null, null);
    if (providers.length === 0) {
      throw new ServiceUnavailableException(
        'Atendimento temporariamente indisponível. Tente novamente.',
      );
    }
    let lastError: unknown;
    const deadline = Date.now() + 25_000;
    for (const provider of providers) {
      if (!this.isWithinProviderBudget(provider.name)) {
        this.logger.warn(
          `AI provider ${provider.name} skipped: provider daily budget reached.`,
        );
        continue;
      }
      if (
        !this.isWithinRateLimit(
          provider.name,
          provider.rateLimitRpm,
          provider.tokenLimitTpm,
        )
      ) {
        this.logger.warn(
          `AI provider ${provider.name} skipped: rate limit reached.`,
        );
        continue;
      }
      if (!this.circuitBreaker.tryAcquire(provider.name)) {
        this.logger.warn('AI provider circuit is open; provider skipped.');
        continue;
      }
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) break;

      let attemptError: unknown = null;
      const maxAttempts = 1 + this.maxRetriesPerProvider;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const attemptRemainingMs = deadline - Date.now();
        if (attemptRemainingMs <= 0) break;
        const startedAt = Date.now();
        try {
          const result = await provider.generate(
            Math.min(provider.timeoutMs, attemptRemainingMs),
          );
          this.circuitBreaker.recordSuccess(
            provider.name,
            Date.now() - startedAt,
          );
          this.recordTelemetryAndCost(
            result,
            request,
            provider.inputRateUsd,
            provider.outputRateUsd,
          );
          return result;
        } catch (error) {
          attemptError = error;
          lastError = error;
          // Unusable 2xx content (empty/truncated) is deterministic for the
          // same request: skip same-provider retries, but allow fallback.
          const retryable =
            !(error instanceof AiProviderResponseError) &&
            (!(error instanceof AiProviderHttpError) || error.retryable);
          if (attempt < maxAttempts && retryable) {
            const backoff =
              this.retryBaseDelayMs * 2 ** (attempt - 1) +
              Math.floor(Math.random() * 40);
            if (Date.now() + backoff < deadline) {
              await new Promise((resolve) => setTimeout(resolve, backoff));
              continue;
            }
          }
          this.circuitBreaker.recordFailure(
            provider.name,
            Date.now() - startedAt,
          );
          this.logProviderFailure(
            'AI provider attempt failed; provider health was updated.',
            error,
          );
          break;
        }
      }
      if (
        attemptError instanceof AiProviderHttpError &&
        !attemptError.retryable
      ) {
        break;
      }
    }
    throw new ServiceUnavailableException(
      'Atendimento temporariamente indisponível. Tente novamente.',
      { cause: lastError },
    );
  }

  async generateWithTools(
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
  ): Promise<AiCompletionResult> {
    if (tools.length === 0) return this.generate(request);
    this.assertFinancialGovernanceBeforeCall(request);
    const providers = this.buildCandidateRunners(request, tools, executeTool);
    if (providers.length === 0) {
      throw new ServiceUnavailableException(
        'Atendimento temporariamente indisponível. Tente novamente.',
      );
    }
    let lastError: unknown;
    const deadline = Date.now() + 25_000;
    for (const provider of providers) {
      if (!this.isWithinProviderBudget(provider.name)) continue;
      if (
        !this.isWithinRateLimit(
          provider.name,
          provider.rateLimitRpm,
          provider.tokenLimitTpm,
        )
      )
        continue;
      if (!this.circuitBreaker.tryAcquire(provider.name)) continue;
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) break;
      const startedAt = Date.now();
      try {
        const result = await provider.generate(remainingMs);
        this.circuitBreaker.recordSuccess(
          provider.name,
          Date.now() - startedAt,
        );
        this.recordTelemetryAndCost(
          result,
          request,
          provider.inputRateUsd,
          provider.outputRateUsd,
        );
        return result;
      } catch (error) {
        lastError = error;
        this.circuitBreaker.recordFailure(
          provider.name,
          Date.now() - startedAt,
        );
        this.logProviderFailure(
          'AI tool-enabled provider attempt failed.',
          error,
        );
        if (error instanceof AiProviderHttpError && !error.retryable) break;
        if (Date.now() >= deadline) break;
      }
    }
    throw new ServiceUnavailableException(
      'Atendimento temporariamente indisponível. Tente novamente.',
      { cause: lastError },
    );
  }

  private buildCandidateRunners(
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[] | null,
    executeTool: AiFunctionToolExecutor | null,
  ): Array<{
    name: AiProviderName;
    priority: number;
    estimatedCostScore: number;
    latencyScore: number;
    timeoutMs: number;
    rateLimitRpm: number;
    tokenLimitTpm: number;
    inputRateUsd: number;
    outputRateUsd: number;
    generate: (timeoutMs: number) => Promise<AiCompletionResult>;
  }> {
    const candidates: Array<{
      name: AiProviderName;
      priority: number;
      estimatedCostScore: number;
      latencyScore: number;
      timeoutMs: number;
      rateLimitRpm: number;
      tokenLimitTpm: number;
      inputRateUsd: number;
      outputRateUsd: number;
      generate: (timeoutMs: number) => Promise<AiCompletionResult>;
    }> = [];

    if (this.configured('OPENAI_API_KEY')) {
      const isPrimary = this.primaryProviderOverride === null;
      const snap = this.circuitBreaker.snapshot('openai');
      candidates.push({
        name: 'openai',
        priority: isPrimary ? 1 : 2,
        estimatedCostScore: 0.6,
        latencyScore: snap.lastLatencyMs ?? 200,
        timeoutMs: 8_000,
        rateLimitRpm: 120,
        tokenLimitTpm: 250_000,
        inputRateUsd: 0.1,
        outputRateUsd: 0.5,
        generate: (timeoutMs) =>
          tools && executeTool
            ? this.generateOpenAiWithTools(
                request,
                tools,
                executeTool,
                timeoutMs,
              )
            : this.generateOpenAi(request, timeoutMs),
      });
    }

    for (const dynamic of this.dynamicProviders.values()) {
      if (!dynamic.enabled || !dynamic.apiKey || !dynamic.model) continue;
      if (tools && dynamic.supportsTools === false) continue;

      const isPrimary =
        dynamic.isPrimary === true ||
        this.primaryProviderOverride === dynamic.name;
      if (!isPrimary) {
        if (
          !this.freeProvidersAllowed() ||
          dynamic.dataSharingApproved === false
        ) {
          continue;
        }
      }

      const snap = this.circuitBreaker.snapshot(dynamic.name);
      const inputRate = dynamic.estimatedInputCostUsdPerMillion ?? 0;
      const outputRate = dynamic.estimatedOutputCostUsdPerMillion ?? 0;

      candidates.push({
        name: dynamic.name,
        priority: isPrimary ? 1 : (dynamic.priority ?? 5),
        estimatedCostScore: inputRate + outputRate,
        latencyScore: snap.lastLatencyMs ?? 250,
        timeoutMs: dynamic.timeoutMs ?? 8_000,
        rateLimitRpm: dynamic.rateLimitRequestsPerMinute ?? 60,
        tokenLimitTpm: dynamic.tokenLimitPerMinute ?? 120_000,
        inputRateUsd: inputRate,
        outputRateUsd: outputRate,
        generate: (timeoutMs) =>
          tools && executeTool
            ? this.generateDynamicCompatibleWithTools(
                dynamic,
                request,
                tools,
                executeTool,
                timeoutMs,
              )
            : this.generateDynamicCompatible(dynamic, request, timeoutMs),
      });
    }

    // Conversation data can leave OpenAI only after both explicit policy flags are true.
    if (this.freeProvidersAllowed()) {
      FREE_PROVIDERS.forEach((provider, idx) => {
        if (this.isFreeProviderConfigured(provider)) {
          const isPrimary = this.primaryProviderOverride === provider.name;
          const snap = this.circuitBreaker.snapshot(provider.name);
          candidates.push({
            name: provider.name,
            priority: isPrimary ? 1 : idx + 2,
            estimatedCostScore: 0,
            latencyScore: snap.lastLatencyMs ?? 300,
            timeoutMs: 8_000,
            rateLimitRpm: 60,
            tokenLimitTpm: 150_000,
            inputRateUsd: 0,
            outputRateUsd: 0,
            generate: (timeoutMs) =>
              tools && executeTool
                ? this.generateCompatibleWithTools(
                    provider,
                    request,
                    tools,
                    executeTool,
                    timeoutMs,
                  )
                : this.generateCompatible(provider, request, timeoutMs),
          });
        }
      });
    }

    return candidates.sort(
      (a, b) =>
        a.priority - b.priority ||
        a.estimatedCostScore - b.estimatedCostScore ||
        a.latencyScore - b.latencyScore,
    );
  }

  private assertFinancialGovernanceBeforeCall(
    request: AiCompletionRequest,
  ): void {
    if (this.killSwitchState.active) {
      throw new ServiceUnavailableException(
        'Atendimento temporariamente indisponível (Kill Switch Financeiro ativo).',
      );
    }

    if (
      this.dailySpendUsd >= this.budgetPolicy.dailyBudgetUsd ||
      this.monthlySpendUsd >= this.budgetPolicy.monthlyBudgetUsd
    ) {
      this.setFinancialKillSwitch(
        true,
        'Orçamento global diário ou mensal de IA atingido.',
        'BUDGET_LIMIT',
      );
      throw new ServiceUnavailableException(
        'Atendimento temporariamente indisponível (orçamento de IA atingido).',
      );
    }

    if (request.customerId) {
      const custSpend = this.customerSpendUsd.get(request.customerId) ?? 0;
      if (custSpend >= this.budgetPolicy.perCustomerDailyBudgetUsd) {
        throw new ServiceUnavailableException(
          'Limite diário de atendimento de IA para este cliente foi atingido.',
        );
      }
    }

    if (request.conversationId) {
      const convSpend =
        this.conversationSpendUsd.get(request.conversationId) ?? 0;
      const convTokens =
        this.conversationTokens.get(request.conversationId) ?? 0;
      if (
        convSpend >= this.budgetPolicy.perConversationBudgetUsd ||
        convTokens >= this.budgetPolicy.perConversationTokenLimit
      ) {
        throw new ServiceUnavailableException(
          'Limite financeiro ou de tokens desta conversa foi atingido.',
        );
      }
    }
  }

  private isWithinProviderBudget(providerName: string): boolean {
    const limit = this.budgetPolicy.perProviderDailyBudgetUsd[providerName];
    if (limit === undefined || limit <= 0) return true;
    const current = this.providerSpendUsd.get(providerName) ?? 0;
    return current < limit;
  }

  private isWithinRateLimit(
    providerName: string,
    maxRpm = 120,
    maxTpm = 250_000,
  ): boolean {
    const currentMinute = Math.floor(Date.now() / 60_000);
    const window = this.rateWindows.get(providerName);
    if (!window || window.minuteBucket !== currentMinute) {
      return true;
    }
    return window.requests < maxRpm && window.tokens < maxTpm;
  }

  private recordTelemetryAndCost(
    result: AiCompletionResult,
    request: AiCompletionRequest,
    inputRateUsdPerMillion: number,
    outputRateUsdPerMillion: number,
  ): void {
    const currentMinute = Math.floor(Date.now() / 60_000);
    const existingWindow = this.rateWindows.get(result.provider);
    const totalCallTokens =
      Math.max(0, result.inputTokens) + Math.max(0, result.outputTokens);

    if (!existingWindow || existingWindow.minuteBucket !== currentMinute) {
      this.rateWindows.set(result.provider, {
        minuteBucket: currentMinute,
        requests: 1,
        tokens: totalCallTokens,
      });
    } else {
      existingWindow.requests += 1;
      existingWindow.tokens += totalCallTokens;
    }

    const costUsd =
      (Math.max(0, result.inputTokens) * inputRateUsdPerMillion +
        Math.max(0, result.outputTokens) * outputRateUsdPerMillion) /
      1_000_000;

    this.dailySpendUsd += costUsd;
    this.monthlySpendUsd += costUsd;
    this.totalTokensToday += totalCallTokens;
    this.providerSpendUsd.set(
      result.provider,
      (this.providerSpendUsd.get(result.provider) ?? 0) + costUsd,
    );
    this.providerTokens.set(
      result.provider,
      (this.providerTokens.get(result.provider) ?? 0) + totalCallTokens,
    );

    if (request.customerId) {
      this.customerSpendUsd.set(
        request.customerId,
        (this.customerSpendUsd.get(request.customerId) ?? 0) + costUsd,
      );
    }
    if (request.conversationId) {
      this.conversationSpendUsd.set(
        request.conversationId,
        (this.conversationSpendUsd.get(request.conversationId) ?? 0) + costUsd,
      );
      this.conversationTokens.set(
        request.conversationId,
        (this.conversationTokens.get(request.conversationId) ?? 0) +
          totalCallTokens,
      );
    }

    if (
      this.dailySpendUsd >= this.budgetPolicy.dailyBudgetUsd ||
      this.monthlySpendUsd >= this.budgetPolicy.monthlyBudgetUsd
    ) {
      this.setFinancialKillSwitch(
        true,
        'Limite de orçamento atingido após contabilização da chamada.',
        'BUDGET_LIMIT',
      );
    }
  }

  private async generateOpenAiWithTools(
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    const model = this.resolveOpenAiModel();
    if (!apiKey) throw new Error('OpenAI is not configured.');
    const startedAt = Date.now();
    const deadline = startedAt + timeoutMs;
    const input: unknown[] = [...request.input];
    let inputTokens = 0;
    let outputTokens = 0;
    let cachedInputTokens = 0;
    let toolCallCount = 0;
    const seenCallIds = new Set<string>();

    for (let round = 0; round < 5; round += 1) {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) throw new Error('AI tool loop deadline exceeded.');
      const roundTimeoutMs = Math.min(8_000, remainingMs);
      const response = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          instructions: request.instructions,
          input,
          tools: tools.map((tool) => ({
            type: 'function',
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters,
            strict: true,
          })),
          tool_choice: 'auto',
          max_output_tokens: request.maxOutputTokens,
          store: false,
        }),
        signal: AbortSignal.timeout(roundTimeoutMs),
      });
      const { payload, errorPayload } =
        await readProviderResponse<OpenAiResponsesPayload>(response);
      if (!response.ok) {
        throw new AiProviderHttpError(
          response.status,
          'openai',
          model,
          extractProviderErrorDetails(response, errorPayload),
        );
      }
      inputTokens += payload?.usage?.input_tokens ?? 0;
      outputTokens += payload?.usage?.output_tokens ?? 0;
      cachedInputTokens +=
        payload?.usage?.input_tokens_details?.cached_tokens ?? 0;
      const calls = (payload?.output ?? []).filter(
        (item) => item.type === 'function_call' && item.call_id && item.name,
      );
      if (calls.length === 0) {
        const rawText = (payload?.output ?? [])
          .flatMap((item) => item.content ?? [])
          .filter(
            (item) =>
              item.type === 'output_text' && typeof item.text === 'string',
          )
          .map((item) => item.text)
          .join('\n')
          .trim();
        const text = assertDeliverableText(
          'openai',
          model,
          rawText,
          isOpenAiResponseTruncated(payload),
        );
        return {
          text,
          provider: 'openai',
          model,
          inputTokens,
          cachedInputTokens,
          outputTokens,
          latencyMs: Date.now() - startedAt,
        };
      }
      for (const call of calls) {
        toolCallCount += 1;
        if (
          toolCallCount > 4 ||
          !call.call_id ||
          !call.name ||
          seenCallIds.has(call.call_id)
        ) {
          throw new Error('AI tool call limit exceeded or duplicate call id.');
        }
        seenCallIds.add(call.call_id);
        input.push({
          type: 'function_call',
          call_id: call.call_id,
          name: call.name,
          arguments: call.arguments ?? '{}',
        });
      }

      for (const call of calls) {
        let output: unknown;
        try {
          output = await executeTool(call.name!, call.arguments ?? '{}');
        } catch {
          output = { ok: false, error: 'tool_execution_failed' };
        }
        input.push({
          type: 'function_call_output',
          call_id: call.call_id!,
          output: JSON.stringify(output).slice(0, 6_000),
        });
      }
    }
    throw new Error('AI tool loop did not produce a final response.');
  }

  private async generateCompatibleWithTools(
    provider: ProviderConfig,
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    const apiKey = this.config.get<string>(provider.keyName);
    const model = this.resolveModel(provider);
    if (!apiKey) throw new Error('Provider is not configured.');
    return this.executeChatCompletionsWithTools(
      {
        name: provider.name,
        apiKey,
        model,
        endpoint: provider.endpoint,
      },
      request,
      tools,
      executeTool,
      timeoutMs,
    );
  }

  private async generateDynamicCompatibleWithTools(
    provider: DynamicAiProviderRegistration,
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    return this.executeChatCompletionsWithTools(
      {
        name: provider.name,
        apiKey: provider.apiKey,
        model: provider.model,
        endpoint: provider.endpoint,
      },
      request,
      tools,
      executeTool,
      timeoutMs,
    );
  }

  private async executeChatCompletionsWithTools(
    provider: { name: string; apiKey: string; model: string; endpoint: string },
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    const startedAt = Date.now();
    const deadline = startedAt + timeoutMs;
    const messages: Array<Record<string, unknown>> = [
      { role: 'system', content: request.instructions },
      ...request.input.map((item) => ({
        role: item.role,
        content: item.content,
      })),
    ];
    let inputTokens = 0;
    let outputTokens = 0;
    let cachedInputTokens = 0;
    let toolCallCount = 0;
    const seenCallIds = new Set<string>();
    const headers: Record<string, string> = {
      Authorization: 'Bearer ' + provider.apiKey,
      'Content-Type': 'application/json',
    };
    if (provider.name === 'openrouter')
      headers['X-Title'] = 'Treinador Ruan Business';

    for (let round = 0; round < 5; round += 1) {
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) throw new Error('AI tool loop deadline exceeded.');
      const roundTimeoutMs = Math.min(8_000, remainingMs);
      const response = await fetch(provider.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: provider.model,
          messages,
          tools: tools.map((tool) => ({
            type: 'function',
            function: {
              name: tool.name,
              description: tool.description,
              parameters: tool.parameters,
              strict: true,
            },
          })),
          tool_choice: 'auto',
          max_tokens: request.maxOutputTokens,
        }),
        signal: AbortSignal.timeout(roundTimeoutMs),
      });
      const { payload, errorPayload } =
        await readProviderResponse<ChatCompletionPayload>(response);
      if (!response.ok) {
        throw new AiProviderHttpError(
          response.status,
          provider.name,
          provider.model,
          extractProviderErrorDetails(response, errorPayload),
        );
      }
      inputTokens += payload?.usage?.prompt_tokens ?? 0;
      outputTokens += payload?.usage?.completion_tokens ?? 0;
      cachedInputTokens +=
        payload?.usage?.prompt_tokens_details?.cached_tokens ?? 0;
      const message = payload?.choices?.[0]?.message;
      const calls = message?.tool_calls ?? [];
      if (calls.length === 0) {
        const text = assertDeliverableText(
          provider.name,
          provider.model,
          message?.content?.trim(),
          payload?.choices?.[0]?.finish_reason === 'length',
        );
        return {
          text,
          provider: provider.name,
          model: provider.model,
          inputTokens,
          cachedInputTokens,
          outputTokens,
          latencyMs: Date.now() - startedAt,
        };
      }
      messages.push({
        role: 'assistant',
        content: message?.content ?? null,
        tool_calls: calls,
      });
      for (const call of calls) {
        toolCallCount += 1;
        if (
          toolCallCount > 4 ||
          !call.id ||
          !call.function?.name ||
          seenCallIds.has(call.id)
        )
          throw new Error('AI tool call limit exceeded or duplicate call id.');
        seenCallIds.add(call.id);
        let output: unknown;
        try {
          output = await executeTool(
            call.function.name,
            call.function.arguments ?? '{}',
          );
        } catch {
          output = { ok: false, error: 'tool_execution_failed' };
        }
        messages.push({
          role: 'tool',
          tool_call_id: call.id,
          content: JSON.stringify(output).slice(0, 6_000),
        });
      }
    }
    throw new Error('AI tool loop did not produce a final response.');
  }

  private async generateOpenAi(
    request: AiCompletionRequest,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    const model = this.resolveOpenAiModel();
    if (!apiKey) throw new Error('OpenAI is not configured.');

    const startedAt = Date.now();
    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        instructions: request.instructions,
        input: request.input,
        max_output_tokens: request.maxOutputTokens,
        store: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const { payload, errorPayload } =
      await readProviderResponse<OpenAiResponsesPayload>(response);
    if (!response.ok) {
      throw new AiProviderHttpError(
        response.status,
        'openai',
        model,
        extractProviderErrorDetails(response, errorPayload),
      );
    }

    const text = payload?.output
      ?.flatMap((item) => item.content ?? [])
      .filter(
        (item) => item.type === 'output_text' && typeof item.text === 'string',
      )
      .map((item) => item.text)
      .join('\n')
      .trim();

    const deliverable = assertDeliverableText(
      'openai',
      model,
      text,
      isOpenAiResponseTruncated(payload),
    );

    return {
      text: deliverable,
      provider: 'openai',
      model,
      inputTokens: payload?.usage?.input_tokens ?? 0,
      cachedInputTokens:
        payload?.usage?.input_tokens_details?.cached_tokens ?? 0,
      outputTokens: payload?.usage?.output_tokens ?? 0,
      latencyMs: Date.now() - startedAt,
    };
  }

  private async generateCompatible(
    provider: ProviderConfig,
    request: AiCompletionRequest,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    const apiKey = this.config.get<string>(provider.keyName);
    const model = this.resolveModel(provider);
    if (!apiKey) throw new Error('Provider is not configured.');

    return this.executeChatCompletions(
      {
        name: provider.name,
        apiKey,
        model,
        endpoint: provider.endpoint,
      },
      request,
      timeoutMs,
    );
  }

  private async generateDynamicCompatible(
    provider: DynamicAiProviderRegistration,
    request: AiCompletionRequest,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    return this.executeChatCompletions(
      {
        name: provider.name,
        apiKey: provider.apiKey,
        model: provider.model,
        endpoint: provider.endpoint,
      },
      request,
      timeoutMs,
    );
  }

  private async executeChatCompletions(
    provider: { name: string; apiKey: string; model: string; endpoint: string },
    request: AiCompletionRequest,
    timeoutMs: number,
  ): Promise<AiCompletionResult> {
    const startedAt = Date.now();
    const headers: Record<string, string> = {
      Authorization: 'Bearer ' + provider.apiKey,
      'Content-Type': 'application/json',
    };
    if (provider.name === 'openrouter') {
      headers['X-Title'] = 'Treinador Ruan Business';
    }

    const response = await fetch(provider.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: provider.model,
        messages: [
          { role: 'system', content: request.instructions },
          ...request.input,
        ],
        max_tokens: request.maxOutputTokens,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const { payload, errorPayload } =
      await readProviderResponse<ChatCompletionPayload>(response);
    if (!response.ok) {
      throw new AiProviderHttpError(
        response.status,
        provider.name,
        provider.model,
        extractProviderErrorDetails(response, errorPayload),
      );
    }

    const text = payload?.choices?.[0]?.message?.content?.trim();
    const deliverable = assertDeliverableText(
      provider.name,
      provider.model,
      text,
      payload?.choices?.[0]?.finish_reason === 'length',
    );

    return {
      text: deliverable,
      provider: provider.name,
      model: provider.model,
      inputTokens: payload?.usage?.prompt_tokens ?? 0,
      cachedInputTokens:
        payload?.usage?.prompt_tokens_details?.cached_tokens ?? 0,
      outputTokens: payload?.usage?.completion_tokens ?? 0,
      latencyMs: Date.now() - startedAt,
    };
  }

  private freeProvidersAllowed(): boolean {
    return (
      this.config.get<string>('AI_FREE_PROVIDER_FALLBACK_ENABLED') === 'true' &&
      this.config.get<string>('AI_FREE_PROVIDER_DATA_SHARING_APPROVED') ===
        'true'
    );
  }

  private isFreeProviderConfigured(provider: ProviderConfig): boolean {
    return this.configured(provider.keyName);
  }

  private resolveModel(provider: ProviderConfig): string {
    return (
      this.config.get<string>(provider.modelName)?.trim() ||
      provider.defaultModel
    );
  }

  private resolveOpenAiModel(): string {
    return (
      this.config.get<string>('OPENAI_MODEL')?.trim() ||
      AI_PROVIDER_DEFAULT_MODELS.openai
    );
  }

  private configNumber(
    key: string,
    fallback: number,
    min: number,
    max: number,
  ): number {
    const raw = this.config.get<string>(key);
    if (raw === undefined || raw.trim() === '') return fallback;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
      this.logger.warn(
        'Invalid AI provider resilience setting; safe default applied.',
      );
      return fallback;
    }
    return parsed;
  }

  private configured(key: string): boolean {
    return Boolean(this.config.get<string>(key)?.trim());
  }
}
