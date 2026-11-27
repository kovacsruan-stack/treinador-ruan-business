import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiProviderCircuitBreaker } from './ai-provider-circuit-breaker';

export type AiProviderName = 'openai' | 'gemini' | 'groq' | 'openrouter';
export type AiMessage = { role: 'user' | 'assistant'; content: string };

export interface AiCompletionRequest {
  instructions: string;
  input: AiMessage[];
  maxOutputTokens: number;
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

interface OpenAiResponsesPayload {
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
  name: Exclude<AiProviderName, 'openai'>;
  keyName: string;
  modelName: string;
  endpoint: string;
};

class AiProviderHttpError extends Error {
  constructor(
    readonly status: number,
    provider: string,
  ) {
    super(provider + ' request failed.');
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
    endpoint:
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  },
  {
    name: 'groq',
    keyName: 'GROQ_API_KEY',
    modelName: 'GROQ_MODEL',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
  },
  {
    name: 'openrouter',
    keyName: 'OPENROUTER_API_KEY',
    modelName: 'OPENROUTER_MODEL',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
  },
];

@Injectable()
export class AiProviderGateway {
  private readonly logger = new Logger(AiProviderGateway.name);
  private readonly circuitBreaker: AiProviderCircuitBreaker;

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
        model: this.config.get<string>('OPENAI_MODEL') ?? 'gpt-6-luna',
        credentialConfigured: this.configured('OPENAI_API_KEY'),
        enabled: this.configured('OPENAI_API_KEY'),
        circuit: this.circuitBreaker.snapshot('openai'),
      },
      fallbackPolicy: {
        enabled: fallbackEnabled,
        dataSharingApproved,
        active: fallbackActive,
      },
      fallbacks: FREE_PROVIDERS.map((provider) => {
        const credentialConfigured = this.configured(provider.keyName);
        const model =
          this.config.get<string>(provider.modelName)?.trim() || null;
        const modelConfigured = model !== null;

        return {
          provider: provider.name,
          model,
          credentialConfigured,
          modelConfigured,
          enabled: fallbackActive && credentialConfigured && modelConfigured,
          circuit: this.circuitBreaker.snapshot(provider.name),
        };
      }),
    };
  }

  hasAvailableProvider(): boolean {
    if (this.configured('OPENAI_API_KEY')) return true;
    return (
      this.freeProvidersAllowed() &&
      FREE_PROVIDERS.some((provider) => this.isFreeProviderConfigured(provider))
    );
  }

  async generate(request: AiCompletionRequest): Promise<AiCompletionResult> {
    const providers: Array<{
      name: AiProviderName;
      generate: (timeoutMs: number) => Promise<AiCompletionResult>;
    }> = [];
    if (this.configured('OPENAI_API_KEY')) {
      providers.push({
        name: 'openai',
        generate: (timeoutMs) => this.generateOpenAi(request, timeoutMs),
      });
    }
    // Conversation data can leave OpenAI only after both explicit policy flags are true.
    if (this.freeProvidersAllowed()) {
      for (const provider of FREE_PROVIDERS) {
        if (this.isFreeProviderConfigured(provider)) {
          providers.push({
            name: provider.name,
            generate: (timeoutMs) =>
              this.generateCompatible(provider, request, timeoutMs),
          });
        }
      }
    }
    if (providers.length === 0) {
      throw new ServiceUnavailableException(
        'Atendimento temporariamente indisponÃ­vel. Tente novamente.',
      );
    }
    let lastError: unknown;
    const deadline = Date.now() + 25_000;
    for (const provider of providers) {
      if (!this.circuitBreaker.tryAcquire(provider.name)) {
        this.logger.warn('AI provider circuit is open; provider skipped.');
        continue;
      }
      const remainingMs = deadline - Date.now();
      if (remainingMs <= 0) break;
      const startedAt = Date.now();
      try {
        const result = await provider.generate(Math.min(8_000, remainingMs));
        this.circuitBreaker.recordSuccess(
          provider.name,
          Date.now() - startedAt,
        );
        return result;
      } catch (error) {
        lastError = error;
        this.circuitBreaker.recordFailure(
          provider.name,
          Date.now() - startedAt,
        );
        this.logger.warn(
          'AI provider attempt failed; provider health was updated.',
        );
        if (error instanceof AiProviderHttpError && !error.retryable) break;
      }
    }
    throw new ServiceUnavailableException(
      'Atendimento temporariamente indisponÃ­vel. Tente novamente.',
      { cause: lastError },
    );
  }

  async generateWithTools(
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
  ): Promise<AiCompletionResult> {
    if (tools.length === 0) return this.generate(request);
    const providers: Array<{
      name: AiProviderName;
      generate: () => Promise<AiCompletionResult>;
    }> = [];
    if (this.configured('OPENAI_API_KEY')) {
      providers.push({
        name: 'openai',
        generate: () =>
          this.generateOpenAiWithTools(request, tools, executeTool),
      });
    }
    if (this.freeProvidersAllowed()) {
      for (const provider of FREE_PROVIDERS) {
        if (this.isFreeProviderConfigured(provider)) {
          providers.push({
            name: provider.name,
            generate: () =>
              this.generateCompatibleWithTools(
                provider,
                request,
                tools,
                executeTool,
              ),
          });
        }
      }
    }
    if (providers.length === 0) {
      throw new ServiceUnavailableException(
        'Atendimento temporariamente indisponível. Tente novamente.',
      );
    }
    let lastError: unknown;
    const deadline = Date.now() + 25_000;
    for (const provider of providers) {
      if (!this.circuitBreaker.tryAcquire(provider.name)) continue;
      const startedAt = Date.now();
      try {
        const result = await provider.generate();
        this.circuitBreaker.recordSuccess(
          provider.name,
          Date.now() - startedAt,
        );
        return result;
      } catch (error) {
        lastError = error;
        this.circuitBreaker.recordFailure(
          provider.name,
          Date.now() - startedAt,
        );
        this.logger.warn('AI tool-enabled provider attempt failed.');
        if (error instanceof AiProviderHttpError && !error.retryable) break;
        if (Date.now() >= deadline) break;
      }
    }
    throw new ServiceUnavailableException(
      'Atendimento temporariamente indisponível. Tente novamente.',
      { cause: lastError },
    );
  }

  private async generateOpenAiWithTools(
    request: AiCompletionRequest,
    tools: readonly AiFunctionToolDefinition[],
    executeTool: AiFunctionToolExecutor,
  ): Promise<AiCompletionResult> {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    const model = this.config.get<string>('OPENAI_MODEL') ?? 'gpt-6-luna';
    if (!apiKey) throw new Error('OpenAI is not configured.');
    const startedAt = Date.now();
    const input: unknown[] = [...request.input];
    let inputTokens = 0;
    let outputTokens = 0;
    let cachedInputTokens = 0;
    let toolCallCount = 0;
    const seenCallIds = new Set<string>();

    for (let round = 0; round < 5; round += 1) {
      const remainingMs = 25_000 - (Date.now() - startedAt);
      if (remainingMs <= 0) throw new Error('AI tool loop deadline exceeded.');
      const timeoutMs = Math.min(8_000, remainingMs);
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
        signal: AbortSignal.timeout(timeoutMs),
      });
      const payload = (await response
        .json()
        .catch(() => null)) as OpenAiResponsesPayload | null;
      if (!response.ok)
        throw new AiProviderHttpError(response.status, 'OpenAI');
      inputTokens += payload?.usage?.input_tokens ?? 0;
      outputTokens += payload?.usage?.output_tokens ?? 0;
      cachedInputTokens +=
        payload?.usage?.input_tokens_details?.cached_tokens ?? 0;
      const calls = (payload?.output ?? []).filter(
        (item) => item.type === 'function_call' && item.call_id && item.name,
      );
      if (calls.length === 0) {
        const text = (payload?.output ?? [])
          .flatMap((item) => item.content ?? [])
          .filter(
            (item) =>
              item.type === 'output_text' && typeof item.text === 'string',
          )
          .map((item) => item.text)
          .join('\n')
          .trim();
        if (!text || text.length > 4096)
          throw new Error('OpenAI returned an invalid tool-enabled response.');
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
  ): Promise<AiCompletionResult> {
    const apiKey = this.config.get<string>(provider.keyName);
    const model = this.config.get<string>(provider.modelName);
    if (!apiKey || !model) throw new Error('Provider is not configured.');
    const startedAt = Date.now();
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
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    };
    if (provider.name === 'openrouter')
      headers['X-Title'] = 'Treinador Ruan Business';

    for (let round = 0; round < 5; round += 1) {
      const remainingMs = 25_000 - (Date.now() - startedAt);
      if (remainingMs <= 0) throw new Error('AI tool loop deadline exceeded.');
      const timeoutMs = Math.min(8_000, remainingMs);
      const response = await fetch(provider.endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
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
        signal: AbortSignal.timeout(timeoutMs),
      });
      const payload = (await response
        .json()
        .catch(() => null)) as ChatCompletionPayload | null;
      if (!response.ok)
        throw new AiProviderHttpError(response.status, provider.name);
      inputTokens += payload?.usage?.prompt_tokens ?? 0;
      outputTokens += payload?.usage?.completion_tokens ?? 0;
      cachedInputTokens +=
        payload?.usage?.prompt_tokens_details?.cached_tokens ?? 0;
      const message = payload?.choices?.[0]?.message;
      const calls = message?.tool_calls ?? [];
      if (calls.length === 0) {
        const text = message?.content?.trim();
        if (!text || text.length > 4096)
          throw new Error(
            provider.name + ' returned an invalid tool-enabled response.',
          );
        return {
          text,
          provider: provider.name,
          model,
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
    const model = this.config.get<string>('OPENAI_MODEL') ?? 'gpt-6-luna';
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

    const payload = (await response
      .json()
      .catch(() => null)) as OpenAiResponsesPayload | null;
    if (!response.ok) throw new AiProviderHttpError(response.status, 'OpenAI');

    const text = payload?.output
      ?.flatMap((item) => item.content ?? [])
      .filter(
        (item) => item.type === 'output_text' && typeof item.text === 'string',
      )
      .map((item) => item.text)
      .join('\n')
      .trim();

    if (!text || text.length > 4096) {
      throw new Error('OpenAI returned an invalid response.');
    }

    return {
      text,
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
    const model = this.config.get<string>(provider.modelName);
    if (!apiKey || !model) throw new Error('Provider is not configured.');

    const startedAt = Date.now();
    const headers: Record<string, string> = {
      Authorization: 'Bearer ' + apiKey,
      'Content-Type': 'application/json',
    };
    if (provider.name === 'openrouter') {
      headers['X-Title'] = 'Treinador Ruan Business';
    }

    const response = await fetch(provider.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: request.instructions },
          ...request.input,
        ],
        max_tokens: request.maxOutputTokens,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    const payload = (await response
      .json()
      .catch(() => null)) as ChatCompletionPayload | null;
    if (!response.ok)
      throw new AiProviderHttpError(response.status, provider.name);

    const text = payload?.choices?.[0]?.message?.content?.trim();
    if (!text || text.length > 4096) {
      throw new Error(provider.name + ' returned an invalid response.');
    }

    return {
      text,
      provider: provider.name,
      model,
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
    return (
      this.configured(provider.keyName) &&
      Boolean(this.config.get<string>(provider.modelName)?.trim())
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
